import { alertBadgeClass, type DeadlineInfo } from "@/lib/deadlines";

export function AlertBadge({ info }: { info: DeadlineInfo }) {
  if (info.band === "none" && info.kind !== "confirm" && info.label !== "期限不明") {
    return null;
  }
  if (info.band === "ok" || info.label === "終了" || info.label.includes("余裕あり") || info.label === "期限内") {
    return null;
  }
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${alertBadgeClass(info)}`}
    >
      {info.label}
    </span>
  );
}
