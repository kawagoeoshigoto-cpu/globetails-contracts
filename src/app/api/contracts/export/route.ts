import { noStore, requireSession } from "@/lib/auth/provider";
import { contractsToCsv } from "@/lib/csv";
import { listContracts, type ContractListFilters } from "@/lib/contracts";
import { parseDateInput } from "@/lib/dates";
import { sql } from "@/lib/db";
import type { ContractLocation } from "@/lib/types";

export const dynamic = "force-dynamic";

function str(v: string | null): string | undefined {
  return v && v.trim() ? v.trim() : undefined;
}

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;

  const url = new URL(request.url);
  const onlyDeleted = url.searchParams.get("deleted") === "1";
  if (onlyDeleted && session.user.role !== "admin") {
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
    onlyDeleted,
    limit: 500,
    offset: 0,
  };

  const { rows } = await listContracts(filters);
  const ids = rows.map((r) => r.id);
  const locationsByContract = new Map<string, ContractLocation[]>();
  if (ids.length) {
    const placeholders = ids.map((_, idx) => `$${idx + 1}`).join(",");
    const locs = await sql<ContractLocation>(
      `select * from contract_locations
       where deleted_at is null and contract_id in (${placeholders})
       order by sort_order, created_at`,
      ids,
    );
    for (const loc of locs) {
      const list = locationsByContract.get(loc.contract_id) ?? [];
      list.push(loc);
      locationsByContract.set(loc.contract_id, list);
    }
  }

  const csv = contractsToCsv(
    rows.map((r) => ({
      ...r,
      locations: locationsByContract.get(r.id) ?? [],
    })),
  );

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return new Response(csv, {
    status: 200,
    headers: {
      "cache-control": "private, no-store",
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="contracts-${stamp}.csv"`,
    },
  });
}
