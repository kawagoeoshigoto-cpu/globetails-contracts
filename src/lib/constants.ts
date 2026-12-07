export const APP_NAME = "GLOBETAILS CONTRACT MANAGER";
export const APP_NAME_JA = "グローブテイルズ契約管理";
export const TIMEZONE = "Asia/Tokyo";

export const CONTRACT_STATUSES = [
  { value: "drafting", label: "作成中", color: "bg-slate-100 text-slate-700 border-slate-300" },
  { value: "internal_review", label: "社内確認中", color: "bg-amber-50 text-amber-800 border-amber-300" },
  { value: "counterparty_review", label: "先方確認中", color: "bg-sky-50 text-sky-800 border-sky-300" },
  { value: "awaiting_seal", label: "署名・押印待ち", color: "bg-violet-50 text-violet-800 border-violet-300" },
  { value: "signed", label: "締結済み", color: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  { value: "ended", label: "終了", color: "bg-zinc-100 text-zinc-600 border-zinc-300" },
] as const;

export type ContractStatus = (typeof CONTRACT_STATUSES)[number]["value"];

export const AUTO_RENEW_OPTIONS = [
  { value: "yes", label: "あり" },
  { value: "no", label: "なし" },
  { value: "unknown", label: "不明" },
] as const;

export type AutoRenew = (typeof AUTO_RENEW_OPTIONS)[number]["value"];

export const CONTRACT_FORMS = [
  { value: "paper", label: "紙" },
  { value: "electronic", label: "電子" },
  { value: "hybrid", label: "紙＋電子" },
] as const;

export type ContractForm = (typeof CONTRACT_FORMS)[number]["value"];

export const LOCATION_KINDS = [
  { value: "electronic", label: "電子" },
  { value: "paper", label: "紙" },
] as const;

export type LocationKind = (typeof LOCATION_KINDS)[number]["value"];

export const ORIGINAL_OR_COPY = [
  { value: "original", label: "原本" },
  { value: "copy", label: "写し" },
] as const;

export const USER_ROLES = [
  { value: "admin", label: "管理者" },
  { value: "manager", label: "一般管理担当者" },
] as const;

export type UserRole = (typeof USER_ROLES)[number]["value"];

export function statusLabel(value: string): string {
  return CONTRACT_STATUSES.find((s) => s.value === value)?.label ?? value;
}

export function statusColor(value: string): string {
  return (
    CONTRACT_STATUSES.find((s) => s.value === value)?.color ??
    "bg-slate-100 text-slate-700 border-slate-300"
  );
}

export function autoRenewLabel(value: string): string {
  return AUTO_RENEW_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function formLabel(value: string): string {
  return CONTRACT_FORMS.find((f) => f.value === value)?.label ?? value;
}

export function roleLabel(value: string): string {
  return USER_ROLES.find((r) => r.value === value)?.label ?? value;
}
