#!/usr/bin/env bash
# Restores the QA test bed from a snapshot archive made by make testbed-export: minutes instead of
# the hour make demo takes to load the CSVs, and no test-data folder needed.
#
# Replaces every test-bed index in OpenSearch with the archive's, then starts the rest of the test
# bed (make start), which checks it against the reference. An archive exported from another
# reference is refused unless FORCE=1.
#
# Usage: setup/scripts/testbed/restore.sh <archive path or URL>   (make testbed-restore FILE=...)
set -uo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
CALLER_DIR="${CALLER_DIR:-$(pwd)}"
cd "$PROJECT_DIR" || exit 1
# shellcheck source=snapshot_common.sh
. "$PROJECT_DIR/setup/scripts/testbed/snapshot_common.sh"

source="${1:-}"
[ -n "$source" ] || fail "Name the archive: make testbed-restore FILE=<path or URL>"

printf "\n\033[1;36mRestoring the QA test bed from a snapshot\033[0m\n\n"

step "1/5" "Getting the archive"
mkdir -p "$SNAPSHOT_HOST_DIR"
case "$source" in
    http://*|https://*)
        archive="$SNAPSHOT_HOST_DIR/$(basename "${source%%\?*}")"
        info "Downloading $source"
        curl -fL --progress-bar -o "$archive" "$source" || fail "Could not download $source"
        curl -fsL -o "$archive.sha256" "$source.sha256" 2>/dev/null || rm -f "$archive.sha256"
        ;;
    /*) archive="$source" ;;
    *) archive="$CALLER_DIR/$source" ;;
esac
[ -f "$archive" ] || fail "No archive at $archive"
if [ -f "$archive.sha256" ]; then
    expected=$(cut -d' ' -f1 < "$archive.sha256")
    actual=$(shasum -a 256 "$archive" | cut -d' ' -f1)
    [ "$expected" = "$actual" ] || fail "The archive's checksum doesn't match $archive.sha256" "Download it again."
    info "Checksum matches"
else
    info "No .sha256 beside the archive, so its checksum wasn't checked"
fi

step "2/5" "Unpacking"
name=$(tar -tf "$archive" | head -n1 | cut -d/ -f1)
[ -n "$name" ] || fail "$archive is not a test-bed snapshot archive"
rm -rf "${SNAPSHOT_HOST_DIR:?}/$name"
tar -C "$SNAPSHOT_HOST_DIR" -xf "$archive" || fail "Could not unpack $archive"
reference=$(reference_id) || exit 1
if [ "$name" != "$reference" ]; then
    if [ "${FORCE:-}" = "1" ]; then
        info "The archive is from reference $name, not this checkout's $reference (FORCE=1)"
    else
        rm -rf "${SNAPSHOT_HOST_DIR:?}/$name"
        fail "The archive is from reference $name, but this checkout's reference is $reference" \
            "Use the archive for $reference, or check out the Prelude commit whose reference is $name." \
            "FORCE=1 restores it anyway, and make testbed-check will then list the differences."
    fi
fi

step "3/5" "OpenSearch"
PROFILE=demo docker compose --profile demo up -d --no-deps opensearch >/dev/null 2>&1 \
    || fail "docker compose could not start OpenSearch"
for _ in $(seq 1 180); do
    [ "$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' opensearch 2>/dev/null)" = "healthy" ] && break
    sleep 1
done
require_snapshot_folder

step "4/5" "Restoring the indices"
indices=$(testbed_indices)
register_repository "$name"
# Every test-bed index is replaced; the snapshot brings each back with its aliases.
for index in $(printf '%s' "$indices" | tr ',' ' '); do
    es -X DELETE "$ES_URL/$index" >/dev/null
done
response=$(es -X POST "$ES_URL/_snapshot/$REPOSITORY/$name/_restore?wait_for_completion=true" \
    -H 'Content-Type: application/json' \
    -d "{\"indices\": \"$indices\", \"include_aliases\": true, \"include_global_state\": false}")
printf '%s' "$response" | grep -q '"failed":0' \
    || fail "The restore did not complete" "$(printf '%s' "$response" | head -c 400)"
es -X DELETE "$ES_URL/_snapshot/$REPOSITORY" >/dev/null
rm -rf "${SNAPSHOT_HOST_DIR:?}/$name"
info "Restored: $(es "$ES_URL/_cat/indices/$indices?h=index,docs.count" | sort | awk '{printf "%s%s %s", sep, $1, $2; sep=", "}')"

step "5/5" "Starting the rest of the test bed"
exec ./setup/scripts/testbed/start.sh
