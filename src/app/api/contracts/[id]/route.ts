import { noStore, requireRole, requireSession } from "@/lib/auth/provider";
import {
  getContract,
  normalizeContractInput,
  softDeleteContract,
  updateContract,
} from "@/lib/contracts";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const { id } = await ctx.params;
  const url = new URL(request.url);
  const includeDeleted = url.searchParams.get("includeDeleted") === "1";
  if (includeDeleted && session.user.role !== "admin") {
    return Response.json(
      { error: "削除済みの閲覧は管理者のみです" },
      { status: 403, headers: noStore() },
    );
  }
  const contract = await getContract(id, { includeDeleted });
  if (!contract) {
    return Response.json({ error: "見つかりません" }, { status: 404, headers: noStore() });
  }
  if (contract.deleted_at && session.user.role !== "admin") {
    return Response.json({ error: "見つかりません" }, { status: 404, headers: noStore() });
  }
  return Response.json(contract, { headers: noStore() });
}

export async function PUT(request: Request, ctx: Ctx) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const roleOk = requireRole(session, ["admin", "manager"]);
  if (roleOk !== true) return roleOk;
  const { id } = await ctx.params;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const input = normalizeContractInput(body);
    const updated = await updateContract(id, input, session.user);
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
  // 仕様: 論理削除・復元は管理者のみ（manager は削除復元不可）
  const roleOk = requireRole(session, ["admin"]);
  if (roleOk !== true) return roleOk;
  const { id } = await ctx.params;
  const ok = await softDeleteContract(id, session.user);
  if (!ok) {
    return Response.json({ error: "見つかりません" }, { status: 404, headers: noStore() });
  }
  return Response.json({ ok: true }, { headers: noStore() });
}
