import { noStore, requireRole, requireSession } from "@/lib/auth/provider";
import { createUser, listActiveUsers, listUsersForAdmin } from "@/lib/users";
import type { UserRole } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;

  const url = new URL(request.url);
  const adminView = url.searchParams.get("admin") === "1";

  if (adminView) {
    const roleOk = requireRole(session, ["admin"]);
    if (roleOk !== true) return roleOk;
    const users = await listUsersForAdmin({
      includeInactive: true,
      includeDeleted: url.searchParams.get("deleted") === "1",
    });
    return Response.json({ users }, { headers: noStore() });
  }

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

export async function POST(request: Request) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const roleOk = requireRole(session, ["admin"]);
  if (roleOk !== true) return roleOk;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const created = await createUser(
      {
        email: String(body.email ?? ""),
        display_name: String(body.display_name ?? ""),
        role: String(body.role ?? "manager") as UserRole,
        cursor_sub: body.cursor_sub ? String(body.cursor_sub) : null,
      },
      session.user,
    );
    return Response.json(created, { status: 201, headers: noStore() });
  } catch (e) {
    const message = e instanceof Error ? e.message : "登録に失敗しました";
    return Response.json({ error: message }, { status: 400, headers: noStore() });
  }
}
