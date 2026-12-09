import type {
  ApiResult,
  Candle,
  CompanyProfile,
  CryptoGlobalData,
  CryptoMarket,
  EconomicEvent,
  FinancialStatements,
  FundingRate,
  HeatmapPayload,
  NewsArticle,
  OrderBookSnapshot,
  Quote,
  ScreenerRow,
  SearchHit,
  Trade,
} from "@/lib/market-data/types";

/**
 * Typed client for our /api proxy routes. All market data reaches the
 * browser through these endpoints — upstream keys stay server-side.
 */

async function get<T>(path: string, params?: Record<string, string | number | boolean | undefined>): Promise<T> {
  const url = new URL(path, window.location.origin);
  for (const [k, v] of Object.entries(params ?? {})) {
    if (v != null && v !== "") url.searchParams.set(k, String(v));
  }
  const res = await fetch(url.toString(), { headers: { Accept: "application/json" } });
  const body = (await res.json()) as ApiResult<T>;
  if (!body.ok) {
    throw new ApiClientError(body.error, res.status, body.code);
  }
  return body.data;
}

export class ApiClientError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = "ApiClientError";
  }
}

export interface ChartPayload {
  symbol: string;
  name: string;
  currency: string;
  interval: string;
  candles: Candle[];
  provenance: Quote["provenance"];
}

export interface DepthPayload {
  supported: boolean;
  reason?: string;
  book?: OrderBookSnapshot;
}

export interface TradesPayload {
  supported: boolean;
  reason?: string;
  trades: Trade[];
}

export interface ScreenerPayload {
  universe: string;
  rows: ScreenerRow[];
}

export interface CalendarPayload {
  events: EconomicEvent[];
  mode: "live" | "demo" | "unavailable";
  message?: string;
}

export interface StatementsPayload {
  statements: FinancialStatements;
  earnings: Array<{ date: string; epsEstimate: number | null; epsActual: number | null; surprisePercent: number | null }>;
}

export const api = {
  quotes: (symbols: string[]) => get<Quote[]>("/api/market/quote", { symbols: symbols.join(",") }),
  chart: (symbol: string, interval: string, limit = 500) =>
    get<ChartPayload>("/api/market/chart", { symbol, interval, limit }),
  search: (q: string) => get<SearchHit[]>("/api/market/search", { q }),
  cryptoMarkets: (page = 1, perPage = 100) => get<CryptoMarket[]>("/api/crypto/markets", { page, perPage }),
  cryptoGlobal: () => get<CryptoGlobalData>("/api/crypto/global"),
  depth: (symbol: string, limit = 50) => get<DepthPayload>("/api/crypto/depth", { symbol, limit }),
  trades: (symbol: string, limit = 40) => get<TradesPayload>("/api/crypto/trades", { symbol, limit }),
  funding: (symbols?: string[]) => get<FundingRate[]>("/api/derivatives/funding", { symbols: symbols?.join(",") }),
  news: (opts: { limit?: number; category?: string; q?: string; symbol?: string } = {}) =>
    get<NewsArticle[]>("/api/news", opts),
  calendar: (from?: string, to?: string) => get<CalendarPayload>("/api/calendar", { from, to }),
  heatmap: (universe: string, timeframe: string) => get<HeatmapPayload>("/api/heatmap", { universe, timeframe }),
  screener: (universe: string, technicals = false) =>
    get<ScreenerPayload>("/api/screener", { universe, technicals: technicals ? 1 : 0 }),
  profile: (symbol: string) => get<CompanyProfile>("/api/research/profile", { symbol }),
  statements: (symbol: string) => get<StatementsPayload>("/api/research/statements", { symbol }),
};
