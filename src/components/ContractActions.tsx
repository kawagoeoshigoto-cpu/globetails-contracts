"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SoftDeleteButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function onClick() {
    if (!confirm("この契約を論理削除しますか？（管理者は復元できます）")) return;
    setBusy(true);
    const res = await fetch(`/api/contracts/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "削除に失敗しました");
      setBusy(false);
      return;
    }
    router.push("/contracts");
    router.refresh();
  }
  return (
    <button type="button" className="gt-btn-danger" onClick={onClick} disabled={busy}>
      {busy ? "削除中…" : "論理削除"}
    </button>
  );
}

export function RestoreButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function onClick() {
    setBusy(true);
    const res = await fetch(`/api/contracts/${id}/restore`, { method: "POST" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "復元に失敗しました");
      setBusy(false);
      return;
    }
    router.push(`/contracts/${id}`);
    router.refresh();
  }
  return (
    <button type="button" className="gt-btn-primary" onClick={onClick} disabled={busy}>
      {busy ? "復元中…" : "復元する"}
    </button>
  );
}

export function PurgeSamplesButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function onClick() {
    if (!confirm("サンプル契約を一括で論理削除しますか？")) return;
    setBusy(true);
    const res = await fetch("/api/contracts/samples/purge", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(data.error || "一括削除に失敗しました");
      setBusy(false);
      return;
    }
    alert(`${data.count ?? 0} 件のサンプル契約を論理削除しました`);
    router.refresh();
    setBusy(false);
  }
  return (
    <button type="button" className="gt-btn-secondary text-xs" onClick={onClick} disabled={busy}>
      {busy ? "処理中…" : "サンプル一括削除"}
    </button>
  );
}
