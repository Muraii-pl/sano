#!/usr/bin/env bash
# Hook PostToolUse (Claude Code): formatuje prettierem plik edytowany przez agenta.
# Czyta JSON zdarzenia ze stdin. Nigdy nie blokuje pracy agenta (zawsze exit 0).
set -uo pipefail

root="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
file=$(jq -r '.tool_input.file_path // empty' 2>/dev/null)
[ -z "$file" ] && exit 0
[ -f "$file" ] || exit 0

case "$file" in
  "$root"/*) ;;      # tylko pliki z tego repo
  *) exit 0 ;;
esac

prettier="$root/node_modules/.bin/prettier"
[ -x "$prettier" ] || exit 0

# --ignore-unknown: pomija typy plików, których prettier nie zna; .prettierignore jest respektowany.
(cd "$root" && "$prettier" --write --ignore-unknown --log-level=warn "$file") >/dev/null 2>&1 || true
exit 0
