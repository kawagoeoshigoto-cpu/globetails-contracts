import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { ContractSearch } from "@/components/ContractSearch";
import { StatusBadge } from "@/components/StatusBadge";
import { autoRenewLabel, formLabel } from "@/lib/constants";
import { listContracts } from "@/lib/contracts";
import { formatDateJa } from "@/lib/dates";
import { getServerSession } from "@/lib/session-server";

export default async function ContractsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getServerSession();
  if (!session) {
    return (
      <AppShell user={null}>
        <p className="text-sm">サインインが必要です。</p>
      </AppShell>
    );
  }

  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const form = typeof sp.form === "string" ? sp.form : undefined;
  const auto_renew = typeof sp.auto_renew === "string" ? sp.auto_renew : undefined;
  const onlyDeleted = sp.deleted === "1";

  if (onlyDeleted && session.user.role !== "admin") {
    return (
      <AppShell user={session.user} simulated={session.viewer.simulated}>
        <div className="gt-card text-sm text-red-700">削除済み一覧は管理者のみ閲覧できます。</div>
      </AppShell>
    );
  }

  const { rows, total } = await listContracts({
    q,
    status,
    form,
    auto_renew,
    onlyDeleted,
    limit: 50,
  });

  return (
    <AppShell user={session.user} simulated={session.viewer.simulated}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">契約一覧</h1>
            <p className="text-sm text-[var(--gt-muted)]">{total} 件</p>
          </div>
          <Link href="/contracts/new" className="gt-btn-primary">
            新規登録
          </Link>
        </div>

        <Suspense fallback={null}>
          <ContractSearch />
        </Suspense>

        <div className="overflow-x-auto rounded-xl border border-[var(--gt-border)] bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--gt-border)] bg-[var(--gt-green-soft)]/50 text-xs text-[var(--gt-muted)]">
              <tr>
                <th className="px-3 py-2 font-medium">管理番号</th>
                <th className="px-3 py-2 font-medium">契約名</th>
                <th className="px-3 py-2 font-medium">相手方</th>
                <th className="px-3 py-2 font-medium">ステータス</th>
                <th className="px-3 py-2 font-medium">形態</th>
                <th className="px-3 py-2 font-medium">自動更新</th>
                <th className="px-3 py-2 font-medium">終了日</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-[var(--gt-muted)]">
                    該当する契約がありません
                  </td>
                </tr>
              ) : (
                rows.map((c) => (
                  <tr key={c.id} className="border-b border-[var(--gt-border)] last:border-0 hover:bg-[var(--gt-green-soft)]/30">
                    <td className="px-3 py-2 font-mono text-xs">{c.management_number}</td>
                    <td className="px-3 py-2">
                      <Link
                        href={`/contracts/${c.id}${onlyDeleted ? "?includeDeleted=1" : ""}`}
                        className="font-medium text-[var(--gt-ink)] hover:text-[var(--gt-green-dark)]"
                      >
                        {c.title}
                      </Link>
                      {c.is_sample && (
                        <span className="ml-2 text-[10px] text-[var(--gt-muted)]">SAMPLE</span>
                      )}
                    </td>
                    <td className="px-3 py-2">{c.counterparty_name}</td>
                    <td className="px-3 py-2">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-3 py-2">{formLabel(c.form)}</td>
                    <td className="px-3 py-2">{autoRenewLabel(c.auto_renew)}</td>
                    <td className="px-3 py-2">{formatDateJa(c.end_on)}</td>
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
