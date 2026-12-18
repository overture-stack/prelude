#!/usr/bin/env bash
# Starts the QA test bed again on the data already loaded, without reloading it.
#
# `make demo` builds the test bed from scratch: its setup step empties every index and the loader
# fills them again (about an hour). OpenSearch keeps its data in the opensearch-data volume, which
# `make down` doesn't delete, so after a `make down` the test bed only needs its four services back:
# OpenSearch, Arranger, the Arranger MCP server and Stage. Each is started on its own (--no-deps),
# so neither the setup step nor the loader runs, and the fingerprint check confirms the result.
#
# Usage: setup/scripts/testbed/start.sh   (make start)
set -uo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
cd "$PROJECT_DIR" || exit 1
# shellcheck source=../lib/testbed_checks.sh
. "$PROJECT_DIR/setup/scripts/lib/testbed_checks.sh"

fail() {
    printf "   └─ \033[1;31mError:\033[0m %s\n" "$1"
    shift
    for line in "$@"; do printf "      %s\n" "$line"; done
    exit 1
}
step() { printf "\033[1;36m%s\033[0m %s\n" "$1" "$2"; }

# Settings from .env (OpenSearch credentials), with the same defaults as docker-compose.yml
if [ -f .env ]; then
    set -a
    # shellcheck disable=SC1091
    . ./.env
    set +a
fi
ES_USER="${ES_USER:-elastic}"
ES_PASSWORD="${ES_PASSWORD:-myelasticpassword}"
export PROFILE=demo
# Stage's port: keep the one a running Stage already has; otherwise 3000, or 3001 if 3000 is taken
STAGE_PORT=""
if [ "$(docker inspect -f '{{.State.Running}}' stage 2>/dev/null)" = "true" ]; then
    STAGE_PORT=$(docker port stage 3000 2>/dev/null | head -n1 | sed 's/.*://')
fi
if [ -z "$STAGE_PORT" ]; then
    STAGE_PORT="$(bash -c '(echo > /dev/tcp/localhost/3000) 2>/dev/null && echo 3001 || echo 3000')"
fi
export STAGE_PORT

wait_healthy() {
    local container=$1 seconds=$2 status=""
    for _ in $(seq 1 "$seconds"); do
        status=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container" 2>/dev/null)
        [ "$status" = "healthy" ] && return 0
        sleep 1
    done
    fail "$container did not become healthy within ${seconds}s (last status: ${status:-not found})" \
        "Check its log: docker logs $container"
}

start_service() {
    docker compose --profile demo up -d --no-deps "$1" >/dev/null 2>&1 \
        || fail "docker compose could not start $1" "Run it by hand to see why: PROFILE=demo docker compose --profile demo up -d --no-deps $1"
}

printf "\n\033[1;36mStarting the QA test bed on its existing data\033[0m (no reload)\n\n"

step "1/5" "Checking the loaded data is still there"
project=$(basename "$PROJECT_DIR")
if ! docker volume inspect "${COMPOSE_PROJECT_NAME:-$project}_opensearch-data" >/dev/null 2>&1; then
    fail "No OpenSearch data volume (${COMPOSE_PROJECT_NAME:-$project}_opensearch-data)" \
        "Nothing has been loaded on this machine, or make reset removed it. Build the test bed with: make demo"
fi

step "2/5" "OpenSearch"
start_service opensearch
wait_healthy opensearch 180
indices=$(curl -s -u "$ES_USER:$ES_PASSWORD" "http://127.0.0.1:9200/_cat/indices?h=index,docs.count" 2>/dev/null)
for config in "$PROJECT_DIR"/configs/arranger/*/; do
    name=$(basename "$config")
    count=$(printf '%s\n' "$indices" | awk -v i="$name-index" '$1 == i { print $2 }')
    if [ -z "$count" ] || [ "$count" = "0" ]; then
        fail "The $name index is missing or empty" "The data didn't survive. Rebuild the test bed with: make demo"
    fi
done

step "3/5" "Arranger"
start_service arranger
wait_healthy arranger 240

step "4/5" "Arranger MCP server"
start_service arranger-mcp
wait_healthy arranger-mcp 120

step "5/5" "Stage"
start_service stage
wait_healthy stage 180

printf "\n\033[1;36mChecking the test bed matches the reference\033[0m\n"
check=$("$PROJECT_DIR/setup/scripts/testbed/fingerprint.sh" --check 2>&1)
status=$?
printf '%s\n' "$check"
if [ $status -ne 0 ]; then
    if testbed_only_server_image_differs "$PROJECT_DIR" "$check"; then
        printf "   └─ \033[1;36mInfo:\033[0m Only the MCP server's image differs: ARRANGER_MCP_IMAGE is set (%s).\n" "$(testbed_server_image "$PROJECT_DIR")"
        printf "      That is the server build under test; make eval accepts it and records it.\n"
    else
        exit 1
    fi
fi
printf "\033[1;32m✓ Test bed started\033[0m: portal at http://localhost:%s\n" "$STAGE_PORT"
