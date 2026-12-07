"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AUTO_RENEW_OPTIONS,
  CONTRACT_FORMS,
  CONTRACT_STATUSES,
  ORIGINAL_OR_COPY,
} from "@/lib/constants";
import type { ContractWithLocations } from "@/lib/contracts";
import { toDateInputValue } from "@/lib/dates";

type LocDraft = {
  key: string;
  id?: string;
  location_kind: "electronic" | "paper";
  storage_type: string;
  storage_url: string;
  folder_name: string;
  file_name: string;
  e_contract_service_name: string;
  service_management_number: string;
  storage_place: string;
  cabinet_number: string;
  shelf_number: string;
  file_number: string;
  original_or_copy: string;
  notes: string;
  is_primary: boolean;
};

type UserOpt = { id: string; display_name: string };

function emptyLoc(kind: "electronic" | "paper" = "electronic"): LocDraft {
  return {
    key: crypto.randomUUID(),
    location_kind: kind,
    storage_type: "",
    storage_url: "",
    folder_name: "",
    file_name: "",
    e_contract_service_name: "",
    service_management_number: "",
    storage_place: "",
    cabinet_number: "",
    shelf_number: "",
    file_number: "",
    original_or_copy: "",
    notes: "",
    is_primary: false,
  };
}

export function ContractForm({
  mode,
  initial,
  users,
}: {
  mode: "create" | "edit";
  initial?: ContractWithLocations | null;
  users: UserOpt[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState(initial?.title ?? "");
  const [counterparty, setCounterparty] = useState(initial?.counterparty_name ?? "");
  const [contractType, setContractType] = useState(initial?.contract_type ?? "");
  const [form, setForm] = useState(initial?.form ?? "electronic");
  const [status, setStatus] = useState(initial?.status ?? "drafting");
  const [signedOn, setSignedOn] = useState(toDateInputValue(initial?.signed_on));
  const [startOn, setStartOn] = useState(toDateInputValue(initial?.start_on));
  const [endOn, setEndOn] = useState(toDateInputValue(initial?.end_on));
  const [autoRenew, setAutoRenew] = useState(initial?.auto_renew ?? "unknown");
  const [renewalMonths, setRenewalMonths] = useState(
    initial?.renewal_period_months?.toString() ?? "",
  );
  const [noticeDays, setNoticeDays] = useState(
    initial?.notice_period_days?.toString() ?? "",
  );
  const [ownerId, setOwnerId] = useState(initial?.owner_user_id ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");

  const [locations, setLocations] = useState<LocDraft[]>(() => {
    if (initial?.locations?.length) {
      return initial.locations.map((l) => ({
        key: l.id,
        id: l.id,
        location_kind: l.location_kind,
        storage_type: l.storage_type ?? "",
        storage_url: l.storage_url ?? "",
        folder_name: l.folder_name ?? "",
        file_name: l.file_name ?? "",
        e_contract_service_name: l.e_contract_service_name ?? "",
        service_management_number: l.service_management_number ?? "",
        storage_place: l.storage_place ?? "",
        cabinet_number: l.cabinet_number ?? "",
        shelf_number: l.shelf_number ?? "",
        file_number: l.file_number ?? "",
        original_or_copy: l.original_or_copy ?? "",
        notes: l.notes ?? "",
        is_primary: l.is_primary,
      }));
    }
    return [];
  });

  const periodHint = useMemo(() => {
    if (status === "drafting" || status === "internal_review" || status === "counterparty_review" || status === "awaiting_seal") {
      return "締結前のため、締結日・期間は未入力でも登録できます（不明な情報は補完しません）。";
    }
    return "不明な日付は空欄のままにしてください。";
  }, [status]);

  function updateLoc(key: string, patch: Partial<LocDraft>) {
    setLocations((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const body = {
      title,
      counterparty_name: counterparty,
      contract_type: contractType,
      form,
      status,
      signed_on: signedOn,
      start_on: startOn,
      end_on: endOn,
      auto_renew: autoRenew,
      renewal_period_months: renewalMonths,
      notice_period_days: noticeDays,
      owner_user_id: ownerId,
      notes,
      locations: locations.map((l, idx) => ({
        id: l.id,
        location_kind: l.location_kind,
        storage_type: l.storage_type,
        storage_url: l.storage_url,
        folder_name: l.folder_name,
        file_name: l.file_name,
        e_contract_service_name: l.e_contract_service_name,
        service_management_number: l.service_management_number,
        storage_place: l.storage_place,
        cabinet_number: l.cabinet_number,
        shelf_number: l.shelf_number,
        file_number: l.file_number,
        original_or_copy: l.original_or_copy || null,
        notes: l.notes,
        is_primary: l.is_primary,
        sort_order: idx,
      })),
    };
    try {
      const res = await fetch(
        mode === "create" ? "/api/contracts" : `/api/contracts/${initial!.id}`,
        {
          method: mode === "create" ? "POST" : "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "保存に失敗しました");
      router.push(`/contracts/${data.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存に失敗しました");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      )}

      <section className="space-y-4">
        <h2 className="border-b border-[var(--gt-border)] pb-2 text-sm font-semibold text-[var(--gt-green-dark)]">
          基本情報
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="契約名 *" className="sm:col-span-2">
            <input className="gt-input" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </Field>
          <Field label="相手方 *">
            <input
              className="gt-input"
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              required
            />
          </Field>
          <Field label="契約種別">
            <input
              className="gt-input"
              value={contractType}
              onChange={(e) => setContractType(e.target.value)}
              placeholder="例: NDA / 業務委託"
            />
          </Field>
          <Field label="契約形態 *">
            <select className="gt-input" value={form} onChange={(e) => setForm(e.target.value as typeof form)}>
              {CONTRACT_FORMS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="締結ステータス *">
            <select
              className="gt-input"
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
            >
              {CONTRACT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="社内担当">
            <select className="gt-input" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
              <option value="">（未設定）</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.display_name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="border-b border-[var(--gt-border)] pb-2 text-sm font-semibold text-[var(--gt-green-dark)]">
          日付・更新
        </h2>
        <p className="text-xs text-[var(--gt-muted)]">{periodHint}</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="締結日">
            <input
              className="gt-input"
              value={signedOn}
              onChange={(e) => setSignedOn(e.target.value)}
              placeholder="YYYY/MM/DD"
            />
          </Field>
          <Field label="開始日">
            <input
              className="gt-input"
              value={startOn}
              onChange={(e) => setStartOn(e.target.value)}
              placeholder="YYYY/MM/DD"
            />
          </Field>
          <Field label="終了日">
            <input
              className="gt-input"
              value={endOn}
              onChange={(e) => setEndOn(e.target.value)}
              placeholder="YYYY/MM/DD"
            />
          </Field>
          <Field label="自動更新 *">
            <select
              className="gt-input"
              value={autoRenew}
              onChange={(e) => setAutoRenew(e.target.value as typeof autoRenew)}
            >
              {AUTO_RENEW_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="更新期間（月）">
            <input
              className="gt-input"
              type="number"
              min={0}
              value={renewalMonths}
              onChange={(e) => setRenewalMonths(e.target.value)}
            />
          </Field>
          <Field label="解約通知期限（日前）">
            <input
              className="gt-input"
              type="number"
              min={0}
              value={noticeDays}
              onChange={(e) => setNoticeDays(e.target.value)}
            />
          </Field>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[var(--gt-border)] pb-2">
          <h2 className="text-sm font-semibold text-[var(--gt-green-dark)]">保管場所</h2>
          <div className="flex gap-2">
            <button
              type="button"
              className="gt-btn-secondary text-xs"
              onClick={() => setLocations((p) => [...p, emptyLoc("electronic")])}
            >
              電子を追加
            </button>
            <button
              type="button"
              className="gt-btn-secondary text-xs"
              onClick={() => setLocations((p) => [...p, emptyLoc("paper")])}
            >
              紙を追加
            </button>
          </div>
        </div>
        <p className="text-xs text-[var(--gt-muted)]">
          契約書ファイルのアップロードは行いません。保管場所情報のみ登録できます（未登録でも可）。
        </p>
        {locations.length === 0 && (
          <p className="text-sm text-[var(--gt-muted)]">保管場所はまだありません。</p>
        )}
        <div className="space-y-4">
          {locations.map((loc, idx) => (
            <div
              key={loc.key}
              className="rounded-lg border border-[var(--gt-border)] bg-white p-4 shadow-sm"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium">保管場所 {idx + 1}</span>
                  <select
                    className="gt-input w-auto py-1 text-sm"
                    value={loc.location_kind}
                    onChange={(e) => {
                      const next = e.target.value as "electronic" | "paper";
                      // 形態切替時は他形態の入力をクリア（混在・推測補完を避ける）
                      if (next === "electronic") {
                        updateLoc(loc.key, {
                          location_kind: next,
                          storage_place: "",
                          cabinet_number: "",
                          shelf_number: "",
                          file_number: "",
                          original_or_copy: "",
                        });
                      } else {
                        updateLoc(loc.key, {
                          location_kind: next,
                          storage_type: "",
                          storage_url: "",
                          folder_name: "",
                          file_name: "",
                          e_contract_service_name: "",
                          service_management_number: "",
                        });
                      }
                    }}
                  >
                    <option value="electronic">電子</option>
                    <option value="paper">紙</option>
                  </select>
                  <label className="flex items-center gap-1.5 text-xs text-[var(--gt-muted)]">
                    <input
                      type="checkbox"
                      checked={loc.is_primary}
                      onChange={(e) => updateLoc(loc.key, { is_primary: e.target.checked })}
                    />
                    主保管
                  </label>
                </div>
                <button
                  type="button"
                  className="text-xs text-red-700 hover:underline"
                  onClick={() => setLocations((p) => p.filter((x) => x.key !== loc.key))}
                >
                  削除
                </button>
              </div>

              {loc.location_kind === "electronic" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="保存先種類">
                    <input
                      className="gt-input"
                      value={loc.storage_type}
                      onChange={(e) => updateLoc(loc.key, { storage_type: e.target.value })}
                      placeholder="例: Google Drive / Box"
                    />
                  </Field>
                  <Field label="保存先URL（httpsのみ）">
                    <input
                      className="gt-input"
                      value={loc.storage_url}
                      onChange={(e) => updateLoc(loc.key, { storage_url: e.target.value })}
                      placeholder="https://..."
                      inputMode="url"
                    />
                    {loc.storage_url.trim() &&
                      !loc.storage_url.trim().toLowerCase().startsWith("https://") && (
                        <span className="mt-1 block text-[11px] text-red-700">
                          https:// で始まるURLのみ保存できます（サーバー側でも再検証します）
                        </span>
                      )}
                  </Field>
                  <Field label="フォルダ名">
                    <input
                      className="gt-input"
                      value={loc.folder_name}
                      onChange={(e) => updateLoc(loc.key, { folder_name: e.target.value })}
                    />
                  </Field>
                  <Field label="ファイル名">
                    <input
                      className="gt-input"
                      value={loc.file_name}
                      onChange={(e) => updateLoc(loc.key, { file_name: e.target.value })}
                    />
                  </Field>
                  <Field label="電子契約サービス名">
                    <input
                      className="gt-input"
                      value={loc.e_contract_service_name}
                      onChange={(e) =>
                        updateLoc(loc.key, { e_contract_service_name: e.target.value })
                      }
                      placeholder="例: クラウドサイン"
                    />
                  </Field>
                  <Field label="サービス管理番号">
                    <input
                      className="gt-input"
                      value={loc.service_management_number}
                      onChange={(e) =>
                        updateLoc(loc.key, { service_management_number: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="備考" className="sm:col-span-2">
                    <input
                      className="gt-input"
                      value={loc.notes}
                      onChange={(e) => updateLoc(loc.key, { notes: e.target.value })}
                    />
                  </Field>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="保管場所">
                    <input
                      className="gt-input"
                      value={loc.storage_place}
                      onChange={(e) => updateLoc(loc.key, { storage_place: e.target.value })}
                      placeholder="例: 本社 書庫"
                    />
                  </Field>
                  <Field label="キャビネット番号">
                    <input
                      className="gt-input"
                      value={loc.cabinet_number}
                      onChange={(e) => updateLoc(loc.key, { cabinet_number: e.target.value })}
                    />
                  </Field>
                  <Field label="棚番号">
                    <input
                      className="gt-input"
                      value={loc.shelf_number}
                      onChange={(e) => updateLoc(loc.key, { shelf_number: e.target.value })}
                    />
                  </Field>
                  <Field label="ファイル番号">
                    <input
                      className="gt-input"
                      value={loc.file_number}
                      onChange={(e) => updateLoc(loc.key, { file_number: e.target.value })}
                    />
                  </Field>
                  <Field label="原本・写し">
                    <select
                      className="gt-input"
                      value={loc.original_or_copy}
                      onChange={(e) => updateLoc(loc.key, { original_or_copy: e.target.value })}
                    >
                      <option value="">（未設定）</option>
                      {ORIGINAL_OR_COPY.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="備考">
                    <input
                      className="gt-input"
                      value={loc.notes}
                      onChange={(e) => updateLoc(loc.key, { notes: e.target.value })}
                    />
                  </Field>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <Field label="備考">
          <textarea
            className="gt-input min-h-[88px]"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
      </section>

      <div className="flex flex-wrap gap-3">
        <button type="submit" className="gt-btn-primary" disabled={saving}>
          {saving ? "保存中…" : mode === "create" ? "登録する" : "更新する"}
        </button>
        <button
          type="button"
          className="gt-btn-secondary"
          onClick={() => router.back()}
          disabled={saving}
        >
          キャンセル
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block space-y-1 ${className}`}>
      <span className="text-xs font-medium text-[var(--gt-muted)]">{label}</span>
      {children}
    </label>
  );
}
