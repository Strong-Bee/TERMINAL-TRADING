import { z } from "zod";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/api-auth";
import { markDynamic } from "@/lib/api-helpers";

export const runtime = "nodejs";

/**
 * Per-user state snapshots (local-first sync).
 * GET  → all snapshots for the session user.
 * POST → upsert snapshots [{key, value}].
 * Every query is scoped by the session's user_id, so users can only ever
 * read or write their own rows (SQLite equivalent of row-level security).
 */

const KEYS = new Set([
  "settings", "workspaces", "watchlists", "alerts",
  "paper", "notifications", "screener", "charts",
]);

export async function GET() {
  try {
    await markDynamic();
    const user = await getSessionUser();
    if (!user) return Response.json({ ok: false, error: "Not authenticated" }, { status: 401 });
    const db = getDb();
    const rows = db
      .prepare("SELECT key, value, updated_at FROM user_state WHERE user_id = ?")
      .all(user.id) as Array<{ key: string; value: string; updated_at: number }>;
    const data = rows.map((r) => ({
      key: r.key,
      value: JSON.parse(r.value),
      updatedAt: r.updated_at,
    }));
    return Response.json({ ok: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("state GET error", err);
    return Response.json({ ok: false, error: "Failed to load state" }, { status: 500 });
  }
}

const postSchema = z.object({
  rows: z
    .array(
      z.object({
        key: z.string(),
        value: z.unknown(),
        updatedAt: z.number().optional(),
      }),
    )
    .max(12),
});

export async function POST(req: Request) {
  try {
    await markDynamic();
    const user = await getSessionUser();
    if (!user) return Response.json({ ok: false, error: "Not authenticated" }, { status: 401 });
    const body = await req.json().catch(() => null);
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ ok: false, error: "Invalid payload" }, { status: 400 });
    }
    const db = getDb();
    const now = Date.now();
    const upsert = db.prepare(
      `INSERT INTO user_state (user_id, key, value, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    );
    let written = 0;
    for (const row of parsed.data.rows) {
      if (!KEYS.has(row.key)) continue;
      const serialized = JSON.stringify(row.value ?? {});
      if (serialized.length > 2_000_000) continue; // 2MB per snapshot safety cap
      upsert.run(user.id, row.key, serialized, row.updatedAt ?? now);
      written++;
    }
    return Response.json({ ok: true, data: { written } });
  } catch (err) {
    console.error("state POST error", err);
    return Response.json({ ok: false, error: "Failed to save state" }, { status: 500 });
  }
}
