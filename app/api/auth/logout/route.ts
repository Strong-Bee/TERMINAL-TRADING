import { destroySession, audit } from "@/lib/db/auth";
import { clearSessionCookieString, getSessionUser } from "@/lib/api-auth";
import { markDynamic } from "@/lib/api-helpers";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/db/auth";

export const runtime = "nodejs";

export async function POST() {
  await markDynamic();
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const user = await getSessionUser();
  if (user) audit(user.id, "auth.logout", "session");
  destroySession(token);
  return Response.json(
    { ok: true },
    { headers: { "Set-Cookie": clearSessionCookieString(), "Cache-Control": "no-store" } },
  );
}
