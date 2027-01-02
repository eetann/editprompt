#!/usr/bin/env bash
# Claude Code の SessionStart フック。クラウドのセッションに mise と Betterleaks を入れて、lefthook の pre-commit が動くようにする。
# コンテナはセッションごとに作り直されるので、環境のセットアップスクリプトでなくフックにして、リポジトリで管理する。
# 手元のマシンでは何もしない。
#
# 入れられなくてもセッションは始める。pre-commit は検査を飛ばさず、コミットが止まる。
set -uo pipefail

[ "${CLAUDE_CODE_REMOTE:-}" = true ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
[ -f mise.toml ] || exit 0

# Betterleaks の版は mise.toml だけに書く
version=$(sed -n 's|^"aqua:betterleaks/betterleaks" *= *"\([^"]*\)".*|\1|p' mise.toml)
[ -n "$version" ] || exit 0
tool="aqua:betterleaks/betterleaks@$version"

# SessionStart フックの標準出力は Claude に渡るので、失敗したときだけ書く
fail() {
	echo "cloud-setup: $1。pre-commit が通らないときは --no-verify で飛ばさず、原因を直すかユーザーに伝える"
	exit 0
}

log=$(mktemp)
trap 'rm -f "$log"' EXIT
run() {
	"$@" >"$log" 2>&1 || {
		tail -5 "$log"
		fail "失敗した: $*"
	}
}

command -v mise >/dev/null 2>&1 || run npm install -g @jdxcode/mise@2026.12.14
run mise trust mise.toml
mise where "$tool" >/dev/null 2>&1 && exit 0

# クラウドの既定のネットワーク設定では mise install が配布元に届かないので、Go でビルドして mise に登録する。
# この方法で入れた betterleaks は、--version が dev になる
command -v go >/dev/null 2>&1 || fail "go がないので Betterleaks を入れられない"
dir="$HOME/.local/share/cloud-setup/betterleaks-$version"
run env GOBIN="$dir" go install "github.com/betterleaks/betterleaks/v2@v$version"
run mise link -f "$tool" "$dir"
