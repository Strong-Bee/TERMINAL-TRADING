import { cookies } from "next/headers";
import { getUserBySession, SESSION_COOKIE, SESSION_TTL_MS, type DbUser } from "@/lib/db/auth";

/**
 * Session helpers for route handlers. The session cookie is httpOnly and
 * SameSite=Lax; `secure` is enabled only in production (local dev runs http).
 */

export async function getSessionUser(): Promise<DbUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return getUserBySession(token);
}

export function sessionCookieString(token: string): string {
  const secure = process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "0";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secure ? "; Secure" : ""}`;
}

export function clearSessionCookieString(): string {
  const secure = process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "0";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "local";
}

export function userJson(user: DbUser) {
  return { id: user.id, email: user.email, name: user.name || user.email.split("@")[0] };
}
