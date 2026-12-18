#!/bin/bash
# CRE setup shared by `make cre` and the `make eval` targets: sourced, never run directly.
#
# Expects PROJECT_DIR to be set, and info and fail to be defined (chat_checks.sh defines them).
# Sets CRE_DIR, CRE_LABEL (how messages name it) and CRE_REF when it is not already set. Each
# check exits through fail.
#
# Settings (environment variables, all optional):
#   CRE_DIR     your own clone of the CRE, used as it is: whatever branch it is on, edits
#               included. Nothing is fetched or switched, and CRE_REF and CRE_UPDATE are
#               ignored. From the environment, else .env; a relative path is from Prelude.
#               Default: apps/cre, the submodule, kept at CRE_REF
#   CRE_REF     the CRE branch, tag or commit to run in apps/cre (default: from .env, else main)
#   CRE_UPDATE  set to 0 to keep apps/cre where it is; by default every run moves it to the
#               latest CRE_REF on GitHub (skipped when apps/cre has local changes)

# A setting from .env: the last line that sets it, without quotes or trailing spaces.
env_setting() {
    [ -f "$PROJECT_DIR/.env" ] || return 0
    sed -n "s/^$1=//p" "$PROJECT_DIR/.env" | tail -n1 | sed -e 's/^"//' -e 's/"$//' -e 's/[[:space:]]*$//'
}

[ -n "$CRE_DIR" ] || CRE_DIR=$(env_setting CRE_DIR)
if [ -n "$CRE_DIR" ]; then
    case "$CRE_DIR" in
        "~/"*) CRE_DIR="$HOME/${CRE_DIR#"~/"}" ;;
        /*) ;;
        *) CRE_DIR="$PROJECT_DIR/$CRE_DIR" ;;
    esac
    [ -d "$CRE_DIR" ] && CRE_DIR=$(cd "$CRE_DIR" && pwd)
    CRE_LOCAL=1
    CRE_LABEL="your CRE clone ($(printf '%s' "$CRE_DIR" | sed "s|^$HOME/|~/|"))"
else
    CRE_DIR="$PROJECT_DIR/apps/cre"
    CRE_LOCAL=""
    CRE_LABEL="apps/cre"
fi
NODE_MAJOR_MIN=24

# The CRE ref: from the environment, else .env, else main.
if [ -z "$CRE_REF" ] && [ -f "$PROJECT_DIR/.env" ]; then
    CRE_REF=$(sed -n 's/^CRE_REF=//p' "$PROJECT_DIR/.env" | tail -n1 | sed -e 's/^"//' -e 's/"$//' -e 's/[[:space:]]*$//')
fi
CRE_REF="${CRE_REF:-main}"

node_major() { "$1" -p 'process.versions.node.split(".")[0]' 2>/dev/null; }

# Node.js 24 or later, the CRE's requirement. Falls back to the newest one nvm installed,
# putting it first on PATH. Sets NODE.
cre_check_node() {
    local found dir
    NODE="$(command -v node)"
    if [ -z "$NODE" ] || [ "$(node_major "$NODE")" -lt "$NODE_MAJOR_MIN" ] 2>/dev/null; then
        found=""
        for dir in $(ls -d "${NVM_DIR:-$HOME/.nvm}"/versions/node/v* 2>/dev/null | sort -V -r); do
            if [ "$(node_major "$dir/bin/node")" -ge "$NODE_MAJOR_MIN" ] 2>/dev/null; then
                found="$dir/bin"
                break
            fi
        done
        if [ -z "$found" ]; then
            fail "The CRE needs Node.js ${NODE_MAJOR_MIN} or later; found ${NODE:+$("$NODE" -v)}${NODE:-none}" \
                "Install it, for example with nvm: nvm install ${NODE_MAJOR_MIN}" \
                "then run the make command again."
        fi
        export PATH="$found:$PATH"
        NODE="$found/node"
        info "Using $("$NODE" -v) from nvm (the default node is older)"
    else
        info "Node.js $("$NODE" -v)"
    fi
}

# Move apps/cre to the latest CRE_REF on GitHub, unless told not to or there are local edits
# to keep. A ref GitHub does not have stops the run; GitHub out of reach does not. Your own clone
# (CRE_DIR) is never moved.
cre_update() {
    if [ ! -f "$CRE_DIR/package.json" ]; then
        if [ -n "$CRE_LOCAL" ]; then
            fail "No CRE at $CRE_DIR (CRE_DIR)" \
                "Set CRE_DIR to your clone of the CRE repository, or remove it to use apps/cre."
        fi
        fail "The CRE is not in apps/cre" "Fetch it with: git submodule update --init apps/cre"
    fi
    if [ -n "$CRE_LOCAL" ]; then
        info "Using ${CRE_LABEL} as it is (CRE_DIR): nothing fetched or switched"
    elif [ "$CRE_UPDATE" = "0" ]; then
        info "Not updating (CRE_UPDATE=0)"
    elif [ -n "$(git -C "$CRE_DIR" status --porcelain 2>/dev/null)" ]; then
        info "apps/cre has local changes, so it was not updated to the latest ${CRE_REF}"
    elif git -C "$CRE_DIR" fetch --quiet origin "$CRE_REF" 2>/dev/null; then
        if [ "$(git -C "$CRE_DIR" rev-parse HEAD)" != "$(git -C "$CRE_DIR" rev-parse FETCH_HEAD)" ]; then
            git -C "$CRE_DIR" checkout --quiet --detach FETCH_HEAD \
                || fail "Could not move apps/cre to the latest ${CRE_REF}"
            info "Updated to the latest ${CRE_REF}"
        fi
    elif git -C "$CRE_DIR" ls-remote --quiet origin HEAD >/dev/null 2>&1; then
        fail "The CRE has no branch, tag or commit named ${CRE_REF} on GitHub (CRE_REF)" \
            "If it is a new branch, push it first; or set CRE_REF to one that exists." \
            "To run apps/cre as it is, without updating: CRE_UPDATE=0"
    else
        info "Could not reach GitHub; using the CRE already in apps/cre"
    fi
}

# Install the CRE's dependencies when they are missing or out of date, then build it.
cre_install_build() {
    (
        cd "$CRE_DIR" || exit 1
        if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
            info "Installing the CRE's dependencies (first run takes a minute or two)"
            npm ci --no-audit --no-fund --loglevel=error >/dev/null || fail "npm ci failed in ${CRE_LABEL}"
        fi
        npm run build --silent >/dev/null 2>&1 \
            || fail "Building the CRE failed" "See the error with: cd ${CRE_DIR} && npm run build"
    ) || exit 1
    local where="CRE_REF ${CRE_REF}"
    if [ -n "$CRE_LOCAL" ]; then
        where="branch $(git -C "$CRE_DIR" branch --show-current 2>/dev/null)"
        [ "$where" = "branch " ] && where="no branch"
        [ -n "$(git -C "$CRE_DIR" status --porcelain 2>/dev/null)" ] && where="$where, with uncommitted changes"
    fi
    info "CRE $(git -C "$CRE_DIR" log -1 --format='%h %s' 2>/dev/null | cut -c1-70) (${where})"
}
