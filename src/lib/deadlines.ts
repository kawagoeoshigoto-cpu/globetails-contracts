import type { AutoRenew } from "./constants";
import { todayTokyo } from "./dates";
import type { Contract } from "./types";

/** Alert window labels used in UI / query params. */
export type AlertFilter =
  | "overdue"
  | "within_7"
  | "within_30"
  | "within_60"
  | "within_90"
  | "notice_soon"
  | "unknown_deadline"
  | "confirm_auto_renew"
  | "action_needed";

export type DeadlineKind =
  | "notice" // 自動更新あり → 解約通知期限
  | "end" // 自動更新なし → 終了日
  | "confirm" // 自動更新不明 → 確認対象
  | "unknown"; // 期限未登録

export type AlertBand = "overdue" | "d7" | "d30" | "d60" | "d90" | "ok" | "none";

export type DeadlineInfo = {
  kind: DeadlineKind;
  /** 監視対象日 YYYY-MM-DD。不明時 null */
  watchDate: string | null;
  daysRemaining: number | null;
  band: AlertBand;
  /** 一覧・ダッシュボード用の短いラベル */
  label: string;
  /** 対応必要リストでの優先度（小さいほど先） */
  priority: number;
  isActionNeeded: boolean;
};

/** Normalize DB date (string | Date) to YYYY-MM-DD. */
export function asYmd(value: string | Date | null | undefined): string | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, "0");
    const d = String(value.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return asYmd(d);
}

function daysBetween(fromYmd: string, toYmd: string): number {
  const [y1, m1, d1] = fromYmd.split("-").map(Number);
  const [y2, m2, d2] = toYmd.split("-").map(Number);
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((b - a) / 86_400_000);
}

function bandForDays(days: number): AlertBand {
  if (days < 0) return "overdue";
  if (days <= 7) return "d7";
  if (days <= 30) return "d30";
  if (days <= 60) return "d60";
  if (days <= 90) return "d90";
  return "ok";
}

function labelFor(kind: DeadlineKind, band: AlertBand, days: number | null): string {
  if (kind === "confirm") return "自動更新の確認が必要";
  if (kind === "unknown") return "期限不明";
  if (band === "overdue") {
    return kind === "notice" ? "解約通知期限超過" : "終了日超過";
  }
  if (band === "d7") return days != null ? `残り${days}日（7日以内）` : "7日以内";
  if (band === "d30") return days != null ? `残り${days}日（30日以内）` : "30日以内";
  if (band === "d60") return days != null ? `残り${days}日（60日以内）` : "60日以内";
  if (band === "d90") return days != null ? `残り${days}日（90日以内）` : "90日以内";
  if (kind === "notice") return "解約通知期限（余裕あり）";
  return "期限内";
}

function priorityFor(kind: DeadlineKind, band: AlertBand): number {
  // 超過 → 7日以内 → 30日以内 → 解約通知迫り(60/90) → 自動更新確認 → 期限不明 → その他
  if (band === "overdue") return 10;
  if (band === "d7") return 20;
  if (band === "d30") return 30;
  if (kind === "notice" && (band === "d60" || band === "d90")) return 35;
  if (kind === "confirm") return 40;
  if (kind === "unknown") return 50;
  if (band === "d60") return 60;
  if (band === "d90") return 70;
  return 100;
}

export function isUnknownDeadline(info: DeadlineInfo): boolean {
  return info.kind === "unknown" && info.label === "期限不明";
}

/**
 * Asia/Tokyo 当日基準の期限評価。
 * - 自動更新あり → 解約通知期限を優先（無ければ期限不明。終了日で補完しない）
 * - なし → 終了日
 * - 不明 → 確認対象（終了日があっても推測で期限扱いにしない）
 * 終了ステータスは監視対象外。自動で終了扱いにしない。
 */
export function evaluateDeadline(
  contract: Pick<
    Contract,
    "status" | "auto_renew" | "end_on" | "notice_deadline_on"
  >,
  today: string = todayTokyo(),
): DeadlineInfo {
  if (contract.status === "ended") {
    return {
      kind: "unknown",
      watchDate: null,
      daysRemaining: null,
      band: "none",
      label: "終了",
      priority: 999,
      isActionNeeded: false,
    };
  }

  const auto = contract.auto_renew as AutoRenew;
  const endOn = asYmd(contract.end_on as string | Date | null);
  const noticeOn = asYmd(contract.notice_deadline_on as string | Date | null);

  if (auto === "unknown") {
    return {
      kind: "confirm",
      watchDate: null,
      daysRemaining: null,
      band: "none",
      label: labelFor("confirm", "none", null),
      priority: priorityFor("confirm", "none"),
      isActionNeeded: true,
    };
  }

  if (auto === "yes") {
    const watch = noticeOn;
    if (!watch) {
      return {
        kind: "unknown",
        watchDate: null,
        daysRemaining: null,
        band: "none",
        label: labelFor("unknown", "none", null),
        priority: priorityFor("unknown", "none"),
        isActionNeeded: true,
      };
    }
    const days = daysBetween(today, watch);
    const band = bandForDays(days);
    return {
      kind: "notice",
      watchDate: watch,
      daysRemaining: days,
      band,
      label: labelFor("notice", band, days),
      priority: priorityFor("notice", band),
      isActionNeeded:
        band === "overdue" ||
        band === "d7" ||
        band === "d30" ||
        band === "d60" ||
        band === "d90",
    };
  }

  // auto === "no"
  const watch = endOn;
  if (!watch) {
    return {
      kind: "unknown",
      watchDate: null,
      daysRemaining: null,
      band: "none",
      label: labelFor("unknown", "none", null),
      priority: priorityFor("unknown", "none"),
      isActionNeeded: true,
    };
  }
  const days = daysBetween(today, watch);
  const band = bandForDays(days);
  return {
    kind: "end",
    watchDate: watch,
    daysRemaining: days,
    band,
    label: labelFor("end", band, days),
    priority: priorityFor("end", band),
    isActionNeeded: band === "overdue" || band === "d7" || band === "d30",
  };
}

export function matchesAlertFilter(info: DeadlineInfo, filter: AlertFilter): boolean {
  switch (filter) {
    case "overdue":
      return info.band === "overdue";
    case "within_7":
      return info.band === "overdue" || info.band === "d7";
    case "within_30":
      return info.band === "overdue" || info.band === "d7" || info.band === "d30";
    case "within_60":
      return (
        info.band === "overdue" ||
        info.band === "d7" ||
        info.band === "d30" ||
        info.band === "d60"
      );
    case "within_90":
      return (
        info.band === "overdue" ||
        info.band === "d7" ||
        info.band === "d30" ||
        info.band === "d60" ||
        info.band === "d90"
      );
    case "notice_soon":
      return (
        info.kind === "notice" &&
        (info.band === "overdue" ||
          info.band === "d7" ||
          info.band === "d30" ||
          info.band === "d60" ||
          info.band === "d90")
      );
    case "unknown_deadline":
      return isUnknownDeadline(info);
    case "confirm_auto_renew":
      return info.kind === "confirm";
    case "action_needed":
      return info.isActionNeeded;
    default:
      return true;
  }
}

export function alertBadgeClass(info: DeadlineInfo): string {
  if (info.band === "overdue") return "bg-red-50 text-red-800 border-red-200";
  if (info.band === "d7") return "bg-orange-50 text-orange-900 border-orange-200";
  if (info.band === "d30") return "bg-amber-50 text-amber-900 border-amber-200";
  if (info.kind === "confirm") return "bg-sky-50 text-sky-900 border-sky-200";
  if (isUnknownDeadline(info)) return "bg-zinc-100 text-zinc-700 border-zinc-300";
  if (info.band === "d60" || info.band === "d90") {
    return "bg-lime-50 text-lime-900 border-lime-200";
  }
  return "bg-emerald-50 text-emerald-800 border-emerald-200";
}
