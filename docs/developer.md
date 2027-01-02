## 🔧 Development

Development uses the Node.js version in `mise.toml`, which is newer than the minimum for users (`engines` in `apps/cli/package.json`).

```bash
git clone https://github.com/eetann/editprompt.git
cd editprompt
bun install

bun run build      # or `bun run dev` to rebuild on change
bun run test
bun run lint
bun run typecheck
```

Run these at the repository root. The repository is a bun workspace: the CLI, which is the published `editprompt` package, is in `apps/cli`, and code used by two or more apps goes in `packages/`.

`bun install` also sets up a pre-commit hook that scans the staged changes for secrets with Betterleaks. It needs [mise](https://mise.jdx.dev/): run `mise install` once to get the version pinned in `mise.toml`.

For the architecture and the rules the code relies on, see [AGENTS.md](../AGENTS.md). For the multiplexer constraints behind the implementation, see [modes.md](modes.md).

### 💻 Trying a Local Build

Point your configuration at the built `apps/cli/dist/index.js` instead of the installed `editprompt`, then run `bun run build` after each change.

tmux:

```tmux
set-option -g @editprompt-cmd "node ~/path/to/editprompt/apps/cli/dist/index.js"

bind -n M-q run-shell '\
  #{@editprompt-cmd} resume --target-pane #{pane_id} || \
  tmux split-window -v -l 10 -c "#{pane_current_path}" \
    "#{@editprompt-cmd} open --editor nvim --always-copy --target-pane #{pane_id}"'
```

For other terminals and editor integrations, replace `editprompt` with `node ~/path/to/editprompt/apps/cli/dist/index.js` the same way.

### 🚀 Releasing

`bun run release` pushes a `v*` tag, and the workflow then stages the package on npm. It is not public until a maintainer approves it with 2FA under Staged Packages on [npmjs.com](https://www.npmjs.com/package/editprompt/access). The GitHub Release is created before that approval.
