"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AUTO_RENEW_OPTIONS,
  CONTRACT_FORMS,
  CONTRACT_STATUSES,
} from "@/lib/constants";

type UserOpt = { id: string; display_name: string };

const ALERT_OPTIONS = [
  { value: "", label: "（指定なし）" },
  { value: "overdue", label: "期限超過" },
  { value: "within_7", label: "7日以内（超過含む）" },
  { value: "within_30", label: "30日以内（超過含む）" },
  { value: "within_60", label: "60日以内（超過含む）" },
  { value: "within_90", label: "90日以内（超過含む）" },
  { value: "notice_soon", label: "解約通知期限迫り" },
  { value: "unknown_deadline", label: "期限不明" },
  { value: "confirm_auto_renew", label: "自動更新の確認" },
  { value: "action_needed", label: "対応が必要" },
] as const;

const SORT_OPTIONS = [
  { value: "updated_desc", label: "更新日（新しい順）" },
  { value: "updated_asc", label: "更新日（古い順）" },
  { value: "end_on_asc", label: "終了日（近い順）" },
  { value: "end_on_desc", label: "終了日（遠い順）" },
  { value: "title_asc", label: "契約名" },
  { value: "counterparty_asc", label: "契約先" },
  { value: "management_asc", label: "管理番号" },
] as const;

export function ContractSearch({ users }: { users: UserOpt[] }) {
  const router = useRouter();
  const sp = useSearchParams();

  const [title, setTitle] = useState(sp.get("title") ?? "");
  const [counterparty, setCounterparty] = useState(sp.get("counterparty_name") ?? "");
  const [contractType, setContractType] = useState(sp.get("contract_type") ?? "");
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [status, setStatus] = useState(sp.get("status") ?? "");
  const [statusGroup, setStatusGroup] = useState(sp.get("status_group") ?? "");
  const [form, setForm] = useState(sp.get("form") ?? "");
  const [autoRenew, setAutoRenew] = useState(sp.get("auto_renew") ?? "");
  const [alert, setAlert] = useState(sp.get("alert") ?? "");
  const [owner, setOwner] = useState(sp.get("owner_user_id") ?? "");
  const [endFrom, setEndFrom] = useState(sp.get("end_on_from") ?? "");
  const [endTo, setEndTo] = useState(sp.get("end_on_to") ?? "");
  const [sort, setSort] = useState(sp.get("sort") ?? "updated_desc");
  const [deleted, setDeleted] = useState(sp.get("deleted") === "1");

  const exportHref = useMemo(() => {
    const params = buildParams({
      title,
      counterparty,
      contractType,
      q,
      status,
      statusGroup,
      form,
      autoRenew,
      alert,
      owner,
      endFrom,
      endTo,
      sort,
      deleted,
    });
    const qs = params.toString();
    return qs ? `/api/contracts/export?${qs}` : "/api/contracts/export";
  }, [
    title,
    counterparty,
    contractType,
    q,
    status,
    statusGroup,
    form,
    autoRenew,
    alert,
    owner,
    endFrom,
    endTo,
    sort,
    deleted,
  ]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const params = buildParams({
      title,
      counterparty,
      contractType,
      q,
      status,
      statusGroup,
      form,
      autoRenew,
      alert,
      owner,
      endFrom,
      endTo,
      sort,
      deleted,
    });
    const qs = params.toString();
    router.push(qs ? `/contracts?${qs}` : "/contracts");
  }

  function clear() {
    router.push("/contracts");
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-lg border border-[var(--gt-border)] bg-white p-3"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="契約書名">
          <input className="gt-input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="契約先">
          <input
            className="gt-input"
            value={counterparty}
            onChange={(e) => setCounterparty(e.target.value)}
          />
        </Field>
        <Field label="契約種類">
          <input
            className="gt-input"
            value={contractType}
            onChange={(e) => setContractType(e.target.value)}
            placeholder="例: NDA"
          />
        </Field>
        <Field label="キーワード（管理番号など）">
          <input className="gt-input" value={q} onChange={(e) => setQ(e.target.value)} />
        </Field>
        <Field label="締結状況">
          <select className="gt-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">すべて</option>
            {CONTRACT_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="状況グループ">
          <select
            className="gt-input"
            value={statusGroup}
            onChange={(e) => setStatusGroup(e.target.value)}
          >
            <option value="">（指定なし）</option>
            <option value="in_progress">締結手続き中</option>
          </select>
        </Field>
        <Field label="紙 / 電子">
          <select className="gt-input" value={form} onChange={(e) => setForm(e.target.value)}>
            <option value="">すべて</option>
            {CONTRACT_FORMS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="自動更新">
          <select
            className="gt-input"
            value={autoRenew}
            onChange={(e) => setAutoRenew(e.target.value)}
          >
            <option value="">すべて</option>
            {AUTO_RENEW_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="期限アラート">
          <select className="gt-input" value={alert} onChange={(e) => setAlert(e.target.value)}>
            {ALERT_OPTIONS.map((o) => (
              <option key={o.value || "none"} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="担当者">
          <select className="gt-input" value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">すべて</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.display_name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="終了日（開始）">
          <input
            className="gt-input"
            value={endFrom}
            onChange={(e) => setEndFrom(e.target.value)}
            placeholder="YYYY/MM/DD"
          />
        </Field>
        <Field label="終了日（終了）">
          <input
            className="gt-input"
            value={endTo}
            onChange={(e) => setEndTo(e.target.value)}
            placeholder="YYYY/MM/DD"
          />
        </Field>
        <Field label="並べ替え">
          <select className="gt-input" value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-[var(--gt-muted)]">
          <input
            type="checkbox"
            checked={deleted}
            onChange={(e) => setDeleted(e.target.checked)}
          />
          削除済みのみ（管理者）
        </label>
        <button type="submit" className="gt-btn-primary">
          検索
        </button>
        <button type="button" className="gt-btn-secondary" onClick={clear}>
          クリア
        </button>
        <a href={exportHref} className="gt-btn-secondary">
          CSVエクスポート
        </a>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-[var(--gt-muted)]">{label}</span>
      {children}
    </label>
  );
}

function buildParams(v: {
  title: string;
  counterparty: string;
  contractType: string;
  q: string;
  status: string;
  statusGroup: string;
  form: string;
  autoRenew: string;
  alert: string;
  owner: string;
  endFrom: string;
  endTo: string;
  sort: string;
  deleted: boolean;
}) {
  const params = new URLSearchParams();
  if (v.title.trim()) params.set("title", v.title.trim());
  if (v.counterparty.trim()) params.set("counterparty_name", v.counterparty.trim());
  if (v.contractType.trim()) params.set("contract_type", v.contractType.trim());
  if (v.q.trim()) params.set("q", v.q.trim());
  if (v.status) params.set("status", v.status);
  if (v.statusGroup) params.set("status_group", v.statusGroup);
  if (v.form) params.set("form", v.form);
  if (v.autoRenew) params.set("auto_renew", v.autoRenew);
  if (v.alert) params.set("alert", v.alert);
  if (v.owner) params.set("owner_user_id", v.owner);
  if (v.endFrom.trim()) params.set("end_on_from", v.endFrom.trim());
  if (v.endTo.trim()) params.set("end_on_to", v.endTo.trim());
  if (v.sort && v.sort !== "updated_desc") params.set("sort", v.sort);
  if (v.deleted) params.set("deleted", "1");
  return params;
}
