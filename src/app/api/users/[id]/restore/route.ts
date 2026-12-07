import { noStore, requireRole, requireSession } from "@/lib/auth/provider";
import { restoreUser } from "@/lib/users";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const roleOk = requireRole(session, ["admin"]);
  if (roleOk !== true) return roleOk;
  const { id } = await ctx.params;
  try {
    const ok = await restoreUser(id, session.user);
    if (!ok) {
      return Response.json(
        { error: "復元対象が見つかりません" },
        { status: 404, headers: noStore() },
      );
    }
    return Response.json({ ok: true }, { headers: noStore() });
  } catch (e) {
    const message = e instanceof Error ? e.message : "復元に失敗しました";
    return Response.json({ error: message }, { status: 400, headers: noStore() });
  }
}
