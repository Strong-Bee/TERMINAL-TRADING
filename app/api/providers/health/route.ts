import { markDynamic, jsonOk } from "@/lib/api-helpers";
import { healthMonitor } from "@/lib/market-data/providers/base-provider";
import { fmpConfigured } from "@/lib/market-data/providers/fmp-provider";
import { demoEnabled } from "@/lib/market-data/fixtures";
import { getSessions, getFxSessions, forexFloorOpen } from "@/lib/market-data/sessions";
import { cacheSize } from "@/lib/market-data/cache";
import { dbHealth } from "@/lib/db";

/** Provider health + configuration state for the Settings → Data Providers panel. */
export async function GET() {
  await markDynamic();
  healthMonitor.setConfigured("fmp", fmpConfigured());
  healthMonitor.setConfigured("demo-fixtures", demoEnabled());
  let database: { ok: boolean; path: string; sizeBytes: number | null; userCount: number } | { ok: false; error: string };
  try {
    database = dbHealth();
  } catch (err) {
    database = { ok: false, error: (err as Error).message };
  }
  const now = new Date();
  return jsonOk({
    providers: healthMonitor.snapshot(),
    optionalKeys: {
      fmp: fmpConfigured(),
      twelveData: Boolean(process.env.TWELVE_DATA_API_KEY),
      alphaVantage: Boolean(process.env.ALPHA_VANTAGE_API_KEY),
    },
    database,
    demoMode: demoEnabled(),
    cacheEntries: cacheSize(),
    sessions: getSessions(now),
    fxSessions: getFxSessions(now),
    forexFloorOpen: forexFloorOpen(now),
    serverTime: now.toISOString(),
  });
}
