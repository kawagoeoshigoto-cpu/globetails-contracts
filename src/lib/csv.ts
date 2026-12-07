import {
  autoRenewLabel,
  formLabel,
  statusLabel,
} from "./constants";
import { formatDateJa } from "./dates";
import type { Contract, ContractLocation } from "./types";

export type ContractCsvRow = Contract & {
  owner_display_name?: string | null;
  locations: ContractLocation[];
};

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function locationSummary(locations: ContractLocation[]): string {
  if (!locations.length) return "";
  return locations
    .map((loc) => {
      if (loc.location_kind === "electronic") {
        const parts = [
          "電子",
          loc.storage_type,
          loc.storage_url,
          loc.folder_name,
          loc.file_name,
          loc.e_contract_service_name,
          loc.service_management_number,
          loc.notes,
        ].filter(Boolean);
        return parts.join(" / ");
      }
      const ooc =
        loc.original_or_copy === "original"
          ? "原本"
          : loc.original_or_copy === "copy"
            ? "写し"
            : null;
      const parts = [
        "紙",
        loc.storage_place,
        loc.cabinet_number,
        loc.shelf_number,
        loc.file_number,
        ooc,
        loc.notes,
      ].filter(Boolean);
      return parts.join(" / ");
    })
    .join(" | ");
}

const HEADERS = [
  "管理番号",
  "契約名",
  "契約先",
  "契約種類",
  "契約形態",
  "締結ステータス",
  "締結日",
  "開始日",
  "終了日",
  "解約通知期限日",
  "自動更新",
  "更新期間（月）",
  "解約通知（日前）",
  "担当者",
  "備考",
  "保管場所",
] as const;

export function contractsToCsv(rows: ContractCsvRow[]): string {
  const lines = [HEADERS.join(",")];
  for (const c of rows) {
    const cols = [
      c.management_number,
      c.title,
      c.counterparty_name,
      c.contract_type ?? "",
      formLabel(c.form),
      statusLabel(c.status),
      formatDateJa(c.signed_on) === "—" ? "" : formatDateJa(c.signed_on),
      formatDateJa(c.start_on) === "—" ? "" : formatDateJa(c.start_on),
      formatDateJa(c.end_on) === "—" ? "" : formatDateJa(c.end_on),
      formatDateJa(c.notice_deadline_on) === "—"
        ? ""
        : formatDateJa(c.notice_deadline_on),
      autoRenewLabel(c.auto_renew),
      c.renewal_period_months?.toString() ?? "",
      c.notice_period_days?.toString() ?? "",
      c.owner_display_name ?? "",
      c.notes ?? "",
      locationSummary(c.locations),
    ].map((v) => csvEscape(String(v)));
    lines.push(cols.join(","));
  }
  // UTF-8 BOM for Excel
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
