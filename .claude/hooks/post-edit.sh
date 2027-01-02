#!/usr/bin/env bash
# Claude Code の PostToolUse（Edit|Write）フック。編集した .ts / .tsx に oxlint --fix と oxfmt をかけ、
# 自動で直らなかったエラーだけを exit 2 で Claude に返す。
#
# 対象を絞りたいリポジトリでは、settings.json の command の前に POST_EDIT_DIRS を書く（ルートからの相対パスを空白区切り）。
#   "command": "POST_EDIT_DIRS='src scripts' \"$CLAUDE_PROJECT_DIR\"/.claude/hooks/post-edit.sh"
set -uo pipefail

command -v jq >/dev/null 2>&1 || exit 0

file=$(jq -r '.tool_input.file_path // empty')
[ -n "$file" ] && [ -f "$file" ] || exit 0

case "$file" in
*.ts | *.tsx) ;;
*) exit 0 ;;
esac

# リポジトリの外（スクラッチパッドなど）は触らない
case "$file" in
"$CLAUDE_PROJECT_DIR"/*) rel=${file#"$CLAUDE_PROJECT_DIR"/} ;;
/*) exit 0 ;;
*) rel=$file ;;
esac

# 生成物は触らない
case "/$rel" in
*/node_modules/* | */.expo/* | */dist/* | */web-build/* | */build/* | */ios/* | */android/*) exit 0 ;;
esac

if [ -n "${POST_EDIT_DIRS:-}" ]; then
	matched=0
	for dir in $POST_EDIT_DIRS; do
		case "$rel" in "$dir"/*) matched=1 ;; esac
	done
	[ "$matched" = 1 ] || exit 0
fi

bin="$CLAUDE_PROJECT_DIR/node_modules/.bin"
[ -x "$bin/oxlint" ] || exit 0

"$bin/oxlint" --fix "$file" >/dev/null 2>&1
"$bin/oxfmt" "$file" >/dev/null 2>&1

if ! out=$("$bin/oxlint" "$file" 2>&1); then
	echo "$out" >&2
	exit 2
fi
