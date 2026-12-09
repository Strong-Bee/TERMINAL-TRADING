import { z } from "zod";
import { createUser, createSession, findUserByEmail, audit, rateLimit } from "@/lib/db/auth";
import { clientIp, sessionCookieString, userJson } from "@/lib/api-auth";
import { markDynamic } from "@/lib/api-helpers";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
  name: z.string().min(2, "Name is required").max(80),
});

export async function POST(req: Request) {
  try {
    await markDynamic();
    if (!rateLimit(`register:${clientIp(req)}`, 10, 60_000)) {
      return Response.json({ ok: false, error: "Too many attempts. Try again in a minute." }, { status: 429 });
    }
    const body = await req.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }
    const { email, password, name } = parsed.data;
    if (findUserByEmail(email)) {
      return Response.json({ ok: false, error: "An account with this email already exists." }, { status: 409 });
    }
    const user = createUser(email, password, name);
    const token = createSession(user.id, { userAgent: req.headers.get("user-agent") ?? undefined, ip: clientIp(req) });
    audit(user.id, "auth.register", "user", user.id);
    audit(user.id, "auth.login", "session", undefined, { method: "register" });
    return Response.json(
      { ok: true, data: { user: userJson(user) } },
      { headers: { "Set-Cookie": sessionCookieString(token), "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("register error", err);
    return Response.json({ ok: false, error: "Registration failed. Please try again." }, { status: 500 });
  }
}
