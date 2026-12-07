import { sql } from "./db";

export type ActivityLogRow = {
  id: string;
  actor_user_id: string | null;
  actor_sub: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  ip: string | null;
  meta_json: unknown;
  created_at: string;
  actor_display_name: string | null;
};

export type ContractChangeLogRow = {
  id: string;
  contract_id: string;
  change_type: string;
  summary: string;
  before_json: unknown;
  after_json: unknown;
  changed_by: string | null;
  changed_at: string;
  changed_by_name: string | null;
};

export async function logActivity(input: {
  actorUserId?: string | null;
  actorSub?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  meta?: Record<string, unknown> | null;
}): Promise<void> {
  await sql(
    `insert into activity_logs (actor_user_id, actor_sub, action, entity_type, entity_id, meta_json)
     values ($1, $2, $3, $4, $5, $6)`,
    [
      input.actorUserId ?? null,
      input.actorSub ?? null,
      input.action,
      input.entityType ?? null,
      input.entityId ?? null,
      input.meta ? JSON.stringify(input.meta) : null,
    ],
  );
}

export async function logContractChange(input: {
  contractId: string;
  changeType: string;
  summary: string;
  changedBy: string | null;
  before?: unknown;
  after?: unknown;
}): Promise<void> {
  await sql(
    `insert into contract_change_logs (contract_id, change_type, summary, before_json, after_json, changed_by)
     values ($1, $2, $3, $4, $5, $6)`,
    [
      input.contractId,
      input.changeType,
      input.summary,
      input.before ? JSON.stringify(input.before) : null,
      input.after ? JSON.stringify(input.after) : null,
      input.changedBy,
    ],
  );
}

export async function listActivityLogs(opts: {
  limit?: number;
  offset?: number;
  entityType?: string;
  entityId?: string;
} = {}): Promise<{ rows: ActivityLogRow[]; total: number }> {
  const where: string[] = [];
  const params: unknown[] = [];
  let i = 1;
  if (opts.entityType) {
    where.push(`a.entity_type = $${i++}`);
    params.push(opts.entityType);
  }
  if (opts.entityId) {
    where.push(`a.entity_id = $${i++}`);
    params.push(opts.entityId);
  }
  const whereSql = where.length ? `where ${where.join(" and ")}` : "";
  const countRows = await sql<{ c: string }>(
    `select count(*)::text as c from activity_logs a ${whereSql}`,
    params,
  );
  const limit = Math.min(opts.limit ?? 50, 200);
  const offset = opts.offset ?? 0;
  const rows = await sql<ActivityLogRow>(
    `select a.*, u.display_name as actor_display_name
     from activity_logs a
     left join users u on u.id = a.actor_user_id
     ${whereSql}
     order by a.created_at desc
     limit $${i++} offset $${i++}`,
    [...params, limit, offset],
  );
  return { rows, total: Number(countRows[0]?.c ?? 0) };
}

export async function listContractChangeLogs(
  contractId: string,
  limit = 50,
): Promise<ContractChangeLogRow[]> {
  return sql<ContractChangeLogRow>(
    `select l.*, u.display_name as changed_by_name
     from contract_change_logs l
     left join users u on u.id = l.changed_by
     where l.contract_id = $1
     order by l.changed_at desc
     limit $2`,
    [contractId, limit],
  );
}

export function actionLabelJa(action: string): string {
  const map: Record<string, string> = {
    "contract.create": "契約登録",
    "contract.update": "契約更新",
    "contract.soft_delete": "契約論理削除",
    "contract.restore": "契約復元",
    "contract.bulk_soft_delete_samples": "サンプル一括削除",
    "user.create": "利用者登録",
    "user.update": "利用者更新",
    "user.deactivate": "利用者無効化",
    "user.activate": "利用者有効化",
    "user.soft_delete": "利用者論理削除",
    "user.restore": "利用者復元",
    "user.role_update": "ロール変更",
  };
  return map[action] ?? action;
}

export function changeTypeLabelJa(changeType: string): string {
  const map: Record<string, string> = {
    created: "登録",
    updated: "更新",
    status_changed: "ステータス変更",
    renewed: "更新（自動更新）",
    terminated: "終了",
    location_changed: "保管場所変更",
    restored: "復元",
    soft_deleted: "論理削除",
  };
  return map[changeType] ?? changeType;
}
