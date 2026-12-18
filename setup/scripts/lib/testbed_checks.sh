#!/usr/bin/env bash
# Shared by setup/scripts/testbed/start.sh (make start) and setup/scripts/eval.sh (make eval).
#
# The frozen test bed fixes the data, the catalogue configuration and the images. Testing another
# MCP server build (ARRANGER_MCP_IMAGE in .env) changes exactly one fact in the fingerprint: the
# MCP server's image. That change is the thing under test, not drift in the data, so it is told
# apart from every other difference here.

# The MCP server build under test: ARRANGER_MCP_IMAGE from the environment, else from .env.
# Prints nothing when it isn't set (the baseline build from docker-compose.yml).
testbed_server_image() {
    local project_dir=$1
    if [ -n "${ARRANGER_MCP_IMAGE:-}" ]; then
        printf '%s' "$ARRANGER_MCP_IMAGE"
    elif [ -f "$project_dir/.env" ]; then
        sed -n 's/^ARRANGER_MCP_IMAGE=//p' "$project_dir/.env" | tail -n1 | sed -e 's/^"//' -e 's/"$//'
    fi
}

# True when another MCP server build is set and the fingerprint check's differences are only the
# MCP server's image. Takes the output of `fingerprint.sh --check`.
testbed_only_server_image_differs() {
    local project_dir=$1 check_output=$2 differences others
    [ -n "$(testbed_server_image "$project_dir")" ] || return 1
    differences=$(printf '%s\n' "$check_output" | grep -E '^ +(snapshot|now): ' || true)
    [ -n "$differences" ] || return 1
    others=$(printf '%s\n' "$differences" | grep -v ' image/arranger-mcp = ' || true)
    [ -z "$others" ]
}
