import { noStore, requireRole, requireSession } from "@/lib/auth/provider";
import {
  createContract,
  listContracts,
  normalizeContractInput,
} from "@/lib/contracts";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;

  const url = new URL(request.url);
  const includeDeleted = url.searchParams.get("includeDeleted") === "1";
  const onlyDeleted = url.searchParams.get("onlyDeleted") === "1";
  if ((includeDeleted || onlyDeleted) && session.user.role !== "admin") {
    return Response.json(
      { error: "削除済みの閲覧は管理者のみです" },
      { status: 403, headers: noStore() },
    );
  }

  const result = await listContracts({
    q: url.searchParams.get("q") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
    form: url.searchParams.get("form") ?? undefined,
    auto_renew: url.searchParams.get("auto_renew") ?? undefined,
    includeDeleted,
    onlyDeleted,
    limit: Number(url.searchParams.get("limit") ?? 50) || 50,
    offset: Number(url.searchParams.get("offset") ?? 0) || 0,
  });
  return Response.json(result, { headers: noStore() });
}

export async function POST(request: Request) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const roleOk = requireRole(session, ["admin", "manager"]);
  if (roleOk !== true) return roleOk;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const input = normalizeContractInput(body);
    const created = await createContract(input, session.user);
    return Response.json(created, { status: 201, headers: noStore() });
  } catch (e) {
    const message = e instanceof Error ? e.message : "登録に失敗しました";
    return Response.json({ error: message }, { status: 400, headers: noStore() });
  }
}
