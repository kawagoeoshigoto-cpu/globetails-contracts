import { sql, sqlOne } from "./db";
import type { AppUser } from "./types";
import type { AuthViewer } from "./auth/provider";

export async function findUserBySub(sub: string): Promise<AppUser | null> {
  return sqlOne<AppUser>(
    `select * from users where cursor_sub = $1 and deleted_at is null`,
    [sub],
  );
}

/**
 * Resolve or bootstrap app user.
 * First person to access claims admin when bootstrap_admin_claimed is false.
 * Subsequent unknown users are not auto-created (admin must register — phase 2 UI).
 */
export async function ensureAppUser(viewer: AuthViewer): Promise<AppUser | null> {
  const existing = await findUserBySub(viewer.sub);
  if (existing) {
    // Keep email/name loosely in sync without inventing data
    if (
      (viewer.email && viewer.email !== existing.email) ||
      (viewer.name && viewer.name !== existing.display_name)
    ) {
      await sql(
        `update users set
           email = coalesce(nullif($2, ''), email),
           display_name = coalesce(nullif($3, ''), display_name),
           updated_at = now()
         where id = $1`,
        [existing.id, viewer.email, viewer.name],
      );
      return (await findUserBySub(viewer.sub))!;
    }
    return existing;
  }

  const setting = await sqlOne<{ value: string }>(
    `select value from app_settings where key = 'bootstrap_admin_claimed'`,
  );
  const claimed = setting?.value === "true";

  if (!claimed) {
    const rows = await sql<AppUser>(
      `insert into users (cursor_sub, email, display_name, role)
       values ($1, $2, $3, 'admin')
       returning *`,
      [
        viewer.sub,
        viewer.email || `${viewer.sub}@local.dev`,
        viewer.name || "管理者",
      ],
    );
    await sql(
      `update app_settings set value = 'true', updated_at = now() where key = 'bootstrap_admin_claimed'`,
    );
    return rows[0] ?? null;
  }

  return null;
}

export async function listActiveUsers(): Promise<AppUser[]> {
  return sql<AppUser>(
    `select * from users where deleted_at is null and is_active = true order by display_name`,
  );
}
