import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { PurgeSamplesButton } from "@/components/ContractActions";
import { StatusBadge } from "@/components/StatusBadge";
import { APP_NAME } from "@/lib/constants";
import { listContracts } from "@/lib/contracts";
import { formatDateJa } from "@/lib/dates";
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

  const { rows, total } = await listContracts({ limit: 5 });
  const sampleCount = await sqlOne<{ c: string }>(
    `select count(*)::text as c from contracts where is_sample = true and deleted_at is null`,
  );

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
                契約メタ情報の登録・検索・保管場所管理。ファイル本体のアップロードは行いません。
              </p>
            </div>
            <Link href="/contracts/new" className="gt-btn-primary">
              新規登録
            </Link>
          </div>
          {session.viewer.simulated && (
            <p className="mt-4 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              ローカル開発: Cursor identity のシミュレート視聴者（{session.viewer.email}）で動作しています。
            </p>
          )}
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="gt-card">
            <div className="text-xs text-[var(--gt-muted)]">登録契約（有効）</div>
            <div className="mt-1 text-3xl font-semibold text-[var(--gt-green-dark)]">{total}</div>
          </div>
          <div className="gt-card sm:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs text-[var(--gt-muted)]">サンプルデータ</div>
              {session.user.role === "admin" && Number(sampleCount?.c ?? 0) > 0 && (
                <PurgeSamplesButton />
              )}
            </div>
            <div className="mt-1 text-sm">
              サンプル契約 {sampleCount?.c ?? 0} 件
              <span className="text-[var(--gt-muted)]">
                （一括削除 API / ボタンはフェーズ1の土台）
              </span>
            </div>
          </div>
        </section>

        <section className="gt-card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">最近更新された契約</h2>
            <Link href="/contracts" className="text-sm text-[var(--gt-green)] hover:underline">
              一覧へ
            </Link>
          </div>
          {rows.length === 0 ? (
            <p className="text-sm text-[var(--gt-muted)]">まだ契約がありません。</p>
          ) : (
            <ul className="divide-y divide-[var(--gt-border)]">
              {rows.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <Link
                      href={`/contracts/${c.id}`}
                      className="font-medium hover:text-[var(--gt-green-dark)]"
                    >
                      {c.title}
                    </Link>
                    <div className="text-xs text-[var(--gt-muted)]">
                      {c.management_number} · {c.counterparty_name} · 更新 {formatDateJa(c.updated_at)}
                    </div>
                  </div>
                  <StatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}
