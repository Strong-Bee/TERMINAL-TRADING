import { markDynamic, jsonOk, jsonErr, requiredParam, optionalParam } from "@/lib/api-helpers";
import { getHistorical, getProviderFor } from "@/lib/market-data/registry";
import { demoEnabled, demoCandles } from "@/lib/market-data/fixtures";
import type { CandleInterval } from "@/lib/market-data/types";
import { describeSymbol } from "@/lib/market-data/universe";

const VALID_INTERVALS = new Set<string>([
  "1m", "3m", "5m", "15m", "30m", "1h", "2h", "4h", "6h", "8h", "12h", "1d", "1w", "1M",
]);

export async function GET(req: Request) {
  try {
    await markDynamic();
    const url = new URL(req.url);
    const symbol = requiredParam(url, "symbol").toUpperCase();
    const interval = optionalParam(url, "interval", "1d");
    if (!VALID_INTERVALS.has(interval)) {
      return Response.json({ ok: false, error: `Invalid interval: ${interval}` }, { status: 400 });
    }
    const limit = Math.min(Math.max(parseInt(optionalParam(url, "limit", "500"), 10) || 500, 10), 1000);

    try {
      const candles = await getHistorical(symbol, interval as CandleInterval, limit);
      const now = Date.now();
      const desc = describeSymbol(symbol);
      return jsonOk({
        symbol,
        name: desc.name,
        currency: desc.currency,
        interval,
        candles,
        provenance: {
          provider: getProviderFor(symbol).id,
          timestamp: candles.length > 0 ? candles[candles.length - 1].time * 1000 : now,
          fetchedAt: now,
          status: candles.length > 0 ? ("live" as const) : ("unavailable" as const),
        },
      });
    } catch (err) {
      if (demoEnabled()) {
        const now = Date.now();
        return jsonOk({
          symbol,
          name: symbol,
          currency: "USD",
          interval,
          candles: demoCandles(symbol, interval as CandleInterval, limit),
          provenance: { provider: "demo-fixtures", timestamp: now, fetchedAt: now, status: "demo" as const },
        });
      }
      throw err;
    }
  } catch (err) {
    return jsonErr(err);
  }
}
