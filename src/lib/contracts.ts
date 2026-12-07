import { computeNoticeDeadline, parseDateInput } from "./dates";
import { sql, sqlOne } from "./db";
import { logActivity, logContractChange } from "./activity";
import {
  evaluateDeadline,
  matchesAlertFilter,
  type AlertFilter,
} from "./deadlines";
import { validateHttpsUrl } from "./url";
import type { AppUser, Contract, ContractInput, ContractLocation, LocationInput } from "./types";
import type {
  AutoRenew,
  ContractForm,
  ContractStatus,
} from "./constants";

export type ContractSort =
  | "updated_desc"
  | "updated_asc"
  | "end_on_asc"
  | "end_on_desc"
  | "title_asc"
  | "management_asc"
  | "counterparty_asc";

export type ContractListFilters = {
  q?: string;
  title?: string;
  counterparty_name?: string;
  contract_type?: string;
  status?: string;
  /** drafting|internal_review|counterparty_review|awaiting_seal */
  status_group?: "in_progress";
  form?: string;
  auto_renew?: string;
  owner_user_id?: string;
  /** end_on / notice watch helpers via alert filter applied in searchContracts */
  alert?: string;
  end_on_from?: string;
  end_on_to?: string;
  sort?: ContractSort;
  includeDeleted?: boolean;
  onlyDeleted?: boolean;
  limit?: number;
  offset?: number;
};

export type ContractWithLocations = Contract & {
  locations: ContractLocation[];
  owner_display_name?: string | null;
};

async function nextManagementNumber(): Promise<string> {
  const rows = await sql<{ n: string }>(
    `select nextval('contract_management_number_seq')::text as n`,
  );
  const n = Number(rows[0]?.n ?? 1);
  return `GT-${String(n).padStart(5, "0")}`;
}

function emptyToNull(v: string | null | undefined): string | null {
  if (v == null) return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function parseOptionalInt(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) {
    throw new Error("数値は0以上の整数で入力してください");
  }
  return n;
}

export function normalizeContractInput(raw: Record<string, unknown>): ContractInput {
  const title = String(raw.title ?? "").trim();
  const counterparty = String(raw.counterparty_name ?? "").trim();
  if (!title) throw new Error("契約名は必須です");
  if (!counterparty) throw new Error("相手方は必須です");

  const form = String(raw.form ?? "") as ContractForm;
  if (!["paper", "electronic", "hybrid"].includes(form)) {
    throw new Error("契約形態が不正です");
  }
  const status = String(raw.status ?? "") as ContractStatus;
  if (
    ![
      "drafting",
      "internal_review",
      "counterparty_review",
      "awaiting_seal",
      "signed",
      "ended",
    ].includes(status)
  ) {
    throw new Error("締結ステータスが不正です");
  }
  const auto_renew = String(raw.auto_renew ?? "unknown") as AutoRenew;
  if (!["yes", "no", "unknown"].includes(auto_renew)) {
    throw new Error("自動更新の値が不正です");
  }

  const signed_on = parseDateInput(
    raw.signed_on == null ? null : String(raw.signed_on),
  );
  const start_on = parseDateInput(raw.start_on == null ? null : String(raw.start_on));
  const end_on = parseDateInput(raw.end_on == null ? null : String(raw.end_on));

  // Pre-signing: signed_on / period not required. Do not invent values.
  if (status === "signed" || status === "ended") {
    // Still not forcing — unknown info must not be invented. Soft guidance only.
  }

  const renewal_period_months = parseOptionalInt(raw.renewal_period_months);
  const notice_period_days = parseOptionalInt(raw.notice_period_days);

  const locationsRaw = Array.isArray(raw.locations) ? raw.locations : [];
  const locations = locationsRaw.map((loc) => normalizeLocationInput(loc as Record<string, unknown>));

  return {
    title,
    counterparty_name: counterparty,
    contract_type: emptyToNull(raw.contract_type == null ? null : String(raw.contract_type)),
    form,
    status,
    signed_on,
    start_on,
    end_on,
    auto_renew,
    renewal_period_months,
    notice_period_days,
    owner_user_id: emptyToNull(
      raw.owner_user_id == null ? null : String(raw.owner_user_id),
    ),
    notes: emptyToNull(raw.notes == null ? null : String(raw.notes)),
    locations,
  };
}

function normalizeLocationInput(raw: Record<string, unknown>): LocationInput {
  const kind = String(raw.location_kind ?? "");
  if (kind !== "electronic" && kind !== "paper") {
    throw new Error("保管場所の形態が不正です");
  }
  const base: LocationInput = {
    id: raw.id ? String(raw.id) : undefined,
    location_kind: kind,
    notes: emptyToNull(raw.notes == null ? null : String(raw.notes)),
    is_primary: Boolean(raw.is_primary),
    sort_order: Number(raw.sort_order ?? 0) || 0,
    _delete: Boolean(raw._delete),
  };

  if (kind === "electronic") {
    const url = validateHttpsUrl(
      raw.storage_url == null ? null : String(raw.storage_url),
    );
    return {
      ...base,
      storage_type: emptyToNull(
        raw.storage_type == null ? null : String(raw.storage_type),
      ),
      storage_url: url,
      folder_name: emptyToNull(raw.folder_name == null ? null : String(raw.folder_name)),
      file_name: emptyToNull(raw.file_name == null ? null : String(raw.file_name)),
      e_contract_service_name: emptyToNull(
        raw.e_contract_service_name == null
          ? null
          : String(raw.e_contract_service_name),
      ),
      service_management_number: emptyToNull(
        raw.service_management_number == null
          ? null
          : String(raw.service_management_number),
      ),
    };
  }

  const ooc = emptyToNull(
    raw.original_or_copy == null ? null : String(raw.original_or_copy),
  );
  if (ooc && ooc !== "original" && ooc !== "copy") {
    throw new Error("原本・写しの値が不正です");
  }
  return {
    ...base,
    storage_place: emptyToNull(
      raw.storage_place == null ? null : String(raw.storage_place),
    ),
    cabinet_number: emptyToNull(
      raw.cabinet_number == null ? null : String(raw.cabinet_number),
    ),
    shelf_number: emptyToNull(
      raw.shelf_number == null ? null : String(raw.shelf_number),
    ),
    file_number: emptyToNull(
      raw.file_number == null ? null : String(raw.file_number),
    ),
    original_or_copy: ooc as "original" | "copy" | null,
  };
}

async function replaceLocations(
  contractId: string,
  locations: LocationInput[] | undefined,
): Promise<void> {
  if (!locations) return;

  // Soft-delete removed ones marked _delete or replace-all style: incoming list is full set
  const existing = await sql<ContractLocation>(
    `select * from contract_locations where contract_id = $1 and deleted_at is null`,
    [contractId],
  );
  const keepIds = new Set(
    locations.filter((l) => l.id && !l._delete).map((l) => l.id as string),
  );
  for (const ex of existing) {
    if (!keepIds.has(ex.id)) {
      await sql(
        `update contract_locations set deleted_at = now(), updated_at = now() where id = $1`,
        [ex.id],
      );
    }
  }

  let order = 0;
  for (const loc of locations) {
    if (loc._delete) continue;
    const sort = loc.sort_order ?? order++;
    if (loc.id && keepIds.has(loc.id)) {
      await sql(
        `update contract_locations set
          location_kind = $2,
          storage_type = $3, storage_url = $4, folder_name = $5, file_name = $6,
          e_contract_service_name = $7, service_management_number = $8,
          storage_place = $9, cabinet_number = $10, shelf_number = $11, file_number = $12,
          original_or_copy = $13, notes = $14, is_primary = $15, sort_order = $16,
          updated_at = now(), deleted_at = null
         where id = $1`,
        [
          loc.id,
          loc.location_kind,
          loc.storage_type ?? null,
          loc.storage_url ?? null,
          loc.folder_name ?? null,
          loc.file_name ?? null,
          loc.e_contract_service_name ?? null,
          loc.service_management_number ?? null,
          loc.storage_place ?? null,
          loc.cabinet_number ?? null,
          loc.shelf_number ?? null,
          loc.file_number ?? null,
          loc.original_or_copy ?? null,
          loc.notes ?? null,
          loc.is_primary ?? false,
          sort,
        ],
      );
    } else {
      await sql(
        `insert into contract_locations (
          contract_id, location_kind,
          storage_type, storage_url, folder_name, file_name,
          e_contract_service_name, service_management_number,
          storage_place, cabinet_number, shelf_number, file_number,
          original_or_copy, notes, is_primary, sort_order
        ) values (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16
        )`,
        [
          contractId,
          loc.location_kind,
          loc.storage_type ?? null,
          loc.storage_url ?? null,
          loc.folder_name ?? null,
          loc.file_name ?? null,
          loc.e_contract_service_name ?? null,
          loc.service_management_number ?? null,
          loc.storage_place ?? null,
          loc.cabinet_number ?? null,
          loc.shelf_number ?? null,
          loc.file_number ?? null,
          loc.original_or_copy ?? null,
          loc.notes ?? null,
          loc.is_primary ?? false,
          sort,
        ],
      );
    }
  }
}

function orderSql(sort: ContractSort | undefined): string {
  switch (sort) {
    case "updated_asc":
      return "c.updated_at asc";
    case "end_on_asc":
      return "c.end_on asc nulls last, c.updated_at desc";
    case "end_on_desc":
      return "c.end_on desc nulls last, c.updated_at desc";
    case "title_asc":
      return "c.title asc";
    case "management_asc":
      return "c.management_number asc";
    case "counterparty_asc":
      return "c.counterparty_name asc";
    case "updated_desc":
    default:
      return "c.updated_at desc";
  }
}

export async function listContracts(
  filters: ContractListFilters = {},
): Promise<{
  rows: Array<Contract & { owner_display_name: string | null }>;
  total: number;
}> {
  const where: string[] = [];
  const params: unknown[] = [];
  let i = 1;

  if (filters.onlyDeleted) {
    where.push(`c.deleted_at is not null`);
  } else if (!filters.includeDeleted) {
    where.push(`c.deleted_at is null`);
  }

  if (filters.q) {
    where.push(
      `(c.title ilike $${i} or c.counterparty_name ilike $${i} or c.management_number ilike $${i} or coalesce(c.contract_type,'') ilike $${i})`,
    );
    params.push(`%${filters.q}%`);
    i++;
  }
  if (filters.title) {
    where.push(`c.title ilike $${i++}`);
    params.push(`%${filters.title}%`);
  }
  if (filters.counterparty_name) {
    where.push(`c.counterparty_name ilike $${i++}`);
    params.push(`%${filters.counterparty_name}%`);
  }
  if (filters.contract_type) {
    where.push(`coalesce(c.contract_type,'') ilike $${i++}`);
    params.push(`%${filters.contract_type}%`);
  }
  if (filters.status) {
    where.push(`c.status = $${i++}`);
    params.push(filters.status);
  }
  if (filters.status_group === "in_progress") {
    where.push(
      `c.status in ('drafting','internal_review','counterparty_review','awaiting_seal')`,
    );
  }
  if (filters.form) {
    where.push(`c.form = $${i++}`);
    params.push(filters.form);
  }
  if (filters.auto_renew) {
    where.push(`c.auto_renew = $${i++}`);
    params.push(filters.auto_renew);
  }
  if (filters.owner_user_id) {
    where.push(`c.owner_user_id = $${i++}`);
    params.push(filters.owner_user_id);
  }
  if (filters.end_on_from) {
    where.push(`c.end_on >= $${i++}`);
    params.push(filters.end_on_from);
  }
  if (filters.end_on_to) {
    where.push(`c.end_on <= $${i++}`);
    params.push(filters.end_on_to);
  }

  const whereSql = where.length ? `where ${where.join(" and ")}` : "";
  const order = orderSql(filters.sort);

  // Alert filters need in-memory evaluation; fetch a wider set then slice.
  if (filters.alert) {
    const all = await sql<Contract & { owner_display_name: string | null }>(
      `select c.*, u.display_name as owner_display_name
       from contracts c
       left join users u on u.id = c.owner_user_id
       ${whereSql}
       order by ${order}`,
      params,
    );
    const alert = filters.alert as AlertFilter;
    const filtered = all.filter((row) =>
      matchesAlertFilter(evaluateDeadline(row), alert),
    );
    const limit = Math.min(filters.limit ?? 50, 200);
    const offset = filters.offset ?? 0;
    return {
      rows: filtered.slice(offset, offset + limit),
      total: filtered.length,
    };
  }

  const countRow = await sqlOne<{ c: string }>(
    `select count(*)::text as c from contracts c ${whereSql}`,
    params,
  );
  const limit = Math.min(filters.limit ?? 50, 100);
  const offset = filters.offset ?? 0;
  const rows = await sql<Contract & { owner_display_name: string | null }>(
    `select c.*, u.display_name as owner_display_name
     from contracts c
     left join users u on u.id = c.owner_user_id
     ${whereSql}
     order by ${order}
     limit $${i++} offset $${i++}`,
    [...params, limit, offset],
  );
  return { rows, total: Number(countRow?.c ?? 0) };
}

export async function getContract(
  id: string,
  opts: { includeDeleted?: boolean } = {},
): Promise<ContractWithLocations | null> {
  const contract = await sqlOne<Contract>(
    opts.includeDeleted
      ? `select * from contracts where id = $1`
      : `select * from contracts where id = $1 and deleted_at is null`,
    [id],
  );
  if (!contract) return null;
  const locations = await sql<ContractLocation>(
    `select * from contract_locations where contract_id = $1 and deleted_at is null order by sort_order, created_at`,
    [id],
  );
  let owner_display_name: string | null = null;
  if (contract.owner_user_id) {
    const owner = await sqlOne<{ display_name: string }>(
      `select display_name from users where id = $1`,
      [contract.owner_user_id],
    );
    owner_display_name = owner?.display_name ?? null;
  }
  return { ...contract, locations, owner_display_name };
}

export async function createContract(
  input: ContractInput,
  actor: AppUser,
): Promise<ContractWithLocations> {
  const management_number = await nextManagementNumber();
  const notice_deadline_on = computeNoticeDeadline(
    input.end_on ?? null,
    input.notice_period_days ?? null,
  );
  const rows = await sql<Contract>(
    `insert into contracts (
      management_number, title, counterparty_name, contract_type, form, status,
      signed_on, start_on, end_on, auto_renew, renewal_period_months, notice_period_days,
      notice_deadline_on, owner_user_id, notes, created_by, updated_by
    ) values (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$16
    ) returning *`,
    [
      management_number,
      input.title,
      input.counterparty_name,
      input.contract_type ?? null,
      input.form,
      input.status,
      input.signed_on ?? null,
      input.start_on ?? null,
      input.end_on ?? null,
      input.auto_renew,
      input.renewal_period_months ?? null,
      input.notice_period_days ?? null,
      notice_deadline_on,
      input.owner_user_id ?? null,
      input.notes ?? null,
      actor.id,
    ],
  );
  const created = rows[0]!;
  await replaceLocations(created.id, input.locations);
  await logContractChange({
    contractId: created.id,
    changeType: "created",
    summary: `契約「${created.title}」を登録しました`,
    changedBy: actor.id,
    after: created,
  });
  await logActivity({
    actorUserId: actor.id,
    actorSub: actor.cursor_sub,
    action: "contract.create",
    entityType: "contract",
    entityId: created.id,
  });
  return (await getContract(created.id))!;
}

export async function updateContract(
  id: string,
  input: ContractInput,
  actor: AppUser,
): Promise<ContractWithLocations | null> {
  const before = await getContract(id);
  if (!before) return null;
  const notice_deadline_on = computeNoticeDeadline(
    input.end_on ?? null,
    input.notice_period_days ?? null,
  );
  await sql(
    `update contracts set
      title = $2, counterparty_name = $3, contract_type = $4, form = $5, status = $6,
      signed_on = $7, start_on = $8, end_on = $9, auto_renew = $10,
      renewal_period_months = $11, notice_period_days = $12, notice_deadline_on = $13,
      owner_user_id = $14, notes = $15, updated_by = $16, updated_at = now()
     where id = $1 and deleted_at is null`,
    [
      id,
      input.title,
      input.counterparty_name,
      input.contract_type ?? null,
      input.form,
      input.status,
      input.signed_on ?? null,
      input.start_on ?? null,
      input.end_on ?? null,
      input.auto_renew,
      input.renewal_period_months ?? null,
      input.notice_period_days ?? null,
      notice_deadline_on,
      input.owner_user_id ?? null,
      input.notes ?? null,
      actor.id,
    ],
  );
  const locationsBefore = before.locations;
  await replaceLocations(id, input.locations);
  const after = await getContract(id);
  const locationsAfter = after?.locations ?? [];
  const locationsChanged =
    JSON.stringify(
      locationsBefore.map((l) => ({
        kind: l.location_kind,
        url: l.storage_url,
        place: l.storage_place,
      })),
    ) !==
    JSON.stringify(
      locationsAfter.map((l) => ({
        kind: l.location_kind,
        url: l.storage_url,
        place: l.storage_place,
      })),
    );

  let changeType: string = "updated";
  let summary = `契約「${after?.title}」を更新しました`;
  if (before.status !== after?.status) {
    changeType = "status_changed";
    summary = `ステータスを変更しました（${before.status} → ${after?.status}）`;
  } else if (locationsChanged) {
    changeType = "location_changed";
    summary = `保管場所を更新しました`;
  }
  await logContractChange({
    contractId: id,
    changeType,
    summary,
    changedBy: actor.id,
    before,
    after,
  });
  await logActivity({
    actorUserId: actor.id,
    actorSub: actor.cursor_sub,
    action: "contract.update",
    entityType: "contract",
    entityId: id,
    meta: { changeType },
  });
  return after;
}

export async function softDeleteContract(
  id: string,
  actor: AppUser,
): Promise<boolean> {
  const before = await getContract(id);
  if (!before) return false;
  await sql(
    `update contracts set deleted_at = now(), updated_by = $2, updated_at = now() where id = $1 and deleted_at is null`,
    [id, actor.id],
  );
  await sql(
    `update contract_locations set deleted_at = now(), updated_at = now()
     where contract_id = $1 and deleted_at is null`,
    [id],
  );
  await logContractChange({
    contractId: id,
    changeType: "soft_deleted",
    summary: `契約「${before.title}」を論理削除しました`,
    changedBy: actor.id,
    before,
  });
  await logActivity({
    actorUserId: actor.id,
    actorSub: actor.cursor_sub,
    action: "contract.soft_delete",
    entityType: "contract",
    entityId: id,
  });
  return true;
}

export async function restoreContract(
  id: string,
  actor: AppUser,
): Promise<boolean> {
  const row = await sqlOne<Contract>(
    `select * from contracts where id = $1 and deleted_at is not null`,
    [id],
  );
  if (!row) return false;
  await sql(
    `update contracts set deleted_at = null, updated_by = $2, updated_at = now() where id = $1`,
    [id, actor.id],
  );
  // Restore locations that were soft-deleted at the same time (approx: all currently deleted for contract)
  await sql(
    `update contract_locations set deleted_at = null, updated_at = now()
     where contract_id = $1 and deleted_at is not null`,
    [id],
  );
  await logContractChange({
    contractId: id,
    changeType: "restored",
    summary: `契約「${row.title}」を復元しました`,
    changedBy: actor.id,
    after: row,
  });
  await logActivity({
    actorUserId: actor.id,
    actorSub: actor.cursor_sub,
    action: "contract.restore",
    entityType: "contract",
    entityId: id,
  });
  return true;
}

/** Foundation for bulk-removing sample seed data (admin). */
export async function softDeleteSampleContracts(actor: AppUser): Promise<number> {
  const samples = await sql<Contract>(
    `select * from contracts where is_sample = true and deleted_at is null`,
  );
  for (const s of samples) {
    await softDeleteContract(s.id, actor);
  }
  await logActivity({
    actorUserId: actor.id,
    actorSub: actor.cursor_sub,
    action: "contract.bulk_soft_delete_samples",
    entityType: "contract",
    meta: { count: samples.length },
  });
  return samples.length;
}
