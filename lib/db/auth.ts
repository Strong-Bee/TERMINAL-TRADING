import { scryptSync, randomBytes, timingSafeEqual, randomUUID } from "node:crypto";
import { getDb } from "./index";

/**
 * Server-side authentication backed by SQLite.
 * - Passwords: scrypt (N=16384) with a per-user random salt, stored as salt:hash hex.
 * - Sessions: opaque 256-bit random tokens in an httpOnly cookie, verified
 *   against the sessions table on every authenticated request.
 * - Users only ever see their own rows (every query is scoped by user_id).
 */

export const SESSION_COOKIE = "tt_session";
export const SESSION_TTL_MS = 30 * 24 * 3600 * 1000; // 30 days
const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

export interface DbUser {
  id: string;
  email: string;
  name: string;
  created_at: number;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function createUser(email: string, password: string, name: string): DbUser {
  const db = getDb();
  const now = Date.now();
  const id = randomUUID();
  const normalized = email.trim().toLowerCase();
  db.prepare(
    "INSERT INTO users (id, email, password_hash, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(id, normalized, hashPassword(password), name.trim(), now, now);
  // default preferences row
  db.prepare("INSERT OR IGNORE INTO user_preferences (user_id, updated_at) VALUES (?, ?)").run(id, now);
  // default portfolio (simulated account)
  db.prepare(
    "INSERT OR IGNORE INTO portfolios (id, user_id, cash, created_at, updated_at) VALUES (?, ?, 100000, ?, ?)",
  ).run(randomUUID(), id, now, now);
  return { id, email: normalized, name: name.trim(), created_at: now };
}

export function findUserByEmail(email: string): (DbUser & { password_hash: string }) | null {
  const db = getDb();
  const row = db
    .prepare("SELECT id, email, name, created_at, password_hash FROM users WHERE email = ?")
    .get(email.trim().toLowerCase()) as (DbUser & { password_hash: string }) | undefined;
  return row ?? null;
}

export function findUserById(id: string): DbUser | null {
  const db = getDb();
  const row = db.prepare("SELECT id, email, name, created_at FROM users WHERE id = ?").get(id) as DbUser | undefined;
  return row ?? null;
}

export function createSession(userId: string, meta?: { userAgent?: string; ip?: string }): string {
  const db = getDb();
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  db.prepare("INSERT INTO sessions (token, user_id, created_at, expires_at, user_agent, ip) VALUES (?, ?, ?, ?, ?, ?)").run(
    token,
    userId,
    now,
    now + SESSION_TTL_MS,
    meta?.userAgent ?? null,
    meta?.ip ?? null,
  );
  // opportunistic cleanup of expired sessions
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
  return token;
}

export function getUserBySession(token: string | undefined | null): DbUser | null {
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare("SELECT user_id, expires_at FROM sessions WHERE token = ?")
    .get(token) as { user_id: string; expires_at: number } | undefined;
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }
  return findUserById(row.user_id);
}

export function destroySession(token: string | undefined | null): void {
  if (!token) return;
  getDb().prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

/* ---------------------------- password reset ---------------------------- */

export function createPasswordReset(email: string): { token: string; userId: string } | null {
  const user = findUserByEmail(email);
  if (!user) return null;
  const db = getDb();
  const token = randomBytes(24).toString("hex");
  const now = Date.now();
  db.prepare("INSERT INTO password_resets (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(
    token,
    user.id,
    now,
    now + RESET_TTL_MS,
  );
  return { token, userId: user.id };
}

export function consumePasswordReset(token: string, newPassword: string): boolean {
  const db = getDb();
  const row = db
    .prepare("SELECT token, user_id, expires_at, used_at FROM password_resets WHERE token = ?")
    .get(token) as { token: string; user_id: string; expires_at: number; used_at: number | null } | undefined;
  if (!row || row.used_at != null || row.expires_at < Date.now()) return false;
  const now = Date.now();
  db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(hashPassword(newPassword), now, row.user_id);
  db.prepare("UPDATE password_resets SET used_at = ? WHERE token = ?").run(now, token);
  // revoke all existing sessions after a password change
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.user_id);
  return true;
}

/* ------------------------------- audit log ------------------------------- */

export function audit(
  userId: string | null,
  action: string,
  entity?: string,
  entityId?: string,
  detail?: unknown,
): void {
  try {
    getDb()
      .prepare("INSERT INTO audit_log (user_id, action, entity, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(userId, action, entity ?? null, entityId ?? null, detail ? JSON.stringify(detail).slice(0, 2000) : null, Date.now());
  } catch {
    /* audit must never break the request */
  }
}

/* ------------------------------ rate limiting ---------------------------- */

const attempts = new Map<string, { count: number; resetAt: number }>();

/** Fixed-window per-key limiter (per IP+route), suitable for auth endpoints. */
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const cur = attempts.get(key);
  if (!cur || cur.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (cur.count >= max) return false;
  cur.count += 1;
  return true;
}
