---
name: use-gunshi-cli
description: TypeScript の CLI を gunshi で作る・直すときに使う。サブコマンドやオプションを足すとき、新しい CLI を作るとき、package.json の依存に gunshi があるリポジトリで引数の処理を触るときに読む。
---

# gunshi で CLI を作る

CLI の引数の処理には gunshi を使う。cac・yargs・commander は使わない。

gunshi は 1.0 前で、バージョンによって API が変わる。記憶で書かず、入っているバージョンのドキュメントを読む。

1. `package.json` で gunshi のバージョンを確かめる
2. `node_modules/@gunshi/docs/**/*.md` を読む。なければ `bun add -d @gunshi/docs@<gunshi と同じバージョン>` で入れる。同じ番号の版がないときや、依存を足したくないときは、`node_modules/gunshi` の型定義と同じリポジトリの既存のコマンドを手本にする

エントリのファイルにはコマンドの定義だけを書き、処理は別のファイルの関数にする。そうすれば、CLI を起動しなくてもテストできる。
