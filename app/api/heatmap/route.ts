import { markDynamic, jsonOk, jsonErr, optionalParam } from "@/lib/api-helpers";
import { cachedFetch } from "@/lib/market-data/cache";
import { coingeckoProvider } from "@/lib/market-data/providers/coingecko-provider";
import { getUniverseRows, timeframeChange } from "@/lib/market-data/universe-quotes";
import { mapLimit } from "@/lib/market-data/fetch";
import {
  GLOBAL_INDICES, IDX_STOCKS, SECTORS, US_LARGE_CAPS,
} from "@/lib/market-data/universe";
import type { HeatmapNode, HeatmapPayload } from "@/lib/market-data/types";

/**
 * Heatmap payload builder. Sizing weight = market cap (real, from provider);
 * color = percent change over the requested timeframe. 7d/30d for stocks are
 * computed from cached daily history (never fabricated).
 */

const UNIVERSES = new Set(["us-stocks", "idx-stocks", "crypto", "global-indices", "sectors"]);
const TIMEFRAMES = new Set(["1d", "7d", "30d"]);

export async function GET(req: Request) {
  try {
    await markDynamic();
    const url = new URL(req.url);
    const universe = optionalParam(url, "universe", "us-stocks");
    const timeframe = optionalParam(url, "timeframe", "1d");
    if (!UNIVERSES.has(universe) || !TIMEFRAMES.has(timeframe)) {
      return Response.json({ ok: false, error: "Invalid universe or timeframe" }, { status: 400 });
    }

    const { value } = await cachedFetch(
      `heatmap:${universe}:${timeframe}`,
      () => buildHeatmap(universe, timeframe as HeatmapPayload["timeframe"]),
      { ttlMs: timeframe === "1d" ? 3 * 60_000 : 15 * 60_000, staleGraceMs: 60 * 60_000 },
    );
    return jsonOk(value);
  } catch (err) {
    return jsonErr(err);
  }
}

async function buildHeatmap(universe: string, timeframe: HeatmapPayload["timeframe"]): Promise<HeatmapPayload> {
  const fetchedAt = Date.now();

  if (universe === "crypto") {
    const markets = await coingeckoProvider.getMarkets(1, 100);
    const nodes: HeatmapNode[] = markets.map((m) => ({
      symbol: m.symbol.toUpperCase(),
      name: m.name,
      group: "Cryptocurrency",
      marketCap: m.marketCap,
      changePercent:
        timeframe === "1d" ? m.changePercent24h : timeframe === "7d" ? (m.changePercent7d ?? null) : (m.changePercent30d ?? null),
      price: m.price,
      volume: m.volume24h,
    }));
    return {
      universe: "crypto",
      timeframe,
      nodes,
      provenance: { provider: "coingecko", timestamp: fetchedAt, fetchedAt, status: "live" },
    };
  }

  const list =
    universe === "idx-stocks" ? IDX_STOCKS
    : universe === "global-indices" ? GLOBAL_INDICES.map((g) => ({ symbol: g.symbol, name: g.name, sector: "Index" }))
    : universe === "sectors" ? SECTORS.map((s) => ({ symbol: s.etf, name: s.sector, sector: s.sector }))
    : US_LARGE_CAPS;

  const rows = await getUniverseRows(list);

  let nodes: HeatmapNode[];
  if (timeframe === "1d") {
    nodes = rows.map((r) => ({
      symbol: r.symbol,
      name: r.name,
      group: r.sector ?? "—",
      marketCap: r.marketCap,
      changePercent: r.changePercent,
      price: r.price,
      volume: r.volume,
    }));
  } else {
    const days = timeframe === "7d" ? 7 : 30;
    nodes = await mapLimit(rows, 6, async (r) => ({
      symbol: r.symbol,
      name: r.name,
      group: r.sector ?? "—",
      marketCap: r.marketCap,
      changePercent: await timeframeChange(r.symbol, days),
      price: r.price,
      volume: r.volume,
    }));
  }

  return {
    universe: universe as HeatmapPayload["universe"],
    timeframe,
    nodes,
    provenance: { provider: "yahoo", timestamp: fetchedAt, fetchedAt, status: "live" },
  };
}
