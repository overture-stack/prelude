#!/usr/bin/env bash
# Shared by export.sh (make testbed-export) and restore.sh (make testbed-restore).
#
# OpenSearch writes snapshots to /usr/share/opensearch/snapshots, its path.repo in
# docker-compose.yml, which is setup/volumes/snapshots/ on this machine (git-ignored).

SNAPSHOT_HOST_DIR="$PROJECT_DIR/setup/volumes/snapshots"
SNAPSHOT_CONTAINER_DIR="/usr/share/opensearch/snapshots"
REPOSITORY="testbed"

if [ -f "$PROJECT_DIR/.env" ]; then
    set -a
    # shellcheck disable=SC1091
    . "$PROJECT_DIR/.env"
    set +a
fi
ES_URL="${ES_URL:-http://localhost:9200}"
ES_USER="${ES_USER:-elastic}"
ES_PASSWORD="${ES_PASSWORD:-myelasticpassword}"

fail() {
    printf "   └─ \033[1;31mError:\033[0m %s\n" "$1" >&2
    shift
    for line in "$@"; do printf "      %s\n" "$line" >&2; done
    exit 1
}
info() { printf "   └─ \033[1;36mInfo:\033[0m %s\n" "$1"; }
step() { printf "\033[1;36m%s\033[0m %s\n" "$1" "$2"; }
es() { curl -s -u "$ES_USER:$ES_PASSWORD" "$@"; }

# The test bed's reference: the first 8 characters of the SHA-256 of setup/testbed/snapshot.txt.
reference_id() {
    [ -f "$PROJECT_DIR/setup/testbed/snapshot.txt" ] || fail "No reference yet (setup/testbed/snapshot.txt)"
    shasum -a 256 "$PROJECT_DIR/setup/testbed/snapshot.txt" | cut -c1-8
}

# Every test-bed index, comma-separated, named <name>-index after configs/opensearch/<name>-mapping.json.
testbed_indices() {
    local mapping names=""
    for mapping in "$PROJECT_DIR"/configs/opensearch/*-mapping.json; do
        names="$names${names:+,}$(basename "$mapping" -mapping.json)-index"
    done
    printf '%s' "$names"
}

# OpenSearch answers and was started with the snapshot folder (path.repo).
require_snapshot_folder() {
    es -f "$ES_URL" >/dev/null 2>&1 || fail "OpenSearch does not answer at $ES_URL" "Start the test bed: make start"
    es "$ES_URL/_nodes/settings?filter_path=nodes.*.settings.path.repo" | grep -q "$SNAPSHOT_CONTAINER_DIR" \
        || fail "OpenSearch was started without the snapshot folder (path.repo)" \
            "Recreate it with the current docker-compose.yml: PROFILE=demo docker compose --profile demo up -d --no-deps opensearch"
    mkdir -p "$SNAPSHOT_HOST_DIR"
}

# Registers the snapshot repository on the folder <name> inside the snapshot folder.
register_repository() {
    local response
    response=$(es -X PUT "$ES_URL/_snapshot/$REPOSITORY" -H 'Content-Type: application/json' \
        -d "{\"type\": \"fs\", \"settings\": {\"location\": \"$SNAPSHOT_CONTAINER_DIR/$1\"}}")
    printf '%s' "$response" | grep -q '"acknowledged":true' \
        || fail "OpenSearch refused the snapshot folder" "$(printf '%s' "$response" | head -c 400)"
}
