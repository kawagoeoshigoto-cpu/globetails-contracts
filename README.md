# GLOBETAILS CONTRACT MANAGER

株式会社グローブテイルズ向け 社内契約管理 Web アプリ（フェーズ1基盤）。

## 起動（ローカル / PGlite）

```bash
npm install
npm run seed          # 初回: マイグレーション + 架空契約10件
npm run dev           # http://localhost:3000
```

- `DATABASE_URL` 未設定時は `data/pglite` に永続化する PGlite を使用
- 認証は Cursor identity。ローカルでは `cursor/identity.dev.js` のシミュレート視聴者
- 初回アクセス時、未登録ユーザーがいなければ最初のユーザーが admin になる

## 本番（publish-app）

- `cursor-app.json` で Postgres を宣言
- `npm run build` がマイグレーションを適用
- private / team 公開想定（ファイルアップロード機能なし）

## 主なパス

| パス | 内容 |
|---|---|
| `/` | ダッシュボード（期限カード・対応必要一覧） |
| `/contracts` | 契約一覧・高度検索・CSV |
| `/contracts/new` | 新規登録 |
| `/contracts/[id]` | 詳細 |
| `/contracts/[id]/edit` | 編集 |
| `/api/contracts` | CRUD / 検索 API |
| `/api/contracts/export` | CSVエクスポート（UTF-8 BOM） |
| `/api/contracts/samples/purge` | サンプル一括論理削除（admin） |

### 期限アラート（Asia/Tokyo）
- 自動更新あり → 解約通知期限を監視（無ければ期限不明。終了日で補完しない）
- なし → 終了日
- 不明 → 確認対象
- 表示帯: 超過 / 7 / 30 / 60 / 90 日
