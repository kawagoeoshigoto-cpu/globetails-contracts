import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ContractForm } from "@/components/ContractForm";
import { getContract } from "@/lib/contracts";
import { getServerSession } from "@/lib/session-server";
import { listActiveUsers } from "@/lib/users";

export default async function EditContractPage({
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
  const contract = await getContract(id);
  if (!contract) notFound();

  const users = await listActiveUsers();

  return (
    <AppShell user={session.user} simulated={session.viewer.simulated}>
      <div className="space-y-4">
        <div>
          <p className="font-mono text-xs text-[var(--gt-muted)]">{contract.management_number}</p>
          <h1 className="text-xl font-semibold">契約の編集</h1>
        </div>
        <div className="gt-card">
          <ContractForm
            mode="edit"
            initial={contract}
            users={users.map((u) => ({ id: u.id, display_name: u.display_name }))}
          />
        </div>
      </div>
    </AppShell>
  );
}
