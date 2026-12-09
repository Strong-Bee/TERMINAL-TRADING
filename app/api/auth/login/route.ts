import { z } from "zod";
import { createSession, findUserByEmail, verifyPassword, audit, rateLimit } from "@/lib/db/auth";
import { clientIp, sessionCookieString, userJson } from "@/lib/api-auth";
import { markDynamic } from "@/lib/api-helpers";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  try {
    await markDynamic();
    if (!rateLimit(`login:${clientIp(req)}`, 8, 60_000)) {
      return Response.json({ ok: false, error: "Too many login attempts. Try again in a minute." }, { status: 429 });
    }
    const body = await req.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ ok: false, error: "Email and password are required." }, { status: 400 });
    }
    const { email, password } = parsed.data;
    const user = findUserByEmail(email);
    // Uniform failure message — never reveal whether the email exists.
    if (!user || !verifyPassword(password, user.password_hash)) {
      audit(user?.id ?? null, "auth.login_failed", "user", user?.id, { email });
      return Response.json({ ok: false, error: "Invalid email or password." }, { status: 401 });
    }
    const token = createSession(user.id, { userAgent: req.headers.get("user-agent") ?? undefined, ip: clientIp(req) });
    audit(user.id, "auth.login", "session");
    return Response.json(
      { ok: true, data: { user: userJson(user) } },
      { headers: { "Set-Cookie": sessionCookieString(token), "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("login error", err);
    return Response.json({ ok: false, error: "Login failed. Please try again." }, { status: 500 });
  }
}
