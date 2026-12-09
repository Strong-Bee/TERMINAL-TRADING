import { getSessionUser, userJson } from "@/lib/api-auth";
import { markDynamic } from "@/lib/api-helpers";

export const runtime = "nodejs";

/** Returns the current session user (or null) — used by the client auth store. */
export async function GET() {
  await markDynamic();
  const user = await getSessionUser();
  return Response.json(
    { ok: true, data: { user: user ? userJson(user) : null } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
