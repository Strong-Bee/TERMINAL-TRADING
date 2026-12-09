import { fetchWithRetry } from "../fetch";
import { cachedFetch } from "../cache";
import { tracked, type MarketDataProvider } from "./base-provider";
import {
  ProviderError,
  type AssetClass,
  type Candle,
  type CandleInterval,
  type DepthLevel,
  type FundingRate,
  type OrderBookSnapshot,
  type Quote,
  type SearchHit,
  type Trade,
} from "../types";

const SPOT = "https://api.binance.com";
const FUTURES = "https://fapi.binance.com";
const PROVIDER = "binance";

const num = (v: string | number | null | undefined): number | null => {
  if (v == null) return null;
  const n = typeof v === "string" ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
};

interface Ticker24h {
  symbol: string;
  lastPrice: string;
  priceChange: string;
  priceChangePercent: string;
  openPrice: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
  quoteVolume: string;
  closeTime: number;
}

interface BookTicker {
  symbol: string;
  bidPrice: string;
  askPrice: string;
}

export class BinanceProvider implements MarketDataProvider {
  readonly id = PROVIDER;
  readonly label = "Binance (spot + USDⓈ-M futures)";
  readonly assetClasses: AssetClass[] = ["crypto"];
  readonly capabilities = {
    quotes: true,
    historical: true,
    orderBook: true,
    trades: true,
    search: true,
    websocket: true,
    derivatives: true,
  };

  private symbolSet: Set<string> | null = null;

  canHandle(symbol: string): boolean {
    return /^[A-Z0-9]{5,20}$/.test(symbol) && this.matchesKnownSymbol(symbol);
  }

  /** Synchronous routing uses the cached exchangeInfo symbol list when warm. */
  private matchesKnownSymbol(symbol: string): boolean {
    if (!this.symbolSet) return symbol.endsWith("USDT") || symbol.endsWith("BTC") || symbol.endsWith("USDC");
    return this.symbolSet.has(symbol);
  }

  private async loadSymbols(): Promise<Set<string>> {
    if (this.symbolSet) return this.symbolSet;
    const { value } = await cachedFetch(
      "binance:exchangeInfo",
      async () => {
        const res = await fetchWithRetry(`${SPOT}/api/v3/exchangeInfo?permissions=SPOT`, PROVIDER, {}, { timeoutMs: 15000 });
        const json = await res.json();
        const symbols = new Set<string>(
          (json.symbols as Array<{ symbol: string; status: string }>)
            .filter((s) => s.status === "TRADING")
            .map((s) => s.symbol),
        );
        return symbols;
      },
      { ttlMs: 6 * 60 * 60 * 1000 },
    );
    this.symbolSet = value;
    return value;
  }

  async search(query: string): Promise<SearchHit[]> {
    const q = query.toUpperCase().trim();
    if (!q) return [];
    const symbols = await this.loadSymbols();
    const hits: SearchHit[] = [];
    for (const sym of symbols) {
      if (sym.includes(q)) {
        hits.push({ symbol: sym, name: `${sym} · Binance`, assetClass: "crypto", exchange: "Binance", provider: PROVIDER });
        if (hits.length >= 15) break;
      }
    }
    return hits;
  }

  async getQuotes(symbols: string[]): Promise<Quote[]> {
    if (symbols.length === 0) return [];
    return tracked(PROVIDER, async () => {
      const encoded = encodeURIComponent(JSON.stringify(symbols));
      const [tickersRes, bookRes] = await Promise.all([
        fetchWithRetry(`${SPOT}/api/v3/ticker/24hr?symbols=${encoded}`, PROVIDER),
        fetchWithRetry(`${SPOT}/api/v3/ticker/bookTicker?symbols=${encoded}`, PROVIDER).catch(() => null),
      ]);
      const tickers = (await tickersRes.json()) as Ticker24h[];
      let books: BookTicker[] = [];
      if (bookRes?.ok) books = (await bookRes.json()) as BookTicker[];
      const bookMap = new Map(books.map((b) => [b.symbol, b]));
      const now = Date.now();

      return tickers.map((t) => {
        const price = num(t.lastPrice);
        const bid = num(bookMap.get(t.symbol)?.bidPrice);
        const ask = num(bookMap.get(t.symbol)?.askPrice);
        const high = num(t.highPrice);
        const low = num(t.lowPrice);
        return {
          symbol: t.symbol,
          price,
          change: num(t.priceChange),
          changePercent: num(t.priceChangePercent),
          open: num(t.openPrice),
          high,
          low,
          previousClose: price != null && num(t.priceChange) != null ? price - (num(t.priceChange) as number) : null,
          volume: num(t.volume),
          quoteVolume: num(t.quoteVolume),
          bid,
          ask,
          dayRange: high != null && low != null ? [low, high] : null,
          marketState: "open" as const, // crypto trades 24/7
          provenance: { provider: PROVIDER, timestamp: t.closeTime ?? now, fetchedAt: now, status: "live" as const },
        } satisfies Quote;
      });
    });
  }

  async getHistorical(symbol: string, interval: CandleInterval, limit = 500): Promise<Candle[]> {
    return tracked(PROVIDER, async () => {
      const res = await fetchWithRetry(
        `${SPOT}/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${Math.min(limit, 1000)}`,
        PROVIDER,
      );
      const raw = (await res.json()) as Array<[number, string, string, string, string, string, number]>;
      return raw.map((k) => ({
        time: Math.floor(k[0] / 1000),
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
        volume: parseFloat(k[5]),
      }));
    });
  }

  async getOrderBook(symbol: string, limit = 50): Promise<OrderBookSnapshot> {
    return tracked(PROVIDER, async () => {
      const depth = Math.min(Math.max(limit, 5), 100);
      const res = await fetchWithRetry(`${SPOT}/api/v3/depth?symbol=${symbol}&limit=${depth === 100 ? 100 : depth}`, PROVIDER);
      const json = (await res.json()) as { bids: [string, string][]; asks: [string, string][] };
      const now = Date.now();

      const build = (levels: [string, string][], dir: 1 | -1): DepthLevel[] => {
        let total = 0;
        return levels
          .map(([p, q]) => ({ price: parseFloat(p), quantity: parseFloat(q) }))
          .sort((a, b) => (a.price - b.price) * dir)
          .map((l) => {
            total += l.quantity;
            return { ...l, total };
          });
      };
      const bids = build(json.bids ?? [], -1); // bids: best (highest) first
      const asks = build(json.asks ?? [], 1); // asks: best (lowest) first
      const bid = bids[0]?.price ?? null;
      const ask = asks[0]?.price ?? null;
      const spread = bid != null && ask != null ? ask - bid : null;

      return {
        symbol,
        bids,
        asks,
        bid,
        ask,
        spread,
        spreadPercent: bid ? ((spread as number) / bid) * 100 : null,
        provenance: { provider: PROVIDER, timestamp: now, fetchedAt: now, status: "live" },
      };
    });
  }

  async getTrades(symbol: string, limit = 40): Promise<Trade[]> {
    return tracked(PROVIDER, async () => {
      const res = await fetchWithRetry(
        `${SPOT}/api/v3/aggTrades?symbol=${symbol}&limit=${Math.min(limit, 200)}`,
        PROVIDER,
      );
      const raw = (await res.json()) as Array<{ a: number; p: string; q: string; T: number; m: boolean }>;
      return raw
        .map((t) => ({
          symbol,
          id: String(t.a),
          price: parseFloat(t.p),
          quantity: parseFloat(t.q),
          side: (t.m ? "sell" : "buy") as "buy" | "sell",
          time: t.T,
          isBuyerMaker: t.m,
        }))
        .reverse(); // newest first
    });
  }

  /* ------------------------- derivatives (futures) ------------------------- */

  async getFundingData(symbols: string[]): Promise<FundingRate[]> {
    return tracked(PROVIDER, async () => {
      const results = await Promise.all(
        symbols.map(async (symbol) => {
          try {
            const [premRes, oiRes] = await Promise.all([
              fetchWithRetry(`${FUTURES}/fapi/v1/premiumIndex?symbol=${symbol}`, PROVIDER, {}, { retries: 1 }),
              fetchWithRetry(`${FUTURES}/fapi/v1/openInterest?symbol=${symbol}`, PROVIDER, {}, { retries: 1 }),
            ]);
            const prem = (await premRes.json()) as {
              markPrice: string;
              indexPrice: string;
              lastFundingRate: string;
              nextFundingTime: number;
            };
            const oi = (await oiRes.json()) as { openInterest: string };
            const now = Date.now();
            const mark = num(prem.markPrice);
            const oiQty = num(oi.openInterest);
            return {
              symbol,
              markPrice: mark,
              indexPrice: num(prem.indexPrice),
              fundingRate: num(prem.lastFundingRate),
              nextFundingTime: prem.nextFundingTime || null,
              openInterest: oiQty,
              openInterestValue: mark != null && oiQty != null ? mark * oiQty : null,
              provenance: { provider: PROVIDER, timestamp: now, fetchedAt: now, status: "live" },
            } as FundingRate;
          } catch (err) {
            if (err instanceof ProviderError && err.status === 400) return null; // no perp for symbol
            throw err;
          }
        }),
      );
      return results.filter((r): r is FundingRate => r != null);
    });
  }

  async getLongShortRatio(symbol: string): Promise<number | null> {
    return tracked(PROVIDER, async () => {
      const res = await fetchWithRetry(
        `${FUTURES}/futures/data/globalLongShortAccountRatio?symbol=${symbol}&period=1h&limit=1`,
        PROVIDER,
        {},
        { retries: 1 },
      );
      const json = (await res.json()) as Array<{ longShortRatio: string }>;
      return num(json[0]?.longShortRatio);
    });
  }
}

export const binanceProvider = new BinanceProvider();
