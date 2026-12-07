import { noStore, requireRole, requireSession } from "@/lib/auth/provider";
import {
  createContract,
  listContracts,
  normalizeContractInput,
  type ContractListFilters,
} from "@/lib/contracts";
import { parseDateInput } from "@/lib/dates";

export const dynamic = "force-dynamic";

function str(v: string | null): string | undefined {
  return v && v.trim() ? v.trim() : undefined;
}

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;

  const url = new URL(request.url);
  const includeDeleted = url.searchParams.get("includeDeleted") === "1";
  const onlyDeleted = url.searchParams.get("onlyDeleted") === "1" || url.searchParams.get("deleted") === "1";
  if ((includeDeleted || onlyDeleted) && session.user.role !== "admin") {
    return Response.json(
      { error: "削除済みの閲覧は管理者のみです" },
      { status: 403, headers: noStore() },
    );
  }

  let end_on_from: string | undefined;
  let end_on_to: string | undefined;
  try {
    end_on_from = parseDateInput(url.searchParams.get("end_on_from")) ?? undefined;
    end_on_to = parseDateInput(url.searchParams.get("end_on_to")) ?? undefined;
  } catch (e) {
    const message = e instanceof Error ? e.message : "日付が不正です";
    return Response.json({ error: message }, { status: 400, headers: noStore() });
  }

  const filters: ContractListFilters = {
    q: str(url.searchParams.get("q")),
    title: str(url.searchParams.get("title")),
    counterparty_name: str(url.searchParams.get("counterparty_name")),
    contract_type: str(url.searchParams.get("contract_type")),
    status: str(url.searchParams.get("status")),
    status_group:
      url.searchParams.get("status_group") === "in_progress" ? "in_progress" : undefined,
    form: str(url.searchParams.get("form")),
    auto_renew: str(url.searchParams.get("auto_renew")),
    owner_user_id: str(url.searchParams.get("owner_user_id")),
    alert: str(url.searchParams.get("alert")),
    end_on_from,
    end_on_to,
    sort: (str(url.searchParams.get("sort")) as ContractListFilters["sort"]) ?? "updated_desc",
    includeDeleted,
    onlyDeleted,
    limit: Number(url.searchParams.get("limit") ?? 50) || 50,
    offset: Number(url.searchParams.get("offset") ?? 0) || 0,
  };

  const result = await listContracts(filters);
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
