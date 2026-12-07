import { noStore, requireRole, requireSession } from "@/lib/auth/provider";
import type { UserRole } from "@/lib/constants";
import {
  getUserById,
  softDeleteUser,
  updateUser,
} from "@/lib/users";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const roleOk = requireRole(session, ["admin"]);
  if (roleOk !== true) return roleOk;
  const { id } = await ctx.params;
  const user = await getUserById(id);
  if (!user) {
    return Response.json({ error: "見つかりません" }, { status: 404, headers: noStore() });
  }
  return Response.json(user, { headers: noStore() });
}

export async function PUT(request: Request, ctx: Ctx) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const roleOk = requireRole(session, ["admin"]);
  if (roleOk !== true) return roleOk;
  const { id } = await ctx.params;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const updated = await updateUser(
      id,
      {
        display_name:
          body.display_name != null ? String(body.display_name) : undefined,
        email: body.email != null ? String(body.email) : undefined,
        role: body.role != null ? (String(body.role) as UserRole) : undefined,
        is_active:
          body.is_active != null ? Boolean(body.is_active) : undefined,
      },
      session.user,
    );
    if (!updated) {
      return Response.json({ error: "見つかりません" }, { status: 404, headers: noStore() });
    }
    return Response.json(updated, { headers: noStore() });
  } catch (e) {
    const message = e instanceof Error ? e.message : "更新に失敗しました";
    return Response.json({ error: message }, { status: 400, headers: noStore() });
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const roleOk = requireRole(session, ["admin"]);
  if (roleOk !== true) return roleOk;
  const { id } = await ctx.params;
  try {
    const ok = await softDeleteUser(id, session.user);
    if (!ok) {
      return Response.json({ error: "見つかりません" }, { status: 404, headers: noStore() });
    }
    return Response.json({ ok: true }, { headers: noStore() });
  } catch (e) {
    const message = e instanceof Error ? e.message : "削除に失敗しました";
    return Response.json({ error: message }, { status: 400, headers: noStore() });
  }
}
