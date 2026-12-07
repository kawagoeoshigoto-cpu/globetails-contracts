# GLOBETAILS CONTRACT MANAGER

株式会社グローブテイルズ向け 社内契約管理 Web アプリ。

## 起動（ローカル / PGlite）

```bash
npm install
npm run seed          # 初回: マイグレーション + 架空契約10件
npm run dev           # http://localhost:3000
```

- `DATABASE_URL` 未設定時は `data/pglite` に永続化する PGlite を使用
- 認証は Cursor identity。ローカルでは `cursor/identity.dev.js` のシミュレート視聴者
- 初回アクセス時、未登録ユーザーがいなければ最初のユーザーが admin になる

### サンプルデータの削除
- ダッシュボードの「サンプル一括削除」（admin）または `POST /api/contracts/samples/purge`
- 論理削除のみ。再投入は `npm run seed`（未削除のサンプルが10件未満のとき）

## 本番（publish-app）

- `cursor-app.json` で Postgres を宣言
- `npm run build` がマイグレーションを適用
- **公開範囲は private 推奨**（必要なら team）。ファイルアップロード機能なし
- 運用: 利用者は `/users` で事前登録（メール紐付け）または初回ブートストラップ admin から招待相当の登録を行う

## 権限

| 操作 | 管理者 (admin) | 一般管理担当者 (manager) |
|---|---|---|
| 契約の閲覧・登録・編集・保管場所 | ○ | ○ |
| 契約の論理削除・復元 | ○ | × |
| 利用者管理 | ○ | × |
| 操作履歴の閲覧 | ○ | ○ |

## 主なパス

| パス | 内容 |
|---|---|
| `/` | ダッシュボード（期限カード・対応必要一覧） |
| `/contracts` | 契約一覧・高度検索・CSV |
| `/contracts/new` | 新規登録 |
| `/contracts/[id]` | 詳細（保管場所・変更履歴） |
| `/contracts/[id]/edit` | 編集 |
| `/activity` | 操作履歴 |
| `/users` | 利用者管理（admin） |
| `/api/contracts/export` | CSVエクスポート（UTF-8 BOM） |

### 期限アラート（Asia/Tokyo）
- 自動更新あり → 解約通知期限を監視（無ければ期限不明。終了日で補完しない）
- なし → 終了日
- 不明 → 確認対象
- 表示帯: 超過 / 7 / 30 / 60 / 90 日

## バックアップ

アプリのデータは Postgres（本番）または PGlite ファイル（ローカル）に保存されます。定期バックアップは Cursor Apps / プラットフォーム側の Postgres バックアップを想定します。

### 本番（Postgres）
- publish-app が付与する Postgres を利用。オペレーターはプラットフォームのバックアップ機能を利用してください。
- 手動ダンプ例（接続文字列は環境にのみ存在。リポジトリやログに書かない）:

```bash
pg_dump "$DATABASE_URL" --format=custom --file="globetails-$(date +%Y%m%d).dump"
# 復元例
pg_restore --clean --if-exists -d "$DATABASE_URL" globetails-YYYYMMDD.dump
```

### ローカル（PGlite）
- データディレクトリ: `data/pglite/`（git 管理外）
- バックアップ: ディレクトリを丸ごとコピー

```bash
cp -a data/pglite "backup/pglite-$(date +%Y%m%d)"
```

- 復元: 停止後にコピーを `data/pglite` へ戻す
- 再シードで初期化: `npm run db:reset-local`（既存ローカルデータ削除）
