#!/usr/bin/env bash
# Exports the loaded QA test bed as an OpenSearch snapshot archive, so another machine can restore
# it in minutes (make testbed-restore) instead of loading the CSVs for an hour (make demo).
#
# The test bed must match its reference first (make testbed-check). The archive holds every
# <name>-index with its aliases, plus the reference it was exported from, and is named after that
# reference: setup/volumes/snapshots/testbed-<reference>.tar, with a .sha256 beside it.
#
# Usage: setup/scripts/testbed/export.sh   (make testbed-export)
set -uo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
cd "$PROJECT_DIR" || exit 1
# shellcheck source=snapshot_common.sh
. "$PROJECT_DIR/setup/scripts/testbed/snapshot_common.sh"

printf "\n\033[1;36mExporting the QA test bed as an OpenSearch snapshot\033[0m\n\n"

step "1/4" "Checking the test bed matches its reference"
./setup/scripts/testbed/fingerprint.sh --check || fail "Export only a test bed that matches its reference" \
    "Fix the differences above, or save a new reference first: make testbed-snapshot"
reference=$(reference_id) || exit 1

step "2/4" "Taking the snapshot"
require_snapshot_folder
indices=$(testbed_indices)
work="$SNAPSHOT_HOST_DIR/$reference"
rm -rf "$work"
mkdir -p "$work"
register_repository "$reference"
response=$(es -X PUT "$ES_URL/_snapshot/$REPOSITORY/$reference?wait_for_completion=true" \
    -H 'Content-Type: application/json' \
    -d "{\"indices\": \"$indices\", \"include_global_state\": false}")
printf '%s' "$response" | grep -q '"state":"SUCCESS"' \
    || fail "The snapshot did not complete" "$(printf '%s' "$response" | head -c 400)"
info "Snapshot of $(printf '%s\n' "$indices" | tr ',' '\n' | wc -l | tr -d ' ') indices taken"

step "3/4" "Packing the archive"
cp setup/testbed/snapshot.txt "$work/reference.txt"
archive="$SNAPSHOT_HOST_DIR/testbed-$reference.tar"
tar -C "$SNAPSHOT_HOST_DIR" -cf "$archive" "$reference" || fail "Could not write $archive"
(cd "$SNAPSHOT_HOST_DIR" && shasum -a 256 "testbed-$reference.tar" > "testbed-$reference.tar.sha256")

step "4/4" "Cleaning up"
# The archive holds the snapshot now; drop the repository's copy to free the disk space.
es -X DELETE "$ES_URL/_snapshot/$REPOSITORY" >/dev/null
rm -rf "$work"

printf "\n\033[1;32m✓ Exported\033[0m %s (%s)\n" "${archive#"$PROJECT_DIR/"}" "$(du -h "$archive" | cut -f1 | tr -d ' ')"
printf "  Restore it on another machine with: make testbed-restore FILE=<path or URL of the archive>\n"
