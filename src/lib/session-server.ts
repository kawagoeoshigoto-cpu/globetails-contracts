import { headers } from "next/headers";
import { getOptionalSession, type AuthSession } from "./auth/provider";

/** Build a Request-like headers object for identity from Next.js server components. */
export async function getServerSession(): Promise<AuthSession | null> {
  const h = await headers();
  const headerObj: Record<string, string> = {};
  h.forEach((value, key) => {
    headerObj[key] = value;
  });
  // getIdentity accepts plain headers object
  const fakeRequest = {
    headers: headerObj,
  } as unknown as Request;
  return getOptionalSession(fakeRequest);
}
