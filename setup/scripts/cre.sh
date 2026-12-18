#!/bin/bash
# Chat with the demo through the CRE: checks the prerequisites, installs and builds the CRE
# (apps/cre) on first use, then starts its terminal chat against the Arranger MCP server.
# Run through `make cre`. `make chat` does the same through fast-agent, a third-party chat app.
#
# Until the CRE desktop app has a chat window (CRE v0.2.0), this runs the CRE's terminal
# chat (apps/cre/scripts/e2e.ts): the CRE's own engine (mcp-host-core and mcp-client) with a
# local Ollama model, logging every event to apps/cre/scripts/results/e2e/.
#
# Settings (environment variables, all optional; the model ones are shared with make chat):
#   CHAT_MODEL        Ollama model name                (default: gemma4:e4b)
#   CHAT_MIN_CONTEXT  context window, in tokens        (default: 16384)
#   CRE_POLICY        before each tool call: allow, ask or deny (default: allow; queries are
#                     still confirmed by the MCP server)
#   CRE_DIR           your own clone of the CRE, used as it is (default: apps/cre); see
#                     lib/cre_checks.sh
#   CRE_REF           the CRE branch, tag or commit to run (default: from .env, else main)
#   CRE_UPDATE        set to 0 to keep apps/cre where it is; by default every run moves it to
#                     the latest CRE_REF on GitHub (skipped when apps/cre has local changes)
#   MCP_PORT          host port of the MCP server      (default: from .env, else 3100)

PROJECT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
OLLAMA_DEFAULT_URL="http://localhost:11434/v1"

CHAT_MODEL="${CHAT_MODEL:-gemma4:e4b}"
CHAT_MODEL_URL="$OLLAMA_DEFAULT_URL" # the CRE's terminal chat talks to Ollama only
CHAT_MIN_CONTEXT="${CHAT_MIN_CONTEXT:-16384}"
CRE_POLICY="${CRE_POLICY:-allow}"
# shellcheck source=lib/chat_checks.sh
. "$PROJECT_DIR/setup/scripts/lib/chat_checks.sh"
# shellcheck source=lib/cre_checks.sh
. "$PROJECT_DIR/setup/scripts/lib/cre_checks.sh"

printf "\n\033[1;36mChecking CRE prerequisites\033[0m\n"

# 1. Node.js 24 or later, the CRE's requirement. Falls back to the newest one nvm installed.
printf "\n\033[1;35m[1/4]\033[0m Node.js\n"
cre_check_node

# 2. The CRE source, at CRE_REF, installed and built
printf "\n\033[1;35m[2/4]\033[0m CRE\n"
cre_update
cre_install_build
cd "$CRE_DIR" || exit 1

# 3. The demo's MCP server
printf "\n\033[1;35m[3/4]\033[0m Arranger MCP server\n"
check_mcp_server

# 4. The model
printf "\n\033[1;35m[4/4]\033[0m Model\n"
check_model

printf "\n\033[1;32m✓ Starting the CRE chat\033[0m\n"
printf "  Try: \"What datasets are available?\"\n"
printf "  When a query needs confirming: type a to accept, d to decline.\n"
printf "  /quit or Ctrl+C quits.\n\n"

LOG_LEVEL=fatal exec "$CRE_DIR/node_modules/.bin/tsx" scripts/e2e.ts \
    --model "$CHAT_MODEL" \
    --base-url "$OLLAMA_DEFAULT_URL" \
    --mcp-url "http://localhost:${MCP_PORT}/mcp" \
    --context "$CHAT_MIN_CONTEXT" \
    --policy "$CRE_POLICY" \
    --system-prompt "$PROJECT_DIR/setup/chat/instructions.md"
