import { logActivity } from "./activity";
import { sql, sqlOne } from "./db";
import type { AppUser } from "./types";
import type { AuthViewer } from "./auth/provider";
import type { UserRole } from "./constants";

export async function findUserBySub(sub: string): Promise<AppUser | null> {
  return sqlOne<AppUser>(
    `select * from users where cursor_sub = $1 and deleted_at is null`,
    [sub],
  );
}

async function findPendingByEmail(email: string): Promise<AppUser | null> {
  if (!email) return null;
  return sqlOne<AppUser>(
    `select * from users
     where lower(email) = lower($1)
       and deleted_at is null
       and (cursor_sub like 'pending:%' or cursor_sub = $2)
     order by created_at asc
     limit 1`,
    [email, `pending:${email.toLowerCase()}`],
  );
}

/**
 * Resolve or bootstrap app user.
 * First person to access claims admin when bootstrap_admin_claimed is false.
 * Pre-registered users (pending cursor_sub) bind on first login by email.
 */
export async function ensureAppUser(viewer: AuthViewer): Promise<AppUser | null> {
  const existing = await findUserBySub(viewer.sub);
  if (existing) {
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

  if (viewer.email) {
    const pending = await findPendingByEmail(viewer.email);
    if (pending) {
      await sql(
        `update users set
           cursor_sub = $2,
           display_name = coalesce(nullif($3, ''), display_name),
           updated_at = now()
         where id = $1`,
        [pending.id, viewer.sub, viewer.name],
      );
      return (await findUserBySub(viewer.sub))!;
    }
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

export async function listUsersForAdmin(opts: {
  includeInactive?: boolean;
  includeDeleted?: boolean;
} = {}): Promise<AppUser[]> {
  const where: string[] = [];
  if (!opts.includeDeleted) where.push(`deleted_at is null`);
  if (!opts.includeInactive && !opts.includeDeleted) where.push(`is_active = true`);
  // When includeInactive, show all non-deleted (active+inactive)
  if (opts.includeInactive && !opts.includeDeleted) {
    // already only deleted_at is null
  }
  const whereSql = where.length ? `where ${where.join(" and ")}` : "";
  return sql<AppUser>(
    `select * from users ${whereSql}
     order by
       case when deleted_at is not null then 2 when is_active then 0 else 1 end,
       display_name`,
  );
}

export async function getUserById(id: string): Promise<AppUser | null> {
  return sqlOne<AppUser>(`select * from users where id = $1`, [id]);
}

export async function createUser(
  input: {
    email: string;
    display_name: string;
    role: UserRole;
    cursor_sub?: string | null;
  },
  actor: AppUser,
): Promise<AppUser> {
  const email = input.email.trim().toLowerCase();
  const display_name = input.display_name.trim();
  if (!email || !email.includes("@")) throw new Error("メールアドレスが不正です");
  if (!display_name) throw new Error("表示名は必須です");
  if (input.role !== "admin" && input.role !== "manager") {
    throw new Error("ロールが不正です");
  }

  const cursor_sub =
    input.cursor_sub?.trim() || `pending:${email}`;

  const dupEmail = await sqlOne<{ id: string }>(
    `select id from users where lower(email) = $1 and deleted_at is null`,
    [email],
  );
  if (dupEmail) throw new Error("同じメールの利用者が既に存在します");

  const dupSub = await sqlOne<{ id: string }>(
    `select id from users where cursor_sub = $1 and deleted_at is null`,
    [cursor_sub],
  );
  if (dupSub) throw new Error("同じ Cursor ID の利用者が既に存在します");

  const rows = await sql<AppUser>(
    `insert into users (cursor_sub, email, display_name, role, is_active)
     values ($1, $2, $3, $4, true)
     returning *`,
    [cursor_sub, email, display_name, input.role],
  );
  const created = rows[0]!;
  await logActivity({
    actorUserId: actor.id,
    actorSub: actor.cursor_sub,
    action: "user.create",
    entityType: "user",
    entityId: created.id,
    meta: { email, role: input.role },
  });
  return created;
}

export async function updateUser(
  id: string,
  input: {
    display_name?: string;
    email?: string;
    role?: UserRole;
    is_active?: boolean;
  },
  actor: AppUser,
): Promise<AppUser | null> {
  const before = await getUserById(id);
  if (!before || before.deleted_at) return null;

  const display_name =
    input.display_name != null ? input.display_name.trim() : before.display_name;
  const email =
    input.email != null ? input.email.trim().toLowerCase() : before.email;
  const role = input.role ?? before.role;
  const is_active = input.is_active ?? before.is_active;

  if (!display_name) throw new Error("表示名は必須です");
  if (!email || !email.includes("@")) throw new Error("メールアドレスが不正です");
  if (role !== "admin" && role !== "manager") throw new Error("ロールが不正です");

  if (before.id === actor.id && role !== "admin" && before.role === "admin") {
    // Prevent last admin demoting self without another admin — soft check
    const admins = await sql<{ c: string }>(
      `select count(*)::text as c from users
       where role = 'admin' and is_active = true and deleted_at is null and id <> $1`,
      [actor.id],
    );
    if (Number(admins[0]?.c ?? 0) === 0) {
      throw new Error("最後の管理者のロールは変更できません");
    }
  }

  const dup = await sqlOne<{ id: string }>(
    `select id from users where lower(email) = $1 and deleted_at is null and id <> $2`,
    [email, id],
  );
  if (dup) throw new Error("同じメールの利用者が既に存在します");

  const rows = await sql<AppUser>(
    `update users set
       display_name = $2, email = $3, role = $4, is_active = $5, updated_at = now()
     where id = $1 and deleted_at is null
     returning *`,
    [id, display_name, email, role, is_active],
  );
  const after = rows[0] ?? null;
  if (!after) return null;

  if (before.role !== after.role) {
    await logActivity({
      actorUserId: actor.id,
      actorSub: actor.cursor_sub,
      action: "user.role_update",
      entityType: "user",
      entityId: id,
      meta: { from: before.role, to: after.role },
    });
  } else if (before.is_active !== after.is_active) {
    await logActivity({
      actorUserId: actor.id,
      actorSub: actor.cursor_sub,
      action: after.is_active ? "user.activate" : "user.deactivate",
      entityType: "user",
      entityId: id,
    });
  } else {
    await logActivity({
      actorUserId: actor.id,
      actorSub: actor.cursor_sub,
      action: "user.update",
      entityType: "user",
      entityId: id,
    });
  }
  return after;
}

export async function softDeleteUser(id: string, actor: AppUser): Promise<boolean> {
  if (id === actor.id) throw new Error("自分自身は削除できません");
  const before = await getUserById(id);
  if (!before || before.deleted_at) return false;
  if (before.role === "admin") {
    const admins = await sql<{ c: string }>(
      `select count(*)::text as c from users
       where role = 'admin' and is_active = true and deleted_at is null and id <> $1`,
      [id],
    );
    if (Number(admins[0]?.c ?? 0) === 0) {
      throw new Error("最後の管理者は削除できません");
    }
  }
  await sql(
    `update users set deleted_at = now(), is_active = false, updated_at = now() where id = $1`,
    [id],
  );
  await logActivity({
    actorUserId: actor.id,
    actorSub: actor.cursor_sub,
    action: "user.soft_delete",
    entityType: "user",
    entityId: id,
  });
  return true;
}

export async function restoreUser(id: string, actor: AppUser): Promise<boolean> {
  const before = await getUserById(id);
  if (!before || !before.deleted_at) return false;
  await sql(
    `update users set deleted_at = null, is_active = true, updated_at = now() where id = $1`,
    [id],
  );
  await logActivity({
    actorUserId: actor.id,
    actorSub: actor.cursor_sub,
    action: "user.restore",
    entityType: "user",
    entityId: id,
  });
  return true;
}
