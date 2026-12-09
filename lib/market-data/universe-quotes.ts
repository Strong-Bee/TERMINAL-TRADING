import { yahooProvider } from "./providers/yahoo-provider";
import { cachedFetch } from "./cache";
import { getHistorical } from "./registry";
import { mapLimit } from "./fetch";
import { rsi, sma } from "./indicators";
import type { Candle } from "./types";

/**
 * Server-side universe enrichment for screener & heatmap:
 * batched Yahoo v7 raw quotes + optional technicals computed from
 * cached daily history.
 */

export interface UniverseRow {
  symbol: string;
  name: string;
  sector?: string;
  exchange?: string;
  currency: string;
  price: number | null;
  changePercent: number | null;
  volume: number | null;
  avgVolume: number | null;
  marketCap: number | null;
  pe: number | null;
  pb: number | null;
  eps: number | null;
  dividendYield: number | null;
  week52High: number | null;
  week52Low: number | null;
  rsi14?: number | null;
  sma50?: number | null;
  sma200?: number | null;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export async function getUniverseRows(
  list: Array<{ symbol: string; name: string; sector: string }>,
): Promise<UniverseRow[]> {
  const symbols = list.map((l) => l.symbol);
  const { value } = await cachedFetch(
    `universe:raw:${symbols.length}:${symbols[0]}`,
    async () => yahooProvider.getRawQuotes(symbols),
    { ttlMs: 60_000, staleGraceMs: 15 * 60_000 },
  );
  const bySymbol = new Map(value.map((r) => [String(r.symbol), r]));
  return list.map((meta) => {
    const r = bySymbol.get(meta.symbol) ?? {};
    return {
      symbol: meta.symbol,
      name: (r.longName as string) || (r.shortName as string) || meta.name,
      sector: meta.sector,
      exchange: (r.fullExchangeName as string) ?? undefined,
      currency: (r.currency as string) ?? "USD",
      price: num(r.regularMarketPrice),
      changePercent: num(r.regularMarketChangePercent),
      volume: num(r.regularMarketVolume),
      avgVolume: num(r.averageDailyVolume3Month) ?? num(r.averageDailyVolume10Day),
      marketCap: num(r.marketCap),
      pe: num(r.trailingPE),
      pb: num(r.priceToBook),
      eps: num(r.epsTrailingTwelveMonths),
      dividendYield: num(r.dividendYield),
      week52High: num(r.fiftyTwoWeekHigh),
      week52Low: num(r.fiftyTwoWeekLow),
    } satisfies UniverseRow;
  });
}

/** RSI(14), SMA(50), SMA(200) from daily history — per-symbol cache, concurrency-limited. */
export async function attachTechnicals(rows: UniverseRow[]): Promise<UniverseRow[]> {
  return mapLimit(rows, 6, async (row) => {
    try {
      const { value: candles } = await cachedFetch<Candle[]>(
        `tech:daily:${row.symbol}`,
        () => getHistorical(row.symbol, "1d", 260),
        { ttlMs: 15 * 60_000, staleGraceMs: 24 * 60 * 60_000 },
      );
      if (candles.length < 15) return row;
      const closes = candles.map((c) => c.close);
      const rsiArr = rsi(closes, 14);
      const sma50Arr = sma(closes, 50);
      const sma200Arr = sma(closes, 200);
      const last = closes.length - 1;
      return { ...row, rsi14: rsiArr[last], sma50: sma50Arr[last], sma200: sma200Arr[last] };
    } catch {
      return row; // technicals are best-effort; row stays usable
    }
  });
}

/** Percent change over a trailing window (calendar days) from daily history. */
export async function timeframeChange(symbol: string, days: number): Promise<number | null> {
  try {
    const { value: candles } = await cachedFetch<Candle[]>(
      `tf:daily:${symbol}`,
      () => getHistorical(symbol, "1d", Math.max(days + 10, 40)),
      { ttlMs: 15 * 60_000, staleGraceMs: 24 * 60 * 60_000 },
    );
    if (candles.length < 2) return null;
    const nowSec = candles[candles.length - 1].time;
    const cutoff = nowSec - days * 86400;
    let base = candles[0];
    for (const c of candles) {
      if (c.time <= cutoff) base = c;
      else break;
    }
    const last = candles[candles.length - 1];
    if (!base || base.close === 0) return null;
    return ((last.close - base.close) / base.close) * 100;
  } catch {
    return null;
  }
}
