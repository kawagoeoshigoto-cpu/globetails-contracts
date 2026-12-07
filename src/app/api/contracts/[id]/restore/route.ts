import { noStore, requireRole, requireSession } from "@/lib/auth/provider";
import { restoreContract } from "@/lib/contracts";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const roleOk = requireRole(session, ["admin"]);
  if (roleOk !== true) return roleOk;
  const { id } = await ctx.params;
  const ok = await restoreContract(id, session.user);
  if (!ok) {
    return Response.json({ error: "復元対象が見つかりません" }, { status: 404, headers: noStore() });
  }
  return Response.json({ ok: true }, { headers: noStore() });
}
