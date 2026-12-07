import Link from "next/link";
import { APP_NAME } from "@/lib/constants";
import type { AppUser } from "@/lib/types";
import { roleLabel } from "@/lib/constants";

export function AppShell({
  user,
  simulated,
  children,
}: {
  user: AppUser | null;
  simulated?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--gt-bg)] text-[var(--gt-ink)]">
      <header className="border-b border-[var(--gt-border)] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/" className="group">
              <div className="text-[11px] font-semibold tracking-[0.14em] text-[var(--gt-green)]">
                GLOBETAILS
              </div>
              <div className="text-sm font-semibold tracking-wide text-[var(--gt-ink)] group-hover:text-[var(--gt-green-dark)]">
                CONTRACT MANAGER
              </div>
            </Link>
            <nav className="flex flex-wrap gap-1 text-sm">
              <NavLink href="/">ダッシュボード</NavLink>
              <NavLink href="/contracts">契約一覧</NavLink>
              <NavLink href="/contracts/new">新規登録</NavLink>
              <NavLink href="/activity">操作履歴</NavLink>
              {user?.role === "admin" && <NavLink href="/users">利用者管理</NavLink>}
            </nav>
          </div>
          <div className="text-right text-xs text-[var(--gt-muted)]">
            {user ? (
              <>
                <div className="font-medium text-[var(--gt-ink)]">{user.display_name}</div>
                <div>
                  {roleLabel(user.role)}
                  {simulated ? " · 開発用シミュレート" : ""}
                </div>
              </>
            ) : (
              <div>未認証</div>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-center text-[11px] text-[var(--gt-muted)]">
        {APP_NAME} · 契約メタ情報の管理（ファイル保管なし）
      </footer>
    </div>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded px-2.5 py-1.5 text-[var(--gt-ink)] hover:bg-[var(--gt-green-soft)] hover:text-[var(--gt-green-dark)]"
    >
      {children}
    </Link>
  );
}
