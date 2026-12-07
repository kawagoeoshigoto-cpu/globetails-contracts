import { noStore, requireSession } from "@/lib/auth/provider";
import { listActiveUsers } from "@/lib/users";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const users = await listActiveUsers();
  return Response.json(
    {
      users: users.map((u) => ({
        id: u.id,
        display_name: u.display_name,
        email: u.email,
        role: u.role,
      })),
    },
    { headers: noStore() },
  );
}
