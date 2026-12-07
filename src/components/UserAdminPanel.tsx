"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { USER_ROLES } from "@/lib/constants";

export function UserAdminPanel({ currentUserId }: { currentUserId: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"admin" | "manager">("manager");
  const [cursorSub, setCursorSub] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          display_name: displayName,
          role,
          cursor_sub: cursorSub.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "登録に失敗しました");
      setEmail("");
      setDisplayName("");
      setCursorSub("");
      setRole("manager");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "登録に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="gt-card space-y-3">
      <h2 className="text-sm font-semibold text-[var(--gt-green-dark)]">利用者を登録</h2>
      <p className="text-xs text-[var(--gt-muted)]">
        Cursor ID が不明な場合は空欄のままにしてください。同じメールで初回サインインしたときに紐付けます。
        （現在のユーザー ID: {currentUserId.slice(0, 8)}…）
      </p>
      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs">
          <span className="text-[var(--gt-muted)]">表示名 *</span>
          <input
            className="gt-input"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[var(--gt-muted)]">メール *</span>
          <input
            className="gt-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[var(--gt-muted)]">ロール *</span>
          <select
            className="gt-input"
            value={role}
            onChange={(e) => setRole(e.target.value as "admin" | "manager")}
          >
            {USER_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[var(--gt-muted)]">Cursor ID（任意）</span>
          <input
            className="gt-input"
            value={cursorSub}
            onChange={(e) => setCursorSub(e.target.value)}
            placeholder="user:…"
          />
        </label>
      </div>
      <button type="submit" className="gt-btn-primary" disabled={busy}>
        {busy ? "登録中…" : "登録する"}
      </button>
    </form>
  );
}

export function UserRowActionsClient(props: {
  id: string;
  isSelf: boolean;
  deleted: boolean;
  isActive: boolean;
  role: string;
  displayName: string;
  email: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function patch(body: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/users/${props.id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || "更新に失敗しました");
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function softDelete() {
    if (!confirm("この利用者を論理削除しますか？")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/users/${props.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || "削除に失敗しました");
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    setBusy(true);
    try {
      const res = await fetch(`/api/users/${props.id}/restore`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || "復元に失敗しました");
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (props.deleted) {
    return (
      <button
        type="button"
        className="text-xs text-[var(--gt-green)] hover:underline"
        disabled={busy}
        onClick={restore}
      >
        復元
      </button>
    );
  }

  return (
    <div className="flex flex-wrap gap-2 text-xs">
      <select
        className="gt-input w-auto py-1 text-xs"
        disabled={busy || props.isSelf}
        value={props.role}
        onChange={(e) => patch({ role: e.target.value })}
        title={props.isSelf ? "自分のロールは他の管理者に変更してもらってください" : undefined}
      >
        {USER_ROLES.map((r) => (
          <option key={r.value} value={r.value}>
            {r.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="text-[var(--gt-muted)] hover:underline"
        disabled={busy}
        onClick={() => patch({ is_active: !props.isActive })}
      >
        {props.isActive ? "無効化" : "有効化"}
      </button>
      {!props.isSelf && (
        <button
          type="button"
          className="text-red-700 hover:underline"
          disabled={busy}
          onClick={softDelete}
        >
          削除
        </button>
      )}
    </div>
  );
}
