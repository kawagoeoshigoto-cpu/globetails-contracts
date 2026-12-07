import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { actionLabelJa, listActivityLogs } from "@/lib/activity";
import { formatDateJa } from "@/lib/dates";
import { getServerSession } from "@/lib/session-server";

function formatDateTimeJa(value: string | Date | null | undefined): string {
  if (value == null) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) {
    return formatDateJa(value as string);
  }
  const date = formatDateJa(d.toISOString());
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  // Prefer Tokyo wall clock for timestamps
  try {
    return new Intl.DateTimeFormat("ja-JP", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
      .format(d)
      .replace(/\//g, "/")
      .replace(/\s/g, " ");
  } catch {
    return `${date} ${hh}:${mm}Z`;
  }
}

export default async function ActivityPage() {
  const session = await getServerSession();
  if (!session) {
    return (
      <AppShell user={null}>
        <p className="text-sm">サインインが必要です。</p>
      </AppShell>
    );
  }

  const { rows, total } = await listActivityLogs({ limit: 100 });

  return (
    <AppShell user={session.user} simulated={session.viewer.simulated}>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-semibold">操作履歴</h1>
          <p className="text-sm text-[var(--gt-muted)]">
            直近 {rows.length} / {total} 件（登録・変更・削除・ロール変更など）
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--gt-border)] bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--gt-border)] bg-[var(--gt-green-soft)]/50 text-xs text-[var(--gt-muted)]">
              <tr>
                <th className="px-3 py-2 font-medium">日時</th>
                <th className="px-3 py-2 font-medium">操作者</th>
                <th className="px-3 py-2 font-medium">操作</th>
                <th className="px-3 py-2 font-medium">対象</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-center text-[var(--gt-muted)]">
                    まだ操作履歴がありません
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-[var(--gt-border)] last:border-0"
                  >
                    <td className="whitespace-nowrap px-3 py-2 text-xs">
                      {formatDateTimeJa(row.created_at)}
                    </td>
                    <td className="px-3 py-2">
                      {row.actor_display_name || row.actor_sub || "—"}
                    </td>
                    <td className="px-3 py-2">{actionLabelJa(row.action)}</td>
                    <td className="px-3 py-2 text-xs">
                      {row.entity_type === "contract" && row.entity_id ? (
                        <Link
                          href={`/contracts/${row.entity_id}`}
                          className="text-[var(--gt-green)] hover:underline"
                        >
                          契約 {row.entity_id.slice(0, 8)}…
                        </Link>
                      ) : row.entity_type === "user" && row.entity_id ? (
                        <span>利用者 {row.entity_id.slice(0, 8)}…</span>
                      ) : (
                        <span className="text-[var(--gt-muted)]">
                          {row.entity_type || "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
