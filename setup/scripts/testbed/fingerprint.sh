#!/bin/bash
# Test-bed fingerprint: records what the running demo holds, so a test run can prove that
# nothing changed underneath it since a saved snapshot (a reload, a config edit, a new image).
#
# Usage (run through make):
#   fingerprint.sh            print the current fingerprint and write it to setup/testbed/current.txt
#   fingerprint.sh --save     also save it as the reference snapshot, setup/testbed/snapshot.txt
#   fingerprint.sh --check    compare with the snapshot; list every difference and exit 1 on drift
#
# One "key = value" line per fact, sorted, so a snapshot diffs cleanly. What it covers:
#   data/<file>                 SHA-256 of each source data file under data/tables
#   testbed-data/<file>         SHA-256 of each file in TESTBED_DATA_DIR, when it is set. A test bed
#                               restored from a snapshot (make testbed-restore) has no such folder:
#                               --check then skips these lines and says so, and --save refuses
#   index/<index>/count         documents in each OpenSearch index (catches double or partial loads)
#   index/<index>/mapping       SHA-256 of the index mapping
#   config/<catalogue>/<file>   SHA-256 of each Arranger catalogue config file
#   introspection/...           SHA-256 of Arranger's introspection payloads, minus their timestamps
#   image/<container>           the image each running container runs: its content digest, or a local image ID
#
# Indices and catalogues are discovered from configs/, so a new dataset needs no change here:
# load it, then save a new snapshot.
#
# Settings (environment variables, all optional):
#   TESTBED_DATA_DIR  the test-data folder (default: from .env); `none` for a restored test bed
#   ES_URL        OpenSearch URL  (default: http://localhost:9200)
#   ARRANGER_URL  Arranger URL    (default: http://localhost:5050)

set -o pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/../../.." && pwd)"
TESTBED_DIR="$PROJECT_DIR/setup/testbed"
# The test-bed data folder, from the environment or .env (relative paths are from the repo root)
if [ -z "$TESTBED_DATA_DIR" ] && [ -f "$PROJECT_DIR/.env" ]; then
    TESTBED_DATA_DIR=$(sed -n 's/^TESTBED_DATA_DIR=//p' "$PROJECT_DIR/.env" | tail -n1 | sed -e 's/^"//' -e 's/"$//')
fi
[ "$TESTBED_DATA_DIR" = "none" ] && TESTBED_DATA_DIR=""
case "$TESTBED_DATA_DIR" in /*|"") ;; *) TESTBED_DATA_DIR="$PROJECT_DIR/$TESTBED_DATA_DIR" ;; esac
TESTBED_DATA_DIR="${TESTBED_DATA_DIR%/}"
ES_URL="${ES_URL:-http://localhost:9200}"
ARRANGER_URL="${ARRANGER_URL:-http://localhost:5050}"
MODE="${1:-}"

info() { printf "   └─ \033[1;36mInfo:\033[0m %s\n" "$1" >&2; }
fail() { printf "   └─ \033[1;31mError:\033[0m %s\n" "$1" >&2; exit 1; }

sha() { shasum -a 256 | cut -c1-16; }

case "$MODE" in
    ""|--save|--check) ;;
    *) fail "Unknown option $MODE (use --save or --check)" ;;
esac

curl -sf "$ES_URL" >/dev/null 2>&1 || fail "OpenSearch does not answer at $ES_URL. Start the demo with: make demo"
curl -sf "$ARRANGER_URL/introspection" >/dev/null 2>&1 || fail "Arranger does not answer at $ARRANGER_URL. Start the demo with: make demo"

collect() {
    # Source data files: the bundled tables, and the test-bed data when TESTBED_DATA_DIR is set
    find "$PROJECT_DIR/data/tables" -type f ! -name '.*' | sort | while read -r file; do
        printf 'data/%s = %s\n' "${file#"$PROJECT_DIR/data/tables/"}" "$(sha < "$file")"
    done
    if [ -n "$TESTBED_DATA_DIR" ]; then
        [ -d "$TESTBED_DATA_DIR" ] || { printf 'testbed-data = missing (%s)\n' "$TESTBED_DATA_DIR"; return; }
        find "$TESTBED_DATA_DIR" -type f ! -name '.*' | sort | while read -r file; do
            printf 'testbed-data/%s = %s\n' "${file#"$TESTBED_DATA_DIR/"}" "$(sha < "$file")"
        done
    fi

    # OpenSearch indices, named <name>-index after configs/opensearch/<name>-mapping.json
    for mapping in "$PROJECT_DIR"/configs/opensearch/*-mapping.json; do
        index="$(basename "$mapping" -mapping.json)-index"
        count=$(curl -sf "$ES_URL/$index/_count" | grep -o '"count":[0-9]*' | cut -d: -f2)
        printf 'index/%s/count = %s\n' "$index" "${count:-missing}"
        printf 'index/%s/mapping = %s\n' "$index" "$(curl -sf "$ES_URL/$index/_mapping" | sha)"
    done

    # Arranger catalogue configs and introspection. generatedAt changes on every request,
    # so it is removed before hashing.
    printf 'introspection/server = %s\n' "$(curl -sf "$ARRANGER_URL/introspection" | sed -E 's/"generatedAt":"[^"]*"//g' | sha)"
    for dir in "$PROJECT_DIR"/configs/arranger/*/; do
        catalogue="$(basename "$dir")"
        for file in "$dir"*.json; do
            printf 'config/%s/%s = %s\n' "$catalogue" "$(basename "$file")" "$(sha < "$file")"
        done
        printf 'introspection/%s = %s\n' "$catalogue" \
            "$(curl -sf "$ARRANGER_URL/introspection/$catalogue" | sed -E 's/"generatedAt":"[^"]*"//g' | sha)"
    done

    # Images: a content digest identifies an image on any machine. An image with none
    # (an older local build) is recorded by its image ID and marked local. Only running
    # containers count: a stopped one left over from an earlier setup says nothing about
    # this test bed.
    for container in opensearch arranger arranger-mcp; do
        if [ "$(docker inspect -f '{{.State.Running}}' "$container" 2>/dev/null)" != "true" ]; then
            printf 'image/%s = not running\n' "$container"
            continue
        fi
        image_id=$(docker inspect -f '{{.Image}}' "$container" 2>/dev/null) || { printf 'image/%s = not running\n' "$container"; continue; }
        digest=$(docker image inspect -f '{{if .RepoDigests}}{{index .RepoDigests 0}}{{end}}' "$image_id" 2>/dev/null)
        if [ -n "$digest" ]; then
            printf 'image/%s = %s\n' "$container" "$digest"
        else
            printf 'image/%s = local build %s (%s)\n' "$container" "${image_id#sha256:}" \
                "$(docker inspect -f '{{.Config.Image}}' "$container")"
        fi
    done
}

mkdir -p "$TESTBED_DIR"
current="$TESTBED_DIR/current.txt"
collect | sort > "$current" || fail "Could not read the test bed"
grep -q ' = missing$' "$current" && info "Some indices or tables are missing: see $current"

case "$MODE" in
    "")
        cat "$current"
        ;;
    --save)
        # A reference is only ever saved from a complete fingerprint.
        if grep -q ' = missing' "$current"; then
            fail "Something is missing (see $current), so this fingerprint can't be the reference"
        fi
        if [ -z "$TESTBED_DATA_DIR" ] && grep -q '^testbed-data/' "$TESTBED_DIR/snapshot.txt" 2>/dev/null; then
            fail "TESTBED_DATA_DIR isn't set, so this fingerprint has no test-data files and can't be the reference. Set it in .env"
        fi
        cp "$current" "$TESTBED_DIR/snapshot.txt"
        info "Saved the reference snapshot: setup/testbed/snapshot.txt ($(wc -l < "$current" | tr -d ' ') facts)"
        ;;
    --check)
        [ -f "$TESTBED_DIR/snapshot.txt" ] || fail "No snapshot yet. Save one with: make testbed-snapshot"
        reference="$TESTBED_DIR/snapshot.txt"
        # Without the test-data folder (a test bed restored from a snapshot), the CSVs can't be hashed:
        # compare everything else, which is what the test bed serves.
        if [ -z "$TESTBED_DATA_DIR" ] && grep -q '^testbed-data/' "$reference"; then
            info "No test-data folder (TESTBED_DATA_DIR), so its $(grep -c '^testbed-data/' "$reference") files weren't checked; everything the test bed serves was"
            reference="$TESTBED_DIR/reference-served.txt"
            grep -v '^testbed-data/' "$TESTBED_DIR/snapshot.txt" > "$reference"
        fi
        if diff -q "$reference" "$current" >/dev/null; then
            printf "\033[1;32m✓ Test bed matches the snapshot\033[0m (%s facts)\n" "$(wc -l < "$current" | tr -d ' ')"
        else
            printf "\033[1;31m✗ Test bed has drifted from the snapshot\033[0m\n"
            diff "$reference" "$current" | sed -n 's/^< /   snapshot: /p; s/^> /   now:      /p'
            printf "If the change is intended (new data or config), save a new snapshot: make testbed-snapshot\n"
            exit 1
        fi
        ;;
esac
