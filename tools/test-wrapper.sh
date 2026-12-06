#!/bin/sh
# Tests ./redel's choice of folders, in scratch repositories. Run as `./redel test:wrapper`.
set -eu

src="$(cd "$(dirname "$0")/.." && pwd -P)"
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
fail=0
check() { # name, expected, actual
  if [ "$2" = "$3" ]; then echo "ok: $1"; else echo "FAIL: $1: expected '$2', got '$3'" >&2; fail=1; fi
}
# A project of its own: the wrapper and a task that prints the folders it chose.
make_project() {
  cp "$src/redel" "$1/redel"
  cat >"$1/mise.toml" <<'TOML'
[tasks.show]
run = 'echo "$MISE_DATA_DIR $UV_CACHE_DIR"'
TOML
}
run() { # dir, then env assignments
  dir="$1"
  shift
  (cd "$dir" && env -u REDEL_DEV -u REDEL_TOOLS -u REDEL_CACHE "$@" ./redel show 2>/dev/null | tail -1)
}

# The tool folders are in the clone's git folder, the same from a worktree.
repo="$scratch/clone"
mkdir -p "$repo"
make_project "$repo"
git -C "$repo" init -q
git -C "$repo" add -A
git -C "$repo" -c user.name=t -c user.email=t@t commit -q -m init
git -C "$repo" worktree add -q "$scratch/wt"
common="$(cd "$repo" && git rev-parse --path-format=absolute --git-common-dir)"
check "tools and caches land in the git common dir" \
  "$common/redel/tools/mise $common/redel/cache/uv" "$(run "$repo" env)"
check "a worktree shares the clone's tool folders" \
  "$common/redel/tools/mise $common/redel/cache/uv" "$(run "$scratch/wt" env)"

# REDEL_TOOLS and REDEL_CACHE together need no git folder.
plain="$scratch/plain"
mkdir -p "$plain"
make_project "$plain"
check "REDEL_TOOLS and REDEL_CACHE skip git" \
  "$scratch/t/mise $scratch/c/uv" "$(run "$plain" REDEL_TOOLS="$scratch/t" REDEL_CACHE="$scratch/c")"

# Outside a git checkout and with nothing set, it refuses.
status=0
(cd "$plain" && env -u REDEL_DEV -u REDEL_TOOLS -u REDEL_CACHE GIT_CEILING_DIRECTORIES="$scratch" \
  ./redel show >/dev/null 2>&1) || status=$?
check "a non-git folder without REDEL_DEV exits 1" 1 "$status"

exit "$fail"
