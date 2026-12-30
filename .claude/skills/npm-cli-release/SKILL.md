---
name: npm-cli-release
description: bun で作った CLI を GitHub Actions から npm に公開する設定と手順。「リリースして」「npm に公開して」「publish のワークフローを直して」「新しい CLI の CI を用意して」と言われたとき、公開が失敗したときに使う。
---

# npm への CLI の公開

タグ `v*` を push すると、GitHub Actions がビルドして npm に送る。npm のトークンはどこにも置かず、Trusted Publishing（OIDC）で認証する。

新しい CLI では、`assets/ci.yaml` と `assets/publish.yaml` を `.github/workflows/` に、`assets/bunfig.toml` をルートにコピーし、Actions と npm のバージョンを最新にする。既にワークフローがあるリポジトリでは、丸ごと置き換えず、足りない対策だけを移す。それぞれの設定の理由はファイルのコメントにある。

## リリースの手順

1. 作業ツリーがきれいで、main の CI が通っていることを確かめる
2. `npm pack --dry-run` で、入るファイルを見る。`dist` があり、テストや設定ファイルが入っていなければよい
3. バージョンの上げ幅（patch・minor・major）をユーザーと決める
4. `bun run release` を実行する。lint やテストを通したあと bumpp が `package.json` を上げ、コミット・タグ・push まで行う。`release` がないリポジトリもあるので、先に `package.json` を見る

**4 は取り消せない公開につながるので、ユーザーに頼まれたときだけ実行する。** bumpp は対話式なので、エージェントから動かせなければ、コマンドを伝えて実行してもらう。

`npm stage publish` を使うリポジトリでは、タグを push しただけではまだ公開されない。npmjs.com の Staged Packages で中身を見て、2要素認証を通して承認すると公開される。承認は人が行う。

## Bun で開発し、Node.js で動かす

利用者は Node.js で実行する。`bin` が指すファイルから `Bun.*` や `bun:*` を使うと、手元では動くのに利用者の環境で落ちる。公開するコードでは `node:*` を使い、Bun だけの API はテストと開発用スクリプトに留める。公開前に、ビルドしたものを Node.js で動かす。

```bash
bun run build && node dist/index.js --help   # ファイル名は package.json の bin に合わせる
```

## 公開が失敗したら

- **OIDC の認証で落ちる**: npm の Trusted Publisher に登録したリポジトリ名・ワークフローのファイル名・environment が一致しているか、`id-token: write` があるか、npm が 11.5.1 以上かを見る
- **バージョンが既にある**: npm では同じバージョンを出し直せない。上げて出し直す
- **changelog のジョブだけ落ちた**: 公開は済んでいる。このジョブだけを再実行する
