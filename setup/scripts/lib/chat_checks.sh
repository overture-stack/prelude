#!/bin/bash
# Checks shared by `make chat` and `make cre`: sourced, never run directly.
#
# Expects these to be set by the caller: PROJECT_DIR, CHAT_MODEL, CHAT_MODEL_URL,
# CHAT_MIN_CONTEXT, OLLAMA_DEFAULT_URL. Sets MCP_PORT when it is not already set.

info() { printf "   └─ \033[1;36mInfo:\033[0m %s\n" "$1"; }
fail() {
    printf "   └─ \033[1;31mError:\033[0m %s\n" "$1"
    shift
    for line in "$@"; do printf "      %s\n" "$line"; done
    exit 1
}

# The MCP server's host port: from the environment, else .env, else 3100.
if [ -z "$MCP_PORT" ] && [ -f "$PROJECT_DIR/.env" ]; then
    MCP_PORT=$(sed -n 's/^MCP_PORT=\([0-9][0-9]*\).*/\1/p' "$PROJECT_DIR/.env" | tail -n1)
fi
MCP_PORT="${MCP_PORT:-3100}"

# The demo's MCP server answers /ping.
check_mcp_server() {
    if ! curl -sf "http://localhost:${MCP_PORT}/ping" >/dev/null 2>&1; then
        fail "No MCP server answers at http://localhost:${MCP_PORT}/ping" \
            "Start the demo with: make demo" \
            "If it is running, check it with: docker logs arranger-mcp"
    fi
    info "MCP server is up at http://localhost:${MCP_PORT}/mcp"
}

# The model. Only a local Ollama endpoint is checked; any other endpoint is trusted.
check_model() {
    if [ "$CHAT_MODEL_URL" != "$OLLAMA_DEFAULT_URL" ]; then
        info "${CHAT_MODEL} at ${CHAT_MODEL_URL} (not checked)"
        return
    fi
    local ollama_api="${OLLAMA_DEFAULT_URL%/v1}/api" tags tagged context
    if ! tags=$(curl -sf "$ollama_api/tags" 2>/dev/null); then
        fail "Ollama is not running at ${OLLAMA_DEFAULT_URL%/v1}" \
            "Start it with a large enough context window:" \
            "  OLLAMA_CONTEXT_LENGTH=${CHAT_MIN_CONTEXT} ollama serve"
    fi
    tagged="$CHAT_MODEL"
    case "$tagged" in *:*) ;; *) tagged="${tagged}:latest" ;; esac
    if ! printf '%s' "$tags" | grep -q "\"name\":\"${tagged}\""; then
        fail "Model ${CHAT_MODEL} is not in Ollama" "Download it with: ollama pull ${CHAT_MODEL}"
    fi
    # Load the model (a one-token request), then read the context window Ollama gave it.
    curl -sf "$ollama_api/generate" \
        -d "{\"model\":\"${CHAT_MODEL}\",\"prompt\":\"\",\"stream\":false,\"options\":{\"num_predict\":1}}" >/dev/null 2>&1
    context=$(curl -sf "$ollama_api/ps" 2>/dev/null | grep -o '"context_length":[0-9]*' | cut -d: -f2 | sort -n | head -n1)
    if [ -n "$context" ] && [ "$context" -lt "$CHAT_MIN_CONTEXT" ]; then
        fail "Ollama loaded ${CHAT_MODEL} with a ${context}-token context window; the chat needs ${CHAT_MIN_CONTEXT}" \
            "The server's tool descriptions and results do not fit in a smaller window." \
            "Quit the Ollama app (it restarts its own server), then run:" \
            "  OLLAMA_CONTEXT_LENGTH=${CHAT_MIN_CONTEXT} ollama serve"
    fi
    info "${CHAT_MODEL} on Ollama, context window ${context:-unknown} tokens"
}
