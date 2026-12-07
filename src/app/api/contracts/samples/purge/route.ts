import { noStore, requireRole, requireSession } from "@/lib/auth/provider";
import { softDeleteSampleContracts } from "@/lib/contracts";

export const dynamic = "force-dynamic";

/** Phase 1 foundation: bulk soft-delete seeded sample contracts (admin only). */
export async function POST(request: Request) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const roleOk = requireRole(session, ["admin"]);
  if (roleOk !== true) return roleOk;
  const count = await softDeleteSampleContracts(session.user);
  return Response.json({ ok: true, count }, { headers: noStore() });
}
