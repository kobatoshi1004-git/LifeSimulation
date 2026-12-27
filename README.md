# LifePlan Studio

個人・世帯向けライフプランシミュレーションWebアプリ（PWA対応・モバイルファースト）。
**Google Drive（データ保存） + Google Apps Script（API） + GitHub Pages（配信）** のサーバーレス構成で動作します。

## セキュリティ設計
- **実データ・個人情報・GAS設定はGitHubに一切含めない**
  - `仕様書/`、`tests/local/`、`gas/`、`.clasp.json`、`.env` 等は `.gitignore` で除外。
- **同一ドメイン（`<user>.github.io`）の他アプリとの分離**
  - `localStorage` の全キーに固有プレフィックス `lifeplan_v1_` を付与。
  - APIトークンは他アプリと別文字列を使用し、URLクエリパラメータでは受け取らない（設定画面から手入力）。
  - 外部CDNを読み込まず、ライブラリはすべてビルド時に同梱。

## 開発・テストコマンド

```bash
npm install
npm run dev         # ローカル開発サーバー
npm run typecheck   # TypeScript型チェック
npm test            # Vitest単体テスト（ダミーデータのみ）
npm run build       # 本番ビルド（dist/）
```

## ローカル回帰テスト（`.gitignore` 対象）
実データJSONおよびExcel正解値は `tests/local/` に配置し、以下で検証します：

```bash
npm run test:local
```

## GitHub Pages 自動デプロイ
1. GitHub上に**新規の空リポジトリ**を作成し、このプロジェクトをpushする（`.gitignore` が有効であることを事前確認）。
2. リポジトリ設定 → **Pages** → Source を **GitHub Actions** に変更する。
3. `.github/workflows/ci-deploy.yml` が `main` push 時に自動で型チェック・単体テスト・ビルド・デプロイを実行する。

## スマホへのインストール（PWA）
- **iOS (Safari)**: 共有ボタン → 「ホーム画面に追加」
- **Android (Chrome)**: メニュー → 「アプリをインストール」/「ホーム画面に追加」

## GASバックエンド
`.gitignore` 対象の `gas/README.md` を参照して Google Apps Script Webアプリをデプロイし、アプリの「データ」タブからURLとトークンを設定してください。
