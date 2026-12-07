import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { AlertBadge } from "@/components/AlertBadge";
import { PurgeSamplesButton } from "@/components/ContractActions";
import { StatusBadge } from "@/components/StatusBadge";
import { APP_NAME, autoRenewLabel } from "@/lib/constants";
import { buildDashboard, loadActiveContracts } from "@/lib/dashboard";
import { formatDateJa, todayTokyo } from "@/lib/dates";
import { getServerSession } from "@/lib/session-server";
import { sqlOne } from "@/lib/db";

export default async function HomePage() {
  const session = await getServerSession();
  if (!session) {
    return (
      <AppShell user={null}>
        <div className="gt-card max-w-lg">
          <h1 className="text-lg font-semibold">{APP_NAME}</h1>
          <p className="mt-2 text-sm text-[var(--gt-muted)]">
            サインインが必要です。公開後は Cursor の認証ゲート経由でアクセスしてください。
          </p>
        </div>
      </AppShell>
    );
  }

  const today = todayTokyo();
  const contracts = await loadActiveContracts();
  const { stats, actionNeeded } = buildDashboard(contracts, today);
  const sampleCount = await sqlOne<{ c: string }>(
    `select count(*)::text as c from contracts where is_sample = true and deleted_at is null`,
  );

  const cards: Array<{
    label: string;
    value: number;
    href: string;
    hint?: string;
    tone?: "default" | "warn" | "danger" | "muted";
  }> = [
    { label: "登録総数", value: stats.total, href: "/contracts" },
    { label: "締結済み", value: stats.signed, href: "/contracts?status=signed" },
    {
      label: "締結手続き中",
      value: stats.inProgress,
      href: "/contracts?status_group=in_progress",
    },
    {
      label: "30日以内期限",
      value: stats.within30,
      href: "/contracts?alert=within_30",
      tone: "warn",
    },
    {
      label: "60日以内期限",
      value: stats.within60,
      href: "/contracts?alert=within_60",
    },
    {
      label: "90日以内期限",
      value: stats.within90,
      href: "/contracts?alert=within_90",
    },
    {
      label: "解約通知期限迫り",
      value: stats.noticeSoon,
      href: "/contracts?alert=notice_soon",
      tone: "warn",
      hint: "自動更新あり",
    },
    {
      label: "期限超過",
      value: stats.overdue,
      href: "/contracts?alert=overdue",
      tone: "danger",
    },
    {
      label: "期限不明",
      value: stats.unknownDeadline,
      href: "/contracts?alert=unknown_deadline",
      tone: "muted",
    },
  ];

  return (
    <AppShell user={session.user} simulated={session.viewer.simulated}>
      <div className="space-y-6">
        <section className="gt-card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--gt-green)]">
                GLOBETAILS
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">{APP_NAME}</h1>
              <p className="mt-2 max-w-xl text-sm text-[var(--gt-muted)]">
                基準日 {formatDateJa(today)}（Asia/Tokyo）。期限は自動補完せず、未登録は「期限不明」として扱います。
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/contracts" className="gt-btn-secondary">
                契約一覧
              </Link>
              <Link href="/contracts/new" className="gt-btn-primary">
                新規登録
              </Link>
            </div>
          </div>
          {session.viewer.simulated && (
            <p className="mt-4 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              ローカル開発: Cursor identity のシミュレート視聴者（{session.viewer.email}）で動作しています。
            </p>
          )}
        </section>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <Link
              key={card.label}
              href={card.href}
              className={`gt-card transition hover:border-[var(--gt-green)] hover:shadow-md ${
                card.tone === "danger"
                  ? "border-red-200"
                  : card.tone === "warn"
                    ? "border-amber-200"
                    : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs text-[var(--gt-muted)]">{card.label}</div>
                {card.hint && (
                  <span className="text-[10px] text-[var(--gt-muted)]">{card.hint}</span>
                )}
              </div>
              <div
                className={`mt-1 text-3xl font-semibold ${
                  card.tone === "danger"
                    ? "text-red-700"
                    : card.tone === "warn"
                      ? "text-amber-800"
                      : "text-[var(--gt-green-dark)]"
                }`}
              >
                {card.value}
              </div>
              <div className="mt-2 text-[11px] text-[var(--gt-green)]">一覧を開く →</div>
            </Link>
          ))}
        </section>

        {session.user.role === "admin" && Number(sampleCount?.c ?? 0) > 0 && (
          <section className="gt-card flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm text-[var(--gt-muted)]">
              サンプル契約 {sampleCount?.c} 件（管理者向け一括削除）
            </div>
            <PurgeSamplesButton />
          </section>
        )}

        <section className="gt-card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">対応が必要な契約</h2>
              <p className="text-xs text-[var(--gt-muted)]">
                優先: 期限超過 → 7日以内 → 30日以内 → 解約通知迫り → 自動更新確認 → 期限不明
              </p>
            </div>
            <Link
              href="/contracts?alert=action_needed"
              className="text-sm text-[var(--gt-green)] hover:underline"
            >
              すべて見る
            </Link>
          </div>
          {actionNeeded.length === 0 ? (
            <p className="text-sm text-[var(--gt-muted)]">現在、対応が必要な契約はありません。</p>
          ) : (
            <ul className="divide-y divide-[var(--gt-border)]">
              {actionNeeded.slice(0, 15).map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/contracts/${c.id}`}
                      className="font-medium hover:text-[var(--gt-green-dark)]"
                    >
                      {c.title}
                    </Link>
                    <div className="text-xs text-[var(--gt-muted)]">
                      {c.management_number} · {c.counterparty_name} · 自動更新{" "}
                      {autoRenewLabel(c.auto_renew)}
                      {c.deadline.watchDate
                        ? ` · 監視日 ${formatDateJa(c.deadline.watchDate)}`
                        : ""}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={c.status} />
                    <AlertBadge info={c.deadline} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}
