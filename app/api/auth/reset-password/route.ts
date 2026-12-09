import { z } from "zod";
import { consumePasswordReset, createSession, audit, rateLimit } from "@/lib/db/auth";
import { clientIp, sessionCookieString, userJson } from "@/lib/api-auth";
import { markDynamic } from "@/lib/api-helpers";
import { findUserById } from "@/lib/db/auth";

export const runtime = "nodejs";

const schema = z.object({
  token: z.string().min(16).max(128),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export async function POST(req: Request) {
  try {
    await markDynamic();
    if (!rateLimit(`reset:${clientIp(req)}`, 8, 60_000)) {
      return Response.json({ ok: false, error: "Too many attempts. Try again in a minute." }, { status: 429 });
    }
    const body = await req.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
    }
    const { token, password } = parsed.data;
    const db = (await import("@/lib/db")).getDb();
    const row = db.prepare("SELECT user_id FROM password_resets WHERE token = ?").get(token) as
      | { user_id: string }
      | undefined;
    const ok = consumePasswordReset(token, password);
    if (!ok || !row) {
      return Response.json({ ok: false, error: "Reset link is invalid or has expired." }, { status: 400 });
    }
    audit(row.user_id, "auth.password_reset_completed", "user", row.user_id);
    const user = findUserById(row.user_id);
    if (!user) {
      return Response.json({ ok: false, error: "Account not found." }, { status: 400 });
    }
    const session = createSession(user.id, { userAgent: req.headers.get("user-agent") ?? undefined, ip: clientIp(req) });
    return Response.json(
      { ok: true, data: { user: userJson(user) } },
      { headers: { "Set-Cookie": sessionCookieString(session), "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("reset-password error", err);
    return Response.json({ ok: false, error: "Reset failed. Please try again." }, { status: 500 });
  }
}
