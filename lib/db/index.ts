import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync, existsSync, statSync } from "node:fs";
import path from "node:path";

/**
 * SQLite database layer (node:sqlite — zero native dependencies).
 * The DB lives on the server filesystem (default ./data/terminal.db,
 * override with DATABASE_PATH). It is opened lazily once per server
 * process, with WAL journaling and foreign keys enforced.
 */

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "terminal.db");
const SCHEMA_PATH = path.join(process.cwd(), "db", "schema.sql");

declare global {
  // eslint-disable-next-line no-var
  var __terminalDb: DatabaseSync | undefined;
}

function open(): DatabaseSync {
  if (globalThis.__terminalDb) return globalThis.__terminalDb;

  const dir = path.dirname(DB_PATH);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");

  // Apply the schema (idempotent: CREATE TABLE IF NOT EXISTS …).
  const schema = readFileSync(SCHEMA_PATH, "utf-8");
  db.exec(schema);

  globalThis.__terminalDb = db;
  return db;
}

export function getDb(): DatabaseSync {
  return open();
}

/** Simple health probe used by /api/providers/health. */
export function dbHealth(): { ok: boolean; path: string; sizeBytes: number | null; userCount: number } {
  const db = open();
  db.prepare("SELECT 1").get();
  let sizeBytes: number | null = null;
  try {
    sizeBytes = statSync(DB_PATH).size;
  } catch {
    sizeBytes = null;
  }
  const row = db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  return { ok: true, path: DB_PATH, sizeBytes, userCount: row.n };
}
