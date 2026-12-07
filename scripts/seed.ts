/**
 * Seed 10 fictional contracts + bootstrap admin for local PGlite.
 * Run: npm run seed
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile } from "node:fs/promises";

const dataDir = path.join(process.cwd(), "data", "pglite");

async function main() {
  await mkdir(dataDir, { recursive: true });
  const db = new PGlite(dataDir);
  await db.waitReady;

  await db.exec(`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `);
  const doneRows = await db.query<{ name: string }>("select name from schema_migrations");
  const done = new Set(doneRows.rows.map((r) => r.name));
  const files = (await readdir("migrations"))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    if (done.has(file)) continue;
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
    await db.query("insert into schema_migrations (name) values ($1)", [file]);
    console.log("applied", file);
  }

  // Bootstrap admin matching identity.dev.js
  let admin = (
    await db.query<{ id: string }>(
      `select id from users where cursor_sub = $1`,
      ["user:dev"],
    )
  ).rows[0];
  if (!admin) {
    admin = (
      await db.query<{ id: string }>(
        `insert into users (cursor_sub, email, display_name, role)
         values ('user:dev', 'dev@example.com', 'Dev Viewer', 'admin')
         returning id`,
      )
    ).rows[0]!;
    await db.query(
      `update app_settings set value = 'true', updated_at = now() where key = 'bootstrap_admin_claimed'`,
    );
    console.log("created bootstrap admin");
  }

  const existingSamples = await db.query<{ c: string }>(
    `select count(*)::text as c from contracts where is_sample = true and deleted_at is null`,
  );
  if (Number(existingSamples.rows[0]?.c ?? 0) >= 10) {
    console.log("samples already present, skip insert");
    await db.close();
    return;
  }

  const samples = [
    {
      title: "秘密保持契約（サンプルA社）",
      counterparty: "株式会社サンプルA",
      type: "NDA",
      form: "electronic",
      status: "signed",
      signed: "2025-04-01",
      start: "2025-04-01",
      end: "2026-03-31",
      auto: "yes",
      renew: 12,
      notice: 30,
      kind: "electronic" as const,
    },
    {
      title: "業務委託契約（デザイン支援）",
      counterparty: "合同会社ベータデザイン",
      type: "業務委託",
      form: "hybrid",
      status: "signed",
      signed: "2025-06-15",
      start: "2025-07-01",
      end: "2026-06-30",
      auto: "no",
      renew: null,
      notice: 60,
      kind: "paper" as const,
    },
    {
      title: "クラウド利用契約（SaaS）",
      counterparty: "クラウドガンマ株式会社",
      type: "SaaS",
      form: "electronic",
      status: "internal_review",
      signed: null,
      start: null,
      end: null,
      auto: "unknown",
      renew: null,
      notice: null,
      kind: "electronic" as const,
    },
    {
      title: "オフィス賃貸借契約",
      counterparty: "デルタ不動産株式会社",
      type: "賃貸借",
      form: "paper",
      status: "signed",
      signed: "2024-01-01",
      start: "2024-01-01",
      end: "2026-12-31",
      auto: "yes",
      renew: 24,
      notice: 90,
      kind: "paper" as const,
    },
    {
      title: "システム開発請負契約",
      counterparty: "イプシロンシステムズ",
      type: "請負",
      form: "electronic",
      status: "counterparty_review",
      signed: null,
      start: "2026-04-01",
      end: "2027-03-31",
      auto: "no",
      renew: null,
      notice: 14,
      kind: "electronic" as const,
    },
    {
      title: "人材紹介契約",
      counterparty: "ゼータ人材サービス",
      type: "人材紹介",
      form: "electronic",
      status: "awaiting_seal",
      signed: null,
      start: null,
      end: null,
      auto: "unknown",
      renew: null,
      notice: null,
      kind: "electronic" as const,
    },
    {
      title: "販促物制作契約",
      counterparty: "イータクリエイティブ",
      type: "業務委託",
      form: "paper",
      status: "drafting",
      signed: null,
      start: null,
      end: null,
      auto: "unknown",
      renew: null,
      notice: null,
      kind: "paper" as const,
    },
    {
      title: "保守サポート契約（終了済）",
      counterparty: "シータテック株式会社",
      type: "保守",
      form: "hybrid",
      status: "ended",
      signed: "2023-01-10",
      start: "2023-02-01",
      end: "2025-01-31",
      auto: "no",
      renew: null,
      notice: 30,
      kind: "electronic" as const,
    },
    {
      title: "ライセンス契約（ソフトウェア）",
      counterparty: "イオタソフトウェア",
      type: "ライセンス",
      form: "electronic",
      status: "signed",
      signed: "2025-09-01",
      start: "2025-09-01",
      end: "2026-08-31",
      auto: "yes",
      renew: 12,
      notice: 45,
      kind: "electronic" as const,
    },
    {
      title: "顧問契約（法務）",
      counterparty: "カッパ法律事務所",
      type: "顧問",
      form: "paper",
      status: "signed",
      signed: "2025-01-01",
      start: "2025-01-01",
      end: "2025-12-31",
      auto: "yes",
      renew: 12,
      notice: 30,
      kind: "paper" as const,
    },
  ];

  for (const s of samples) {
    const num = (
      await db.query<{ n: string }>(
        `select nextval('contract_management_number_seq')::text as n`,
      )
    ).rows[0]!.n;
    const management = `GT-${String(Number(num)).padStart(5, "0")}`;
    let noticeDeadline: string | null = null;
    if (s.end && s.notice != null) {
      const [y, m, d] = s.end.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      dt.setUTCDate(dt.getUTCDate() - s.notice);
      noticeDeadline = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
    }

    const contract = (
      await db.query<{ id: string }>(
        `insert into contracts (
          management_number, title, counterparty_name, contract_type, form, status,
          signed_on, start_on, end_on, auto_renew, renewal_period_months, notice_period_days,
          notice_deadline_on, owner_user_id, notes, is_sample, created_by, updated_by
        ) values (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,true,$16,$16
        ) returning id`,
        [
          management,
          s.title,
          s.counterparty,
          s.type,
          s.form,
          s.status,
          s.signed,
          s.start,
          s.end,
          s.auto,
          s.renew,
          s.notice,
          noticeDeadline,
          admin.id,
          "シード用の架空データです。",
          admin.id,
        ],
      )
    ).rows[0]!;

    if (s.kind === "electronic") {
      await db.query(
        `insert into contract_locations (
          contract_id, location_kind, storage_type, storage_url, folder_name, file_name,
          e_contract_service_name, service_management_number, notes, is_primary, sort_order
        ) values ($1,'electronic',$2,$3,$4,$5,$6,$7,$8,true,0)`,
        [
          contract.id,
          "Google Drive",
          "https://drive.google.com/drive/folders/sample",
          "契約書/2025",
          `${s.title}.pdf`,
          s.status === "signed" ? "クラウドサイン" : null,
          s.status === "signed" ? `CS-${management}` : null,
          "サンプル電子保管",
        ],
      );
    } else {
      await db.query(
        `insert into contract_locations (
          contract_id, location_kind, storage_place, cabinet_number, shelf_number,
          file_number, original_or_copy, notes, is_primary, sort_order
        ) values ($1,'paper',$2,$3,$4,$5,$6,$7,true,0)`,
        [
          contract.id,
          "本社 書庫",
          "C-02",
          "3",
          management,
          "original",
          "サンプル紙保管",
        ],
      );
    }

    await db.query(
      `insert into contract_change_logs (contract_id, change_type, summary, changed_by)
       values ($1, 'created', $2, $3)`,
      [contract.id, `サンプル契約「${s.title}」を登録`, admin.id],
    );
    console.log("seeded", management, s.title);
  }

  await db.close();
  console.log("seed complete");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
