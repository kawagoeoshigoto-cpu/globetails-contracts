"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  AUTO_RENEW_OPTIONS,
  CONTRACT_FORMS,
  CONTRACT_STATUSES,
} from "@/lib/constants";

export function ContractSearch() {
  const router = useRouter();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [status, setStatus] = useState(sp.get("status") ?? "");
  const [form, setForm] = useState(sp.get("form") ?? "");
  const [autoRenew, setAutoRenew] = useState(sp.get("auto_renew") ?? "");
  const [deleted, setDeleted] = useState(sp.get("deleted") === "1");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status) params.set("status", status);
    if (form) params.set("form", form);
    if (autoRenew) params.set("auto_renew", autoRenew);
    if (deleted) params.set("deleted", "1");
    const qs = params.toString();
    router.push(qs ? `/contracts?${qs}` : "/contracts");
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3 rounded-lg border border-[var(--gt-border)] bg-white p-3">
      <label className="min-w-[180px] flex-1 space-y-1">
        <span className="text-xs text-[var(--gt-muted)]">キーワード</span>
        <input
          className="gt-input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="管理番号・契約名・相手方…"
        />
      </label>
      <label className="space-y-1">
        <span className="text-xs text-[var(--gt-muted)]">ステータス</span>
        <select className="gt-input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">すべて</option>
          {CONTRACT_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1">
        <span className="text-xs text-[var(--gt-muted)]">形態</span>
        <select className="gt-input" value={form} onChange={(e) => setForm(e.target.value)}>
          <option value="">すべて</option>
          {CONTRACT_FORMS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1">
        <span className="text-xs text-[var(--gt-muted)]">自動更新</span>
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
      </label>
      <label className="flex items-center gap-2 pb-2 text-xs text-[var(--gt-muted)]">
        <input type="checkbox" checked={deleted} onChange={(e) => setDeleted(e.target.checked)} />
        削除済みのみ（管理者）
      </label>
      <button type="submit" className="gt-btn-primary">
        検索
      </button>
    </form>
  );
}
