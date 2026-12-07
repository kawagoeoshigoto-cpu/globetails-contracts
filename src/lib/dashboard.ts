import { evaluateDeadline, isUnknownDeadline, type DeadlineInfo } from "./deadlines";
import { todayTokyo } from "./dates";
import { sql } from "./db";
import type { Contract } from "./types";

export type DashboardStats = {
  total: number;
  signed: number;
  inProgress: number;
  within30: number;
  within60: number;
  within90: number;
  noticeSoon: number;
  overdue: number;
  unknownDeadline: number;
};

export type ActionItem = Contract & {
  deadline: DeadlineInfo;
  owner_display_name: string | null;
};

const IN_PROGRESS = [
  "drafting",
  "internal_review",
  "counterparty_review",
  "awaiting_seal",
] as const;

export async function loadActiveContracts(): Promise<
  Array<Contract & { owner_display_name: string | null }>
> {
  return sql<Contract & { owner_display_name: string | null }>(
    `select c.*, u.display_name as owner_display_name
     from contracts c
     left join users u on u.id = c.owner_user_id
     where c.deleted_at is null
     order by c.updated_at desc`,
  );
}

export function buildDashboard(
  contracts: Array<Contract & { owner_display_name?: string | null }>,
  today: string = todayTokyo(),
): { stats: DashboardStats; actionNeeded: ActionItem[] } {
  const stats: DashboardStats = {
    total: contracts.length,
    signed: 0,
    inProgress: 0,
    within30: 0,
    within60: 0,
    within90: 0,
    noticeSoon: 0,
    overdue: 0,
    unknownDeadline: 0,
  };

  const actionNeeded: ActionItem[] = [];

  for (const c of contracts) {
    if (c.status === "signed") stats.signed += 1;
    if ((IN_PROGRESS as readonly string[]).includes(c.status)) stats.inProgress += 1;

    const deadline = evaluateDeadline(c, today);
    if (deadline.band === "overdue") stats.overdue += 1;
    if (
      deadline.band === "overdue" ||
      deadline.band === "d7" ||
      deadline.band === "d30"
    ) {
      stats.within30 += 1;
    }
    if (
      deadline.band === "overdue" ||
      deadline.band === "d7" ||
      deadline.band === "d30" ||
      deadline.band === "d60"
    ) {
      stats.within60 += 1;
    }
    if (
      deadline.band === "overdue" ||
      deadline.band === "d7" ||
      deadline.band === "d30" ||
      deadline.band === "d60" ||
      deadline.band === "d90"
    ) {
      stats.within90 += 1;
    }
    if (
      deadline.kind === "notice" &&
      (deadline.band === "overdue" ||
        deadline.band === "d7" ||
        deadline.band === "d30" ||
        deadline.band === "d60" ||
        deadline.band === "d90")
    ) {
      stats.noticeSoon += 1;
    }
    if (isUnknownDeadline(deadline)) stats.unknownDeadline += 1;

    if (deadline.isActionNeeded) {
      actionNeeded.push({
        ...c,
        owner_display_name: c.owner_display_name ?? null,
        deadline,
      });
    }
  }

  actionNeeded.sort((a, b) => {
    if (a.deadline.priority !== b.deadline.priority) {
      return a.deadline.priority - b.deadline.priority;
    }
    const da = a.deadline.daysRemaining ?? 9999;
    const db = b.deadline.daysRemaining ?? 9999;
    return da - db;
  });

  return { stats, actionNeeded };
}

export { IN_PROGRESS };
