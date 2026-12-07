import { AppShell } from "@/components/AppShell";
import { ContractForm } from "@/components/ContractForm";
import { getServerSession } from "@/lib/session-server";
import { listActiveUsers } from "@/lib/users";

export default async function NewContractPage() {
  const session = await getServerSession();
  if (!session) {
    return (
      <AppShell user={null}>
        <p className="text-sm">サインインが必要です。</p>
      </AppShell>
    );
  }

  const users = await listActiveUsers();

  return (
    <AppShell user={session.user} simulated={session.viewer.simulated}>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-semibold">契約の新規登録</h1>
          <p className="text-sm text-[var(--gt-muted)]">
            管理番号は自動採番されます。不明な項目は空欄のままにしてください。
          </p>
        </div>
        <div className="gt-card">
          <ContractForm
            mode="create"
            users={users.map((u) => ({ id: u.id, display_name: u.display_name }))}
          />
        </div>
      </div>
    </AppShell>
  );
}
