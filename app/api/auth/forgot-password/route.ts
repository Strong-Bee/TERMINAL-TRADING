import { z } from "zod";
import { createPasswordReset, audit, rateLimit } from "@/lib/db/auth";
import { clientIp } from "@/lib/api-auth";
import { markDynamic } from "@/lib/api-helpers";

export const runtime = "nodejs";

const schema = z.object({ email: z.string().email().max(200) });

/**
 * Password recovery. No SMTP service is configured in this deployment, so the
 * reset link is returned in the response ONLY outside production (dev/demo)
 * and logged on the server. In production the response stays generic and the
 * link is written to the server log — wire an SMTP provider to email it.
 */
export async function POST(req: Request) {
  try {
    await markDynamic();
    if (!rateLimit(`forgot:${clientIp(req)}`, 5, 60_000)) {
      return Response.json({ ok: false, error: "Too many attempts. Try again in a minute." }, { status: 429 });
    }
    const body = await req.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ ok: false, error: "Enter a valid email address." }, { status: 400 });
    }
    const reset = createPasswordReset(parsed.data.email);
    const origin = new URL(req.url).origin;
    if (reset) {
      const resetUrl = `${origin}/reset-password?token=${reset.token}`;
      audit(reset.userId, "auth.password_reset_requested", "user", reset.userId);
      console.info(`[auth] Password reset link (no SMTP configured): ${resetUrl}`);
      const dev = process.env.NODE_ENV !== "production";
      return Response.json({
        ok: true,
        data: {
          message: "If an account exists for this email, a reset link has been generated.",
          ...(dev ? { resetUrl, delivery: "dev-link (no SMTP configured)" } : { delivery: "server-log" }),
        },
      });
    }
    // same response whether or not the account exists
    return Response.json({
      ok: true,
      data: { message: "If an account exists for this email, a reset link has been generated." },
    });
  } catch (err) {
    console.error("forgot-password error", err);
    return Response.json({ ok: false, error: "Request failed. Please try again." }, { status: 500 });
  }
}
