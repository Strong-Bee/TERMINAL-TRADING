"use client";

import { useAuth } from "@/store/auth";
import { useSettings } from "@/store/settings";
import { useWorkspaces } from "@/store/workspaces";
import { useWatchlists } from "@/store/watchlists";
import { useAlerts } from "@/store/alerts";
import { usePaper } from "@/store/paper";
import { useNotifications } from "@/store/notifications";
import { useScreenerStore, useChartStore } from "@/store/presets";

/**
 * Server sync for the local-first stores (SQLite backend).
 *
 * Semantics:
 *  - localStorage (via zustand persist) remains the session source of truth.
 *  - When the user is authenticated with a server account, each store's
 *    persisted snapshot is pushed to /api/state (debounced) and pulled on
 *    session start when the server copy is newer than the last local pull.
 *  - Failures are non-fatal: the terminal keeps working offline/local.
 *  - The API scopes every row by the session user (per-user isolation).
 */

const SYNC_MAP: Array<{ lsKey: string; cloudKey: string; rehydrate: () => void }> = [
  { lsKey: "tt-settings", cloudKey: "settings", rehydrate: () => void useSettings.persist.rehydrate() },
  { lsKey: "tt-workspaces", cloudKey: "workspaces", rehydrate: () => void useWorkspaces.persist.rehydrate() },
  { lsKey: "tt-watchlists", cloudKey: "watchlists", rehydrate: () => void useWatchlists.persist.rehydrate() },
  { lsKey: "tt-alerts", cloudKey: "alerts", rehydrate: () => void useAlerts.persist.rehydrate() },
  { lsKey: "tt-paper-v1", cloudKey: "paper", rehydrate: () => void usePaper.persist.rehydrate() },
  { lsKey: "tt-notifications", cloudKey: "notifications", rehydrate: () => void useNotifications.persist.rehydrate() },
  { lsKey: "tt-screener-presets", cloudKey: "screener", rehydrate: () => void useScreenerStore.persist.rehydrate() },
  { lsKey: "tt-chart-configs", cloudKey: "charts", rehydrate: () => void useChartStore.persist.rehydrate() },
];

const META_KEY = "tt-sync-meta";
const PUSH_DEBOUNCE_MS = 1500;

interface SyncMeta {
  lastPullAt: number;
  lastPushAt: number;
}

function readMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) return JSON.parse(raw) as SyncMeta;
  } catch { /* ignore */ }
  return { lastPullAt: 0, lastPushAt: 0 };
}

function writeMeta(m: SyncMeta): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(m));
  } catch { /* storage full/unavailable — sync continues best-effort */ }
}

function active(): boolean {
  return useAuth.getState().mode === "server" && useAuth.getState().status === "authenticated";
}

/* --------------------------------- pull --------------------------------- */

export async function pullCloudState(): Promise<void> {
  if (!active()) return;
  let data: Array<{ key: string; value: unknown; updatedAt: number }>;
  try {
    const res = await fetch("/api/state", { credentials: "same-origin" });
    if (!res.ok) return;
    const json = (await res.json()) as { ok: boolean; data: typeof data };
    if (!json.ok) return;
    data = json.data;
  } catch {
    return; // offline — local state stays authoritative
  }

  const meta = readMeta();
  for (const row of data) {
    const mapping = SYNC_MAP.find((m) => m.cloudKey === row.key);
    if (!mapping) continue;
    if (row.updatedAt <= meta.lastPullAt && localStorage.getItem(mapping.lsKey)) continue; // local is newer or equal
    try {
      localStorage.setItem(mapping.lsKey, JSON.stringify(row.value));
      mapping.rehydrate();
    } catch (e) {
      console.warn(`[sync] failed applying server state for ${row.key}`, e);
    }
  }
  writeMeta({ ...meta, lastPullAt: Date.now() });
}

/* --------------------------------- push --------------------------------- */

let pushTimer: ReturnType<typeof setTimeout> | null = null;

export function schedulePush(): void {
  if (!active()) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void pushAll(), PUSH_DEBOUNCE_MS);
}

export async function pushAll(): Promise<void> {
  if (!active()) return;
  const rows = SYNC_MAP.flatMap((m) => {
    const raw = localStorage.getItem(m.lsKey);
    if (!raw) return [];
    try {
      return [{ key: m.cloudKey, value: JSON.parse(raw), updatedAt: Date.now() }];
    } catch {
      return [];
    }
  });
  if (rows.length === 0) return;
  try {
    await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ rows }),
    });
    const meta = readMeta();
    writeMeta({ ...meta, lastPushAt: Date.now() });
  } catch {
    /* offline — next change will retry */
  }
}

/* ------------------------------ subscription ----------------------------- */

let started = false;

/**
 * Initialize sync: pull once, then subscribe to store changes (debounced push).
 * Safe to call multiple times; only wires up once per session.
 */
export function initCloudSync(): () => void {
  if (started || !active()) return () => {};
  started = true;

  void pullCloudState();

  const unsubscribes = [
    useSettings.subscribe(schedulePush),
    useWorkspaces.subscribe(schedulePush),
    useWatchlists.subscribe(schedulePush),
    useAlerts.subscribe(schedulePush),
    usePaper.subscribe(schedulePush),
    useNotifications.subscribe(schedulePush),
    useScreenerStore.subscribe(schedulePush),
    useChartStore.subscribe(schedulePush),
  ];

  return () => {
    unsubscribes.forEach((u) => u());
    started = false;
  };
}
