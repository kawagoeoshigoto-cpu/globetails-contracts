import { getOptionalSession, noStore } from "@/lib/auth/provider";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getOptionalSession(request);
  if (!session) {
    return Response.json(
      { authenticated: false },
      { status: 401, headers: noStore() },
    );
  }
  return Response.json(
    {
      authenticated: true,
      simulated: session.viewer.simulated,
      user: {
        id: session.user.id,
        email: session.user.email,
        display_name: session.user.display_name,
        role: session.user.role,
      },
    },
    { headers: noStore() },
  );
}
