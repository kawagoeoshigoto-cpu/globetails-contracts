/**
 * Thin auth provider abstraction.
 * Current: Cursor identity. Swap implementation later for password login without rewriting call sites.
 */

import {
  getIdentity,
  requireIdentity as cursorRequireIdentity,
} from "../../../cursor/identity.js";
import type { AppUser } from "../types";
import { ensureAppUser } from "../users";

export type AuthViewer = {
  sub: string;
  email: string;
  name: string;
  simulated: boolean;
  kind: "person" | "key";
};

export type AuthSession = {
  viewer: AuthViewer;
  user: AppUser;
};

function toViewer(identity: {
  sub: string;
  email: string;
  name: string;
  simulated?: boolean;
  kind?: "person" | "key";
}): AuthViewer {
  return {
    sub: identity.sub,
    email: identity.email || "",
    name: identity.name || identity.email || "ユーザー",
    simulated: Boolean(identity.simulated),
    kind: identity.kind ?? "person",
  };
}

/** Resolve current viewer + app user (bootstrap admin on first person). */
export async function requireSession(request: Request): Promise<AuthSession | Response> {
  const identity = await cursorRequireIdentity(request);
  if (identity instanceof Response) return identity;

  if (identity.kind === "key") {
    return Response.json(
      { error: "この操作はユーザーのみ実行できます" },
      { status: 403, headers: noStore() },
    );
  }

  const viewer = toViewer(identity);
  const user = await ensureAppUser(viewer);
  if (!user) {
    return Response.json(
      { error: "アプリ利用者として登録されていません。管理者に連絡してください。" },
      { status: 403, headers: noStore() },
    );
  }
  if (!user.is_active || user.deleted_at) {
    return Response.json(
      { error: "アカウントが無効です" },
      { status: 403, headers: noStore() },
    );
  }
  return { viewer, user };
}

export async function getOptionalSession(
  request: Request,
): Promise<AuthSession | null> {
  const identity = await getIdentity(request);
  if (!identity.verified || identity.kind === "key") return null;
  const viewer = toViewer(identity);
  const user = await ensureAppUser(viewer);
  if (!user || !user.is_active || user.deleted_at) return null;
  return { viewer, user };
}

export function requireRole(
  session: AuthSession,
  roles: Array<"admin" | "manager">,
): true | Response {
  if (roles.includes(session.user.role)) return true;
  return Response.json(
    { error: "権限がありません" },
    { status: 403, headers: noStore() },
  );
}

export function noStore(): HeadersInit {
  return { "cache-control": "private, no-store" };
}
