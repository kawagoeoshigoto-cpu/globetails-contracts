import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertBadge } from "@/components/AlertBadge";
import { AppShell } from "@/components/AppShell";
import { RestoreButton, SoftDeleteButton } from "@/components/ContractActions";
import { StatusBadge } from "@/components/StatusBadge";
import {
  changeTypeLabelJa,
  listContractChangeLogs,
} from "@/lib/activity";
import { autoRenewLabel, formLabel } from "@/lib/constants";
import { getContract } from "@/lib/contracts";
import { evaluateDeadline } from "@/lib/deadlines";
import { formatDateJa } from "@/lib/dates";
import { getServerSession } from "@/lib/session-server";
import { httpsHostname } from "@/lib/url";

function formatDateTimeJa(value: string | Date | null | undefined): string {
  if (value == null) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return formatDateJa(value as string);
  try {
    return new Intl.DateTimeFormat("ja-JP", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
  } catch {
    return formatDateJa(d);
  }
}

export default async function ContractDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession();
  if (!session) {
    return (
      <AppShell user={null}>
        <p className="text-sm">サインインが必要です。</p>
      </AppShell>
    );
  }

  const { id } = await params;
  const contract = await getContract(id, { includeDeleted: true });
  if (!contract) notFound();
  if (contract.deleted_at && session.user.role !== "admin") notFound();
  const deadline = evaluateDeadline(contract);
  const changes = await listContractChangeLogs(contract.id, 30);
  const isAdmin = session.user.role === "admin";

  return (
    <AppShell user={session.user} simulated={session.viewer.simulated}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-[var(--gt-muted)]">{contract.management_number}</p>
            <h1 className="mt-1 text-2xl font-semibold">{contract.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={contract.status} />
              <AlertBadge info={deadline} />
              {contract.deleted_at && (
                <span className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-xs text-red-700">
                  削除済み
                </span>
              )}
              {contract.is_sample && (
                <span className="rounded border border-[var(--gt-border)] px-2 py-0.5 text-xs text-[var(--gt-muted)]">
                  サンプル
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {!contract.deleted_at && (
              <>
                <Link href={`/contracts/${contract.id}/edit`} className="gt-btn-secondary">
                  編集
                </Link>
                {isAdmin && <SoftDeleteButton id={contract.id} />}
              </>
            )}
            {contract.deleted_at && isAdmin && <RestoreButton id={contract.id} />}
            <Link href="/contracts" className="gt-btn-secondary">
              一覧へ
            </Link>
          </div>
        </div>

        <section className="gt-card grid gap-4 sm:grid-cols-2">
          <Info label="相手方" value={contract.counterparty_name} />
          <Info label="契約種別" value={contract.contract_type || "—"} />
          <Info label="契約形態" value={formLabel(contract.form)} />
          <Info label="自動更新" value={autoRenewLabel(contract.auto_renew)} />
          <Info label="締結日" value={formatDateJa(contract.signed_on)} />
          <Info label="開始日" value={formatDateJa(contract.start_on)} />
          <Info label="終了日" value={formatDateJa(contract.end_on)} />
          <Info label="解約通知期限日" value={formatDateJa(contract.notice_deadline_on)} />
          <Info
            label="更新期間（月）"
            value={contract.renewal_period_months?.toString() ?? "—"}
          />
          <Info
            label="解約通知（日前）"
            value={contract.notice_period_days?.toString() ?? "—"}
          />
          <Info label="社内担当" value={contract.owner_display_name || "—"} />
          <Info label="更新日時" value={formatDateJa(contract.updated_at)} />
          {contract.notes && (
            <div className="sm:col-span-2">
              <div className="text-xs text-[var(--gt-muted)]">備考</div>
              <p className="mt-1 whitespace-pre-wrap text-sm">{contract.notes}</p>
            </div>
          )}
        </section>

        <section className="gt-card space-y-3">
          <h2 className="text-sm font-semibold text-[var(--gt-green-dark)]">保管場所</h2>
          <p className="text-xs text-[var(--gt-muted)]">
            ファイル本体のアップロード・プレビューはありません。場所情報のみ管理します。
          </p>
          {contract.locations.length === 0 ? (
            <p className="text-sm text-[var(--gt-muted)]">保管場所は登録されていません。</p>
          ) : (
            <ul className="space-y-3">
              {contract.locations.map((loc) => {
                const host = httpsHostname(loc.storage_url);
                return (
                  <li
                    key={loc.id}
                    className="rounded-lg border border-[var(--gt-border)] bg-[var(--gt-bg)]/60 p-3"
                  >
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium">
                      <span>{loc.location_kind === "electronic" ? "電子" : "紙"}</span>
                      {loc.is_primary && (
                        <span className="rounded bg-[var(--gt-green-soft)] px-1.5 py-0.5 text-[10px] text-[var(--gt-green-dark)]">
                          主保管
                        </span>
                      )}
                    </div>
                    {loc.location_kind === "electronic" ? (
                      <dl className="grid gap-2 text-sm sm:grid-cols-2">
                        <Info label="保存先種類" value={loc.storage_type || "—"} />
                        <div>
                          <div className="text-xs text-[var(--gt-muted)]">保存先URL</div>
                          {loc.storage_url ? (
                            <div className="mt-1 space-y-1">
                              <div className="break-all text-sm">{loc.storage_url}</div>
                              {host && (
                                <div className="text-[11px] text-[var(--gt-muted)]">
                                  ホスト: {host}
                                </div>
                              )}
                              <a
                                href={loc.storage_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="gt-btn-secondary inline-flex py-1 text-xs"
                              >
                                保存先を開く
                              </a>
                            </div>
                          ) : (
                            <div className="mt-1">—</div>
                          )}
                        </div>
                        <Info label="フォルダ名" value={loc.folder_name || "—"} />
                        <Info label="ファイル名" value={loc.file_name || "—"} />
                        <Info
                          label="電子契約サービス名"
                          value={loc.e_contract_service_name || "—"}
                        />
                        <Info
                          label="サービス管理番号"
                          value={loc.service_management_number || "—"}
                        />
                        <Info label="備考" value={loc.notes || "—"} />
                      </dl>
                    ) : (
                      <dl className="grid gap-2 text-sm sm:grid-cols-2">
                        <Info label="保管場所" value={loc.storage_place || "—"} />
                        <Info label="キャビネット番号" value={loc.cabinet_number || "—"} />
                        <Info label="棚番号" value={loc.shelf_number || "—"} />
                        <Info label="ファイル番号" value={loc.file_number || "—"} />
                        <Info
                          label="原本・写し"
                          value={
                            loc.original_or_copy === "original"
                              ? "原本"
                              : loc.original_or_copy === "copy"
                                ? "写し"
                                : "—"
                          }
                        />
                        <Info label="備考" value={loc.notes || "—"} />
                      </dl>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="gt-card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--gt-green-dark)]">契約の変更履歴</h2>
            <Link href="/activity" className="text-xs text-[var(--gt-green)] hover:underline">
              全体の操作履歴
            </Link>
          </div>
          {changes.length === 0 ? (
            <p className="text-sm text-[var(--gt-muted)]">変更履歴はまだありません。</p>
          ) : (
            <ul className="divide-y divide-[var(--gt-border)]">
              {changes.map((ch) => (
                <li key={ch.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
                  <div>
                    <div className="text-sm font-medium">
                      {changeTypeLabelJa(ch.change_type)} · {ch.summary}
                    </div>
                    <div className="text-xs text-[var(--gt-muted)]">
                      {ch.changed_by_name || "—"} · {formatDateTimeJa(ch.changed_at)}
                    </div>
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

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-[var(--gt-muted)]">{label}</div>
      <div className="mt-0.5 text-sm">{value}</div>
    </div>
  );
}
