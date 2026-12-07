import { statusColor, statusLabel } from "@/lib/constants";

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${statusColor(status)}`}
    >
      {statusLabel(status)}
    </span>
  );
}
