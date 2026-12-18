#!/bin/bash
# Chat with the demo: checks the prerequisites, then starts fast-agent connected to
# the Arranger MCP server. Run through `make chat`.
#
# Settings (environment variables, all optional):
#   CHAT_MODEL        model name                      (default: gemma4:e4b)
#   CHAT_MODEL_URL    OpenAI-compatible endpoint      (default: http://localhost:11434/v1, Ollama)
#   CHAT_MODEL_KEY    API key for that endpoint       (default: ollama; Ollama ignores it)
#   CHAT_MAX_TOKENS   longest reply, in tokens        (default: 8192)
#   CHAT_MIN_CONTEXT  smallest model context accepted (default: 16384)
#   CHAT_REASONING    reasoning_effort sent with each request (default: none on local Ollama,
#                     which stops small models thinking and then answering with nothing; unset
#                     elsewhere). Set it to low, medium or high to turn thinking on, or to an
#                     empty string to send nothing.
#   CHAT_TEMPERATURE  sampling temperature            (default: 0, so the same question gets the
#                     same run; raise it for more varied replies)
#   FAST_AGENT        path to the fast-agent command  (default: found on PATH)
#   MCP_PORT          host port of the MCP server     (default: from .env, else 3100)

PROJECT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
OLLAMA_DEFAULT_URL="http://localhost:11434/v1"

CHAT_MODEL="${CHAT_MODEL:-gemma4:e4b}"
CHAT_MODEL_URL="${CHAT_MODEL_URL:-$OLLAMA_DEFAULT_URL}"
CHAT_MODEL_KEY="${CHAT_MODEL_KEY:-ollama}"
CHAT_MAX_TOKENS="${CHAT_MAX_TOKENS:-8192}"
CHAT_MIN_CONTEXT="${CHAT_MIN_CONTEXT:-16384}"
CHAT_TEMPERATURE="${CHAT_TEMPERATURE:-0}"
# Only defaulted when unset, so CHAT_REASONING= (empty) can still turn it off.
if [ -z "${CHAT_REASONING+set}" ] && [ "$CHAT_MODEL_URL" = "$OLLAMA_DEFAULT_URL" ]; then
    CHAT_REASONING=none
fi
# shellcheck source=lib/chat_checks.sh
. "$PROJECT_DIR/setup/scripts/lib/chat_checks.sh"

printf "\n\033[1;36mChecking chat prerequisites\033[0m\n"

# 1. fast-agent
printf "\n\033[1;35m[1/3]\033[0m fast-agent\n"
FAST_AGENT="${FAST_AGENT:-$(command -v fast-agent)}"
if [ -z "$FAST_AGENT" ] || [ ! -x "$FAST_AGENT" ]; then
    fail "fast-agent is not installed" \
        "Install it (Python 3.12 or later), then run make chat again:" \
        "  uv tool install fast-agent-mcp" \
        "Without uv: python3 -m venv ~/.fast-agent && ~/.fast-agent/bin/pip install fast-agent-mcp" \
        "  then: FAST_AGENT=~/.fast-agent/bin/fast-agent make chat"
fi
info "$("$FAST_AGENT" --version 2>/dev/null | tail -n1)"

# 2. The demo's MCP server
printf "\n\033[1;35m[2/3]\033[0m Arranger MCP server\n"
check_mcp_server

# 3. The model
printf "\n\033[1;35m[3/3]\033[0m Model\n"
check_model

printf "\n\033[1;32m✓ Starting chat\033[0m\n"
printf "  Try: \"What datasets are available?\"\n"
printf "  When a query needs confirming: Space ticks Yes, Tab moves to Accept, Enter submits.\n"
printf "  Ctrl+D quits.\n\n"

# fast-agent keeps its session history in .fast-agent/ under the working directory.
cd "$PROJECT_DIR/setup/fast-agent" || exit 1
export MCP_PORT CHAT_MODEL_URL CHAT_MODEL_KEY

# The model is defined as a fast-agent model overlay, written fresh on every run from the
# settings above: an overlay is the only way to make fast-agent send reasoning_effort to a
# generic (OpenAI-compatible) endpoint. It lives in the git-ignored .fast-agent/ folder.
mkdir -p .fast-agent/model-overlays
{
    printf 'name: demo-chat\nprovider: generic\nmodel: "%s"\n' "$CHAT_MODEL"
    printf 'connection:\n  base_url: "%s"\n  auth: env\n  api_key_env: CHAT_MODEL_KEY\n' "$CHAT_MODEL_URL"
    [ -n "$CHAT_REASONING" ] && printf '  reasoning_field: reasoning_effort\n'
    printf 'defaults:\n  max_tokens: %s\n  temperature: %s\n' "$CHAT_MAX_TOKENS" "$CHAT_TEMPERATURE"
    [ -n "$CHAT_REASONING" ] && printf '  reasoning: "%s"\n' "$CHAT_REASONING"
} > .fast-agent/model-overlays/demo-chat.yaml

# instruction.md replaces fast-agent's default system prompt. It keeps {{serverInstructions}},
# so the MCP server's own guidance still reaches the model, and adds the working rules that
# stopped a small model pausing for permission between tool steps in user testing.
exec "$FAST_AGENT" go --config-path fastagent.config.yaml --servers arranger --model demo-chat \
    --instruction instruction.md
