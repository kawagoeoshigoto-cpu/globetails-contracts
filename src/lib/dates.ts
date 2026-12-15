import { TIMEZONE } from "./constants";
import { parseWarekiDateString } from "./wareki";

/** Format a Date or ISO/date string as YYYY/MM/DD in Asia/Tokyo calendar sense for dates. */
export function formatDateJa(value: string | Date | null | undefined): string {
  if (value == null || value === "") return "—";
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "—";
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, "0");
    const day = String(value.getUTCDate()).padStart(2, "0");
    return `${y}/${m}/${day}`;
  }
  const d = typeof value === "string" ? parseStoredDate(value) : value;
  if (!d || Number.isNaN(d.getTime())) return "—";
  // Business dates are stored as date (no TZ). Prefer YYYY-MM-DD slice when string.
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const [y, m, day] = value.slice(0, 10).split("-");
    return `${y}/${m}/${day}`;
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${y}/${m}/${day}`;
}

/**
 * Parse UI date input into YYYY-MM-DD for Postgres date.
 * Accepts YYYY/MM/DD, YYYY-MM-DD, and practical 和暦 strings
 * (e.g. 令和6年4月1日, R6.4.1).
 */
export function parseDateInput(input: string | null | undefined): string | null {
  if (input == null) return null;
  const trimmed = input.trim();
  if (trimmed === "") return null;

  const normalized = trimmed.replace(/\//g, "-");
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(normalized);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
      throw new Error(`不正な日付です: ${input}`);
    }
    return `${String(y).padStart(4, "0")}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  try {
    const wareki = parseWarekiDateString(trimmed);
    if (wareki) return wareki;
  } catch (e) {
    if (e instanceof Error) throw e;
    throw new Error(`不正な日付です: ${input}`);
  }

  throw new Error(
    `日付は YYYY/MM/DD または和暦（例: 令和6年4月1日 / R6.4.1）で入力してください: ${input}`,
  );
}

function parseStoredDate(value: string): Date | null {
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    const [y, m, d] = value.slice(0, 10).split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Today as YYYY-MM-DD in Asia/Tokyo. */
export function todayTokyo(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;
  return `${y}-${m}-${d}`;
}

export function computeNoticeDeadline(
  endOn: string | null,
  noticePeriodDays: number | null,
): string | null {
  if (!endOn || noticePeriodDays == null) return null;
  const [y, m, d] = endOn.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - noticePeriodDays);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/** Convert YYYY-MM-DD to input value YYYY/MM/DD for forms. */
export function toDateInputValue(value: string | null | undefined): string {
  if (!value) return "";
  return formatDateJa(value) === "—" ? "" : formatDateJa(value);
}
