import { markDynamic, jsonOk, jsonErr } from "@/lib/api-helpers";
import { fmpConfigured, fmpProvider } from "@/lib/market-data/providers/fmp-provider";
import { demoEnabled } from "@/lib/market-data/fixtures";
import type { EconomicEvent } from "@/lib/market-data/types";

/**
 * Economic calendar.
 * - FMP_API_KEY configured → real calendar data.
 * - MARKET_DATA_DEMO=1 → clearly-labeled demo fixtures (offline dev only).
 * - Otherwise → honest "unavailable" payload; the UI shows setup guidance
 *   instead of inventing events.
 */
export async function GET(req: Request) {
  try {
    await markDynamic();
    const url = new URL(req.url);
    const now = new Date();
    const from = url.searchParams.get("from") ?? new Date(now.getTime() - 3 * 86400000).toISOString().slice(0, 10);
    const to = url.searchParams.get("to") ?? new Date(now.getTime() + 10 * 86400000).toISOString().slice(0, 10);

    if (fmpConfigured()) {
      const events = await fmpProvider.getEconomicCalendar(`${from}T00:00:00Z`, `${to}T23:59:59Z`);
      return jsonOk({ events, mode: "live" as const });
    }

    if (demoEnabled()) {
      return jsonOk({ events: demoCalendarEvents(from, to), mode: "demo" as const });
    }

    return jsonOk({
      events: [],
      mode: "unavailable" as const,
      message:
        "No economic-calendar provider configured. Set FMP_API_KEY (financialmodelingprep.com) in the server environment to enable real calendar data.",
    });
  } catch (err) {
    return jsonErr(err);
  }
}

/** Deterministic labeled fixtures for offline development only. */
function demoCalendarEvents(from: string, to: string): EconomicEvent[] {
  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  const day = 86400000;
  const fetchedAt = Date.now();
  const templates: Array<[string, string, string, "high" | "medium" | "low"]> = [
    ["US CPI YoY", "US", "Inflation", "high"],
    ["FOMC Interest Rate Decision", "US", "Central Banks", "high"],
    ["Nonfarm Payrolls", "US", "Employment", "high"],
    ["GDP QoQ Advance", "US", "Growth", "high"],
    ["ISM Manufacturing PMI", "US", "Surveys", "medium"],
    ["Retail Sales MoM", "US", "Consumers", "medium"],
    ["ECB Main Refinancing Rate", "DE", "Central Banks", "high"],
    ["Germany IFO Business Climate", "DE", "Surveys", "medium"],
    ["UK CPI YoY", "GB", "Inflation", "high"],
    ["China Manufacturing PMI", "CN", "Surveys", "medium"],
    ["Indonesia GDP YoY", "ID", "Growth", "medium"],
    ["Japan CPI YoY", "JP", "Inflation", "medium"],
  ];
  const events: EconomicEvent[] = [];
  let i = 0;
  for (let t = start; t <= end; t += day) {
    for (let k = 0; k < 3; k++) {
      const [title, country, category, importance] = templates[(i + k * 5) % templates.length];
      events.push({
        id: `demo:${t}:${title}`,
        title,
        country,
        category,
        importance,
        time: t + (8 + k * 4) * 3600000,
        actual: null,
        forecast: null,
        previous: null,
        provenance: { provider: "demo-fixtures", timestamp: fetchedAt, fetchedAt, status: "demo" },
      });
      i++;
    }
  }
  return events;
}
