#!/bin/bash
# QA with the CRE's eval harness (apps/cre/apps/mcp-cli): prepares the CRE (Node 24 or later,
# apps/cre at CRE_REF, installed and built), checks what each command needs, then runs
# `npm run eval -w apps/mcp-cli -- <command>` with its settings taken from Prelude's.
# Run through the make targets: make eval, eval-compare, eval-scorecard, eval-bootstrap,
# eval-verify.
#
# Usage:
#   eval.sh run                      check the MCP server, the test bed and the model, run the
#                                    cases, then write the run's report
#   eval.sh compare <run A> <run B>  compare two runs (folders, or run ids in qa-results/)
#   eval.sh scorecard <run>...       the standard scorecard across runs
#   eval.sh bootstrap                draft each case's expected result from the CSVs, derive it
#                                    through Arranger, and verify it where the two agree
#   eval.sh verify <file> [ids...]   verify from an earlier bootstrap file, such as with an
#                                    override (the harness's verify-expectations)
#
# Results go to qa-results/ in Prelude (git-ignored), so they survive CRE updates. bootstrap
# and verify write into the CRE's case set, which is committed in the CRE repository; until
# those changes are committed or discarded there, apps/cre is not updated. With CRE_DIR set, they
# go to your own clone instead.
#
# Settings (environment variables, all optional):
#   CASES             run, bootstrap: case ids, comma-separated; id#n keeps phrasing n, from 0
#                     (default: all). verify: the case ids to verify
#   CATEGORY          run, bootstrap: answerable, unanswerable, ambiguous or improper,
#                     comma-separated (default: all)
#   INSTRUCTIONS      on or off: send the CRE's instructions (setup/chat/instructions.md) as the
#                     system prompt, or only what the MCP server provides (default: on)
#   ALLOW_DRIFT       set to 1 to run on a test bed that no longer matches its snapshot; the run then
#                     records the test bed as it is (qa-results/live-fingerprint-<time>.txt)
#   AGREEING          verify: set to 1 to verify every case where Arranger and the CSV
#                     cross-check agree
#   WRITE             verify: set to 1 to write the verifications; without it, a dry run
#   CHAT_MODEL        model name                      (default: gemma4:e4b)
#   CHAT_MODEL_URL    OpenAI-compatible endpoint      (default: http://localhost:11434/v1, Ollama)
#   CHAT_MODEL_KEY    API key for that endpoint       (default: none; Ollama needs none)
#   CHAT_MIN_CONTEXT  the served context window, in tokens (default: 16384)
#   CRE_DIR, CRE_REF, CRE_UPDATE  which CRE to run: see lib/cre_checks.sh
#   MCP_PORT          host port of the MCP server     (default: from .env, else 3100)
#   TESTBED_DATA_DIR  the test-data folder, for the CSV cross-check (default: from .env)
# Any of the harness's own settings (LLM_*, EVAL_*; see apps/cre/apps/mcp-cli/.env.schema) not
# set here passes through, such as LLM_REASONING_EFFORT or EVAL_INCLUDE_HELD_OUT.

set -o pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
CALLER_DIR="$(pwd)"
OLLAMA_DEFAULT_URL="http://localhost:11434/v1"

CHAT_MODEL="${CHAT_MODEL:-gemma4:e4b}"
CHAT_MODEL_URL="${CHAT_MODEL_URL:-$OLLAMA_DEFAULT_URL}"
CHAT_MIN_CONTEXT="${CHAT_MIN_CONTEXT:-16384}"
# shellcheck source=lib/chat_checks.sh
. "$PROJECT_DIR/setup/scripts/lib/chat_checks.sh"
# shellcheck source=lib/cre_checks.sh
. "$PROJECT_DIR/setup/scripts/lib/cre_checks.sh"
# shellcheck source=lib/testbed_checks.sh
. "$PROJECT_DIR/setup/scripts/lib/testbed_checks.sh"

HARNESS_DIR="$CRE_DIR/apps/mcp-cli"
EXPECTATIONS_DIR="$HARNESS_DIR/eval/case-set/expectations"
QA_RESULTS_DIR="$PROJECT_DIR/qa-results"
COMMAND="${1:-}"
[ $# -gt 0 ] && shift

case "${INSTRUCTIONS:-on}" in
    on|off) ;;
    *) fail "INSTRUCTIONS must be on or off, not ${INSTRUCTIONS}" ;;
esac

warn() { printf "   └─ \033[1;33mWarning:\033[0m %s\n" "$1"; }
step() { printf "\n\033[1;35m[%s]\033[0m %s\n" "$1" "$2"; }

# A path given on the command line, made absolute against the directory make ran in.
absolute() { case "$1" in /*) printf '%s' "$1" ;; *) printf '%s/%s' "$CALLER_DIR" "$1" ;; esac; }

# A run folder: a path, or a run id in qa-results/.
run_folder() {
    if [ -d "$(absolute "$1")" ]; then
        absolute "$1"
    elif [ -d "$QA_RESULTS_DIR/$1" ]; then
        printf '%s' "$QA_RESULTS_DIR/$1"
    else
        fail "No run folder $1" "Name a folder, or a run id in qa-results/, such as:" \
            "$(ls -1 "$QA_RESULTS_DIR" 2>/dev/null | grep -v '^scorecard-' | tail -n5 | sed 's/^/  /' | grep . || echo '  (no runs yet)')" >&2
    fi
}

# A bootstrap results file: a path, or a file name in the case set's expectations folder.
bootstrap_file() {
    if [ -f "$(absolute "$1")" ]; then
        absolute "$1"
    elif [ -f "$EXPECTATIONS_DIR/$1" ]; then
        printf '%s' "$EXPECTATIONS_DIR/$1"
    else
        fail "No bootstrap results file $1" "Name a file, or one in ${CRE_LABEL}'s case set, such as:" \
            "$(ls -1 "$EXPECTATIONS_DIR" 2>/dev/null | grep '\.jsonl$' | tail -n5 | sed 's/^/  /')" >&2
    fi
}

# The CRE at CRE_REF, with the eval harness in it, installed and built.
prepare_cre() {
    cre_update
    if ! grep -q '"eval"' "$HARNESS_DIR/package.json" 2>/dev/null; then
        if [ -n "$CRE_LOCAL" ]; then
            fail "${CRE_LABEL} at $(git -C "$CRE_DIR" log -1 --format=%h 2>/dev/null) has no eval harness (apps/mcp-cli)" \
                "Check out a branch that has it, such as feat/eval-harness, in your clone."
        fi
        fail "apps/cre at $(git -C "$CRE_DIR" log -1 --format=%h 2>/dev/null) has no eval harness (apps/mcp-cli)" \
            "CRE_REF is ${CRE_REF}: set it, in .env, to a CRE branch that has the harness (see .env.example)."
    fi
    cre_install_build
}

# Records the test bed as it is now, so the run's manifest shows how it differs from the saved snapshot
# (another MCP server build, or an allowed drift), not the snapshot it departs from.
record_live_fingerprint() {
    mkdir -p "$QA_RESULTS_DIR"
    DRIFT_FINGERPRINT="$QA_RESULTS_DIR/live-fingerprint-$(date -u +%Y-%m-%dT%H-%M-%SZ).txt"
    cp "$PROJECT_DIR/setup/testbed/current.txt" "$DRIFT_FINGERPRINT"
}

# The test bed matches its saved snapshot, or ALLOW_DRIFT=1. With "server-build-ok" (make eval),
# a difference in the MCP server's image alone is accepted when ARRANGER_MCP_IMAGE is set: that is
# the server build under test. Deriving expected answers (make eval-bootstrap) never accepts it.
check_testbed() {
    local mode=${1:-strict} output
    if output=$("$PROJECT_DIR/setup/scripts/testbed/fingerprint.sh" --check 2>&1); then
        info "Test bed matches its snapshot"
        return
    fi
    if [ "$mode" = "server-build-ok" ] && testbed_only_server_image_differs "$PROJECT_DIR" "$output"; then
        record_live_fingerprint
        info "Testing MCP server build $(testbed_server_image "$PROJECT_DIR") (ARRANGER_MCP_IMAGE); everything else matches the snapshot"
        info "The run records the build it used: ${DRIFT_FINGERPRINT#"$PROJECT_DIR/"}"
        return
    fi
    if [ "$mode" = "strict" ] && testbed_only_server_image_differs "$PROJECT_DIR" "$output"; then
        fail "ARRANGER_MCP_IMAGE is set ($(testbed_server_image "$PROJECT_DIR")), so the MCP server isn't the baseline build" \
            "Expected answers are derived on the baseline build only. Remove ARRANGER_MCP_IMAGE from .env, run make start, then try again."
    fi
    printf '%s\n' "$output" | tail -n 12 | sed 's/^/      /'
    if [ "$ALLOW_DRIFT" = "1" ]; then
        # Record the test bed as it is now, so the run's manifest shows the difference (for example
        # another MCP server image, from ARRANGER_MCP_IMAGE), not the saved snapshot it departs from.
        record_live_fingerprint
        warn "The test bed differs from its snapshot; running anyway (ALLOW_DRIFT=1)."
        warn "The run's manifest records the test bed as it is now: ${DRIFT_FINGERPRINT#"$PROJECT_DIR/"}"
        return
    fi
    fail "The test bed differs from its saved snapshot, so this run would not compare with earlier ones" \
        "See every difference with: make testbed-check" \
        "Run anyway with ALLOW_DRIFT=1, or save a new snapshot with: make testbed-snapshot"
}

# The harness's settings, from Prelude's.
export_settings() {
    if [ -z "$TESTBED_DATA_DIR" ] && [ -f "$PROJECT_DIR/.env" ]; then
        TESTBED_DATA_DIR=$(sed -n 's/^TESTBED_DATA_DIR=//p' "$PROJECT_DIR/.env" | tail -n1 | sed -e 's/^"//' -e 's/"$//')
    fi
    # `none`: a test bed restored from a snapshot, with no test-data folder
    [ "$TESTBED_DATA_DIR" = "none" ] && TESTBED_DATA_DIR=""
    case "$TESTBED_DATA_DIR" in /*|"") ;; *) TESTBED_DATA_DIR="$PROJECT_DIR/$TESTBED_DATA_DIR" ;; esac
    export TESTBED_DATA_DIR
    export MCP_SERVER_URL="http://localhost:${MCP_PORT}/mcp"
    export LLM_BASE_URL="$CHAT_MODEL_URL"
    export LLM_MODEL="$CHAT_MODEL"
    export LLM_CONTEXT_LENGTH="$CHAT_MIN_CONTEXT"
    [ -n "$CHAT_MODEL_KEY" ] && export LLM_API_KEY="$CHAT_MODEL_KEY"
    export EVAL_OUT_DIR="$QA_RESULTS_DIR"
    export EVAL_TESTBED_SNAPSHOT_PATH="${DRIFT_FINGERPRINT:-$PROJECT_DIR/setup/testbed/snapshot.txt}"
    export EVAL_SYSTEM_PROMPT_PATH="${EVAL_SYSTEM_PROMPT_PATH:-$PROJECT_DIR/setup/chat/instructions.md}"
    export EVAL_INSTRUCTIONS="${INSTRUCTIONS:-on}"
    export EVAL_CASE_FILTER="${CASES:-}"
    export EVAL_CATEGORY_FILTER="${CATEGORY:-}"
}

# The case set's CSV cross-check (crosscheck.py, with uv) against TESTBED_DATA_DIR: writes each
# selected case's draft from the CSVs, keeping a verified result the CSVs still agree with.
# Without it the derivation still runs, but compares with the drafts as they were.
crosscheck() {
    local output
    if ! command -v uv >/dev/null 2>&1; then
        warn "uv is not installed, so no drafts were written from the CSVs"
        return
    fi
    if [ -z "$TESTBED_DATA_DIR" ] || [ ! -d "$TESTBED_DATA_DIR" ]; then
        warn "TESTBED_DATA_DIR is not set to the test-data folder (in .env), so no drafts were written"
        return
    fi
    info "Writing the drafts from the CSVs (about 30 seconds)"
    if output=$(cd "$HARNESS_DIR/eval/case-set" &&
        uv run --quiet crosscheck.py --write-drafts ${CASES:+--only "$CASES"} 2>&1); then
        printf '%s\n' "$output" | grep -c '^written' | sed 's/^/      Drafts written or refreshed: /'
    else
        printf '%s\n' "$output" | tail -n 12 | sed 's/^/      /'
        warn "Some premises or stored results differ from the CSVs (above); the review shows them per case"
    fi
}

harness() { (cd "$CRE_DIR" && npm run --silent eval -w apps/mcp-cli -- "$@"); }

case "$COMMAND" in
    run)
        printf "\n\033[1;36mChecking QA run prerequisites\033[0m\n"
        step 1/5 "Node.js"
        cre_check_node
        step 2/5 "CRE"
        prepare_cre
        step 3/5 "Arranger MCP server"
        check_mcp_server
        step 4/5 "Test bed"
        check_testbed server-build-ok
        step 5/5 "Model"
        check_model
        export_settings
        mkdir -p "$QA_RESULTS_DIR"
        log=$(mktemp "${TMPDIR:-/tmp}/eval-run.XXXXXX")
        printf "\n\033[1;32m✓ Running the cases\033[0m (cases: %s; category: %s; CRE's instructions: %s)\n\n" \
            "${CASES:-all}" "${CATEGORY:-all}" "$EVAL_INSTRUCTIONS"
        harness run 2>&1 | tee "$log"
        status=$?
        run_dir=$(sed -n 's/^Output: //p' "$log" | tail -n1)
        rm -f "$log"
        [ "$status" -eq 0 ] && [ -n "$run_dir" ] || fail "The run failed (see above)"
        printf "\n\033[1;36mWriting the report\033[0m\n"
        harness report "$run_dir" >/dev/null || fail "Writing the report failed" \
            "Try again with: cd ${CRE_DIR} && npm run eval -w apps/mcp-cli -- report $run_dir"
        printf "\n\033[1;32m✓ Done\033[0m\n"
        grep -v -e '^#' -e '^[[:space:]]*$' "$run_dir/report.md" | head -n1 | sed 's/^/  /'
        printf "  Report: %s\n" "${run_dir#"$PROJECT_DIR/"}/report.md"
        ;;
    compare)
        [ $# -eq 2 ] || fail "Name two runs: make eval-compare A=<run> B=<run>"
        a=$(run_folder "$1") || exit 1
        b=$(run_folder "$2") || exit 1
        cre_check_node
        prepare_cre
        export_settings
        harness compare "$a" "$b"
        ;;
    scorecard)
        [ $# -gt 0 ] || fail "Name at least one run: make eval-scorecard RUNS=\"<run> <run>\""
        count=$#
        for run in "$@"; do
            folder=$(run_folder "$run") || exit 1
            set -- "$@" "$folder"
        done
        shift "$count"
        cre_check_node
        prepare_cre
        export_settings
        mkdir -p "$QA_RESULTS_DIR"
        harness scorecard "$@" --out "$QA_RESULTS_DIR"
        ;;
    bootstrap)
        printf "\n\033[1;36mChecking prerequisites\033[0m\n"
        step 1/5 "Node.js"
        cre_check_node
        step 2/5 "CRE"
        prepare_cre
        step 3/5 "Arranger MCP server"
        check_mcp_server
        step 4/5 "Test bed"
        check_testbed
        export_settings
        step 5/5 "Drafts from the CSVs"
        crosscheck
        printf "\n\033[1;32m✓ Deriving the expected results, and verifying where Arranger and the CSVs agree\033[0m\n\n"
        harness bootstrap-expectations --verify || fail "bootstrap-expectations failed (see above)"
        printf "\n  Written to %s's case set: cases.jsonl, and the bootstrap and review files in\n" "$CRE_LABEL"
        printf "  expectations/. Read the review for any case left unverified, check git diff, and commit\n"
        printf "  in the CRE repository.\n"
        ;;
    verify|approve)
        [ $# -gt 0 ] || fail "Name the bootstrap results file: make eval-verify FILE=<file>"
        file=$(bootstrap_file "$1") || exit 1
        # The cases named in CASES (comma-separated ids)
        set -- "$file" $(printf '%s' "${CASES:-}" | tr ',' ' ')
        [ "$AGREEING" = "1" ] && set -- "$@" --agreeing
        [ "$WRITE" = "1" ] && set -- "$@" --write
        cre_check_node
        prepare_cre
        export_settings
        harness verify-expectations "$@" || exit 1
        if [ "$WRITE" = "1" ]; then
            printf "\n  The verifications are in %s's case set: commit them in the CRE repository.\n" "$CRE_LABEL"
        else
            printf "\n  A dry run: nothing was written. WRITE=1 writes the verifications.\n"
        fi
        ;;
    *)
        fail "Unknown command ${COMMAND:-(none)}" "Use: run, compare, scorecard, bootstrap or verify (see make help)"
        ;;
esac
