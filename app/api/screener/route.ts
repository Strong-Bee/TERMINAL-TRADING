import { markDynamic, jsonOk, jsonErr, optionalParam } from "@/lib/api-helpers";
import { coingeckoProvider } from "@/lib/market-data/providers/coingecko-provider";
import { getUniverseRows, attachTechnicals } from "@/lib/market-data/universe-quotes";
import { IDX_STOCKS, US_LARGE_CAPS } from "@/lib/market-data/universe";
import type { ScreenerRow } from "@/lib/market-data/types";

/**
 * Screener dataset endpoint: returns the full normalized universe;
 * filtering/sorting/presets run client-side for instant interaction.
 * `technicals=1` enriches stocks with RSI(14)/SMA(50)/SMA(200) from
 * cached daily history.
 */
export async function GET(req: Request) {
  try {
    await markDynamic();
    const url = new URL(req.url);
    const universe = optionalParam(url, "universe", "us-stocks");
    const technicals = optionalParam(url, "technicals", "0") === "1";

    if (universe === "crypto") {
      const markets = await coingeckoProvider.getMarkets(1, 250);
      const rows: ScreenerRow[] = markets.map((m) => ({
        symbol: m.symbol.toUpperCase(),
        name: m.name,
        assetClass: "crypto",
        exchange: "CoinGecko",
        price: m.price,
        changePercent: m.changePercent24h,
        volume: m.volume24h,
        marketCap: m.marketCap,
        fdv: m.fdv,
        circulatingSupply: m.circulatingSupply,
        provenance: m.provenance,
      }));
      return jsonOk({ universe, rows });
    }

    const list = universe === "idx-stocks" ? IDX_STOCKS : US_LARGE_CAPS;
    let rows = await getUniverseRows(list);
    if (technicals) rows = await attachTechnicals(rows);

    const screenerRows: ScreenerRow[] = rows.map((r) => ({
      symbol: r.symbol,
      name: r.name,
      assetClass: "stock",
      exchange: r.exchange,
      sector: r.sector,
      price: r.price,
      changePercent: r.changePercent,
      volume: r.volume,
      avgVolume: r.avgVolume,
      marketCap: r.marketCap,
      peRatio: r.pe,
      pbRatio: r.pb,
      eps: r.eps,
      dividendYield: r.dividendYield,
      rsi14: r.rsi14,
      sma50: r.sma50,
      sma200: r.sma200,
      high52w: r.week52High,
      low52w: r.week52Low,
      provenance: { provider: "yahoo", timestamp: Date.now(), fetchedAt: Date.now(), status: "live" },
    }));
    return jsonOk({ universe, rows: screenerRows });
  } catch (err) {
    return jsonErr(err);
  }
}
