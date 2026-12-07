import { sql } from "./db";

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
