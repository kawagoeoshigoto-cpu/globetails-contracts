import { listActivityLogs } from "@/lib/activity";
import { noStore, requireSession } from "@/lib/auth/provider";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;

  const url = new URL(request.url);
  const result = await listActivityLogs({
    limit: Number(url.searchParams.get("limit") ?? 50) || 50,
    offset: Number(url.searchParams.get("offset") ?? 0) || 0,
    entityType: url.searchParams.get("entity_type") ?? undefined,
    entityId: url.searchParams.get("entity_id") ?? undefined,
  });
  return Response.json(result, { headers: noStore() });
}
