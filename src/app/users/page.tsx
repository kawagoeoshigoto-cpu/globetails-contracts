import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { UserAdminPanel, UserRowActionsClient } from "@/components/UserAdminPanel";
import { roleLabel } from "@/lib/constants";
import { formatDateJa } from "@/lib/dates";
import { getServerSession } from "@/lib/session-server";
import { listUsersForAdmin } from "@/lib/users";

export default async function UsersPage({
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
  if (session.user.role !== "admin") {
    return (
      <AppShell user={session.user} simulated={session.viewer.simulated}>
        <div className="gt-card text-sm text-red-700">利用者管理は管理者のみ利用できます。</div>
      </AppShell>
    );
  }

  const sp = await searchParams;
  const includeDeleted = sp.deleted === "1";
  const users = await listUsersForAdmin({
    includeInactive: true,
    includeDeleted,
  });

  return (
    <AppShell user={session.user} simulated={session.viewer.simulated}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">利用者管理</h1>
            <p className="text-sm text-[var(--gt-muted)]">
              Cursor サインイン後にアプリへ入れる利用者とロールを管理します。事前登録時はメールで初回紐付けします。
            </p>
          </div>
          <Link
            href={includeDeleted ? "/users" : "/users?deleted=1"}
            className="gt-btn-secondary text-sm"
          >
            {includeDeleted ? "有効・無効のみ" : "削除済みも表示"}
          </Link>
        </div>

        <UserAdminPanel currentUserId={session.user.id} />

        <div className="overflow-x-auto rounded-xl border border-[var(--gt-border)] bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--gt-border)] bg-[var(--gt-green-soft)]/50 text-xs text-[var(--gt-muted)]">
              <tr>
                <th className="px-3 py-2 font-medium">表示名</th>
                <th className="px-3 py-2 font-medium">メール</th>
                <th className="px-3 py-2 font-medium">ロール</th>
                <th className="px-3 py-2 font-medium">状態</th>
                <th className="px-3 py-2 font-medium">Cursor ID</th>
                <th className="px-3 py-2 font-medium">更新</th>
                <th className="px-3 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-[var(--gt-border)] last:border-0">
                  <td className="px-3 py-2 font-medium">{u.display_name}</td>
                  <td className="px-3 py-2">{u.email}</td>
                  <td className="px-3 py-2">{roleLabel(u.role)}</td>
                  <td className="px-3 py-2 text-xs">
                    {u.deleted_at ? "削除済み" : u.is_active ? "有効" : "無効"}
                    {u.cursor_sub.startsWith("pending:") ? " · 未紐付け" : ""}
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-[var(--gt-muted)]">
                    {u.cursor_sub.startsWith("pending:")
                      ? "（初回ログイン待ち）"
                      : u.cursor_sub}
                  </td>
                  <td className="px-3 py-2 text-xs">{formatDateJa(u.updated_at)}</td>
                  <td className="px-3 py-2">
                    <UserRowActionsClient
                      id={u.id}
                      isSelf={u.id === session.user.id}
                      deleted={Boolean(u.deleted_at)}
                      isActive={u.is_active}
                      role={u.role}
                      displayName={u.display_name}
                      email={u.email}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
