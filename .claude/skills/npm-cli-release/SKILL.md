---
name: npm-cli-release
description: bun で作った npm パッケージ（CLI・ライブラリ・プラグイン）を GitHub Actions から npm に公開する設定と手順。「リリースして」「npm に公開して」「publish のワークフローを直して」「新しい CLI やライブラリの CI を用意して」と言われたとき、公開が失敗したときに使う。
---

# npm パッケージの公開

タグ `v*` を push すると、GitHub Actions がビルドして npm に stage し、人が npm で承認すると公開される。npm のトークンはどこにも置かず、Trusted Publishing（OIDC）で認証する。

> ビルドと公開のジョブを分け、`.tgz` を OIDC で stage する流れは、まだ本番で動かしていない。最初のリリースでは、stage されたものの中身をよく見てから承認する。

## 新しいリポジトリの設定

### ファイル

1. `assets/ci.yaml` と `assets/publish.yaml` を `.github/workflows/` に、`assets/bunfig.toml` をルートにコピーし、Actions と npm のバージョンを最新にする。取り込み先が `dev` なら、`ci.yaml` の対象のブランチに足す
2. `package.json` に、ワークフローが呼ぶスクリプト（`lint`・`format:check`・`typecheck`・`build`・`test`）をそろえる。`lint` が整形も見るなら、`format:check` のステップを消す
3. `bun add -d --exact publint changelogithub@15.0.5` を実行する。`changelogithub` の 0.12 系は、`execa` 6 や `c12` 0.2 のような古い版を `bun.lock` に持ち込むので使わない

既にワークフローがあるリポジトリでは、丸ごと置き換えず、足りない対策だけを移す。それぞれの設定の理由はファイルのコメントにある。

`assets/publish.yaml` は、ルートの `package.json` を公開するリポジトリ用。モノレポでは、バージョンの確認・publint・`npm pack` を、公開するパッケージのディレクトリに向ける。

### GitHub と npm

画面での設定は人が行う。3つがそろうまで、タグを打たない。

1. **GitHub の environment**: `npm` を作り、使えるタグを `v*` に絞る
2. **npm の Trusted Publisher**: リポジトリ、ワークフローのファイル名 `publish.yaml`、environment `npm` を登録する。許可する操作は stage publish だけにする。直接の publish も許可すると、ワークフローを書き換えたタグを打つだけで、承認を飛ばして公開できてしまう
3. **npm の Publishing access**: トークンでの公開を禁止する

## リリースの手順

1. 作業ツリーがきれいで、main の CI が通っていることを確かめる
2. ビルドしてから `npm pack --dry-run` で、入るファイルを見る。`dist` があり、テストや設定ファイルが入っていなければよい
3. バージョンの上げ幅（patch・minor・major）をユーザーと決める
4. `bun run release` を実行する。lint やテストを通したあと bumpp が `package.json` を上げ、コミット・タグ・push まで行う。`release` がないリポジトリもあるので、先に `package.json` を見る
5. npmjs.com の Staged Packages で中身を見て、2要素認証を通して承認する。承認は人が行う

**4 は取り消せない公開につながるので、ユーザーに頼まれたときだけ実行する。** bumpp は対話式なので、エージェントから動かせなければ、コマンドを伝えて実行してもらう。

GitHub Release は承認の前に作られる。承認しないと決めたら、GitHub Release とタグの扱いもユーザーに確かめる。

## Bun で開発し、Node.js で動かす

利用者は Node.js で実行する。`bin` や `exports` が指すファイルから `Bun.*` や `bun:*` を使うと、手元では動くのに利用者の環境で落ちる。公開するコードでは `node:*` を使い、Bun だけの API はテストと開発用スクリプトに留める。公開前に、ビルドしたものを Node.js で動かす。ライブラリは自分の名前で読み込むと、`exports` の間違いにも気づける。

```bash
bun run build
node dist/index.js --help   # CLI。ファイル名は package.json の bin に合わせる
node --input-type=module -e 'console.log(await import("<パッケージ名>"))'   # ライブラリ・プラグイン
```

## 公開が失敗したら

- **OIDC の認証で落ちる**: npm の Trusted Publisher に登録したリポジトリ名・ワークフローのファイル名・environment が一致しているか、stage publish を許可しているか、公開するジョブに `id-token: write` があるか、npm が 11.5.1 以上かを見る
- **バージョンが既にある**: npm では同じバージョンを出し直せない。上げて出し直す
- **changelog のジョブだけ落ちた**: npm への stage は済んでいる。このジョブだけを再実行する
- **「`bin[...]` was invalid and removed」という警告が出る**: 無害なので直さなくてよい。公開したパッケージにも `bin` は残る
