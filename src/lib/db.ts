import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const localDataDir = path.join(process.cwd(), "data", "pglite");

let pool: pg.Pool | undefined;
let local: Promise<PGlite> | undefined;
let migratedLocal = false;

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await pool.query(text, params)).rows as T[];
  }
  local ??= startLocal().catch((error: unknown) => {
    local = undefined;
    migratedLocal = false;
    throw error;
  });
  const db = await local;
  return (await db.query<T>(text, params)).rows;
}

export async function sqlOne<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await sql<T>(text, params);
  return rows[0] ?? null;
}

async function startLocal(): Promise<PGlite> {
  await mkdir(localDataDir, { recursive: true });
  const db = new PGlite(localDataDir);
  await db.waitReady;
  if (!migratedLocal) {
    await applyLocalMigrations(db);
    migratedLocal = true;
  }
  return db;
}

async function applyLocalMigrations(db: PGlite): Promise<void> {
  await db.exec(`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `);
  const doneRows = await db.query<{ name: string }>("select name from schema_migrations");
  const done = new Set(doneRows.rows.map((r) => r.name));
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    if (done.has(file)) continue;
    const body = await readFile(`migrations/${file}`, "utf8");
    await db.exec(body);
    await db.query("insert into schema_migrations (name) values ($1)", [file]);
  }
}
