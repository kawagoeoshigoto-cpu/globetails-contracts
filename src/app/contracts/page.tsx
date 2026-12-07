import Link from "next/link";
import { Suspense } from "react";
import { AlertBadge } from "@/components/AlertBadge";
import { AppShell } from "@/components/AppShell";
import { ContractSearch } from "@/components/ContractSearch";
import { StatusBadge } from "@/components/StatusBadge";
import { autoRenewLabel, formLabel } from "@/lib/constants";
import { listContracts, type ContractListFilters } from "@/lib/contracts";
import { evaluateDeadline } from "@/lib/deadlines";
import { formatDateJa, parseDateInput } from "@/lib/dates";
import { getServerSession } from "@/lib/session-server";
import { listActiveUsers } from "@/lib/users";

function pick(sp: Record<string, string | string[] | undefined>, key: string) {
  const v = sp[key];
  return typeof v === "string" ? v : undefined;
}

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
  const onlyDeleted = sp.deleted === "1";

  if (onlyDeleted && session.user.role !== "admin") {
    return (
      <AppShell user={session.user} simulated={session.viewer.simulated}>
        <div className="gt-card text-sm text-red-700">削除済み一覧は管理者のみ閲覧できます。</div>
      </AppShell>
    );
  }

  let end_on_from: string | undefined;
  let end_on_to: string | undefined;
  let dateError: string | null = null;
  try {
    end_on_from = parseDateInput(pick(sp, "end_on_from")) ?? undefined;
    end_on_to = parseDateInput(pick(sp, "end_on_to")) ?? undefined;
  } catch (e) {
    dateError = e instanceof Error ? e.message : "日付が不正です";
  }

  const filters: ContractListFilters = {
    q: pick(sp, "q"),
    title: pick(sp, "title"),
    counterparty_name: pick(sp, "counterparty_name"),
    contract_type: pick(sp, "contract_type"),
    status: pick(sp, "status"),
    status_group: pick(sp, "status_group") === "in_progress" ? "in_progress" : undefined,
    form: pick(sp, "form"),
    auto_renew: pick(sp, "auto_renew"),
    owner_user_id: pick(sp, "owner_user_id"),
    alert: pick(sp, "alert"),
    end_on_from,
    end_on_to,
    sort: (pick(sp, "sort") as ContractListFilters["sort"]) ?? "updated_desc",
    onlyDeleted,
    limit: 50,
  };

  const { rows, total } = dateError
    ? { rows: [], total: 0 }
    : await listContracts(filters);
  const users = await listActiveUsers();

  const filterLabel = pick(sp, "alert") || pick(sp, "status") || pick(sp, "status_group");

  return (
    <AppShell user={session.user} simulated={session.viewer.simulated}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">契約一覧</h1>
            <p className="text-sm text-[var(--gt-muted)]">
              {total} 件
              {filterLabel ? ` · 絞り込み適用中` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/" className="gt-btn-secondary">
              ダッシュボード
            </Link>
            <Link href="/contracts/new" className="gt-btn-primary">
              新規登録
            </Link>
          </div>
        </div>

        {dateError && (
          <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {dateError}
          </div>
        )}

        <Suspense fallback={null}>
          <ContractSearch
            users={users.map((u) => ({ id: u.id, display_name: u.display_name }))}
          />
        </Suspense>

        <div className="overflow-x-auto rounded-xl border border-[var(--gt-border)] bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--gt-border)] bg-[var(--gt-green-soft)]/50 text-xs text-[var(--gt-muted)]">
              <tr>
                <th className="px-3 py-2 font-medium">管理番号</th>
                <th className="px-3 py-2 font-medium">契約名</th>
                <th className="px-3 py-2 font-medium">契約先</th>
                <th className="px-3 py-2 font-medium">種類</th>
                <th className="px-3 py-2 font-medium">ステータス</th>
                <th className="px-3 py-2 font-medium">形態</th>
                <th className="px-3 py-2 font-medium">自動更新</th>
                <th className="px-3 py-2 font-medium">期限</th>
                <th className="px-3 py-2 font-medium">担当</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-[var(--gt-muted)]">
                    該当する契約がありません
                  </td>
                </tr>
              ) : (
                rows.map((c) => {
                  const deadline = evaluateDeadline(c);
                  return (
                    <tr
                      key={c.id}
                      className="border-b border-[var(--gt-border)] last:border-0 hover:bg-[var(--gt-green-soft)]/30"
                    >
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
                      <td className="px-3 py-2">{c.contract_type || "—"}</td>
                      <td className="px-3 py-2">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-3 py-2">{formLabel(c.form)}</td>
                      <td className="px-3 py-2">{autoRenewLabel(c.auto_renew)}</td>
                      <td className="px-3 py-2">
                        <div className="space-y-1">
                          <div className="text-xs text-[var(--gt-muted)]">
                            終了 {formatDateJa(c.end_on)}
                            {c.notice_deadline_on
                              ? ` / 通知 ${formatDateJa(c.notice_deadline_on)}`
                              : ""}
                          </div>
                          <AlertBadge info={deadline} />
                        </div>
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {c.owner_display_name || "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
