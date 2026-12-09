/**
 * Normalized market-data types shared across providers, API routes and UI.
 * Every quote carries provenance metadata so the UI can honestly label
 * LIVE / DELAYED / POLLING / DEMO data (never pass fixtures off as live).
 */

export type AssetClass = "stock" | "etf" | "index" | "crypto" | "forex" | "commodity" | "bond" | "future";

export type DataSourceStatus = "live" | "delayed" | "cached" | "demo" | "unavailable";

export interface DataProvenance {
  /** Provider id, e.g. "binance" | "coingecko" | "yahoo" | "demo" */
  provider: string;
  /** Unix ms of the data point at the source (not fetch time). */
  timestamp: number;
  /** Unix ms when our server retrieved it. */
  fetchedAt: number;
  status: DataSourceStatus;
  /** True when the provider itself reports a delayed feed. */
  isDelayed?: boolean;
}

export interface InstrumentInfo {
  /** Canonical terminal symbol, e.g. "BTCUSDT", "AAPL", "^GSPC", "EURUSD=X", "GC=F" */
  symbol: string;
  name: string;
  assetClass: AssetClass;
  exchange?: string;
  currency: string;
  /** Provider-specific symbol used for fetching, when different. */
  providerSymbol?: string;
  provider?: string;
}

export interface Quote {
  symbol: string;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  previousClose: number | null;
  volume: number | null;
  /** Base/quote volume for crypto; turnover where reported. */
  quoteVolume?: number | null;
  bid?: number | null;
  ask?: number | null;
  dayRange?: [number, number] | null;
  marketCap?: number | null;
  /** Session state at the venue, where known. */
  marketState?: "open" | "closed" | "pre" | "post" | "halted";
  provenance: DataProvenance;
}

export type CandleInterval =
  | "1m" | "3m" | "5m" | "15m" | "30m"
  | "1h" | "2h" | "4h" | "6h" | "8h" | "12h"
  | "1d" | "1w" | "1M";

export interface Candle {
  time: number; // unix seconds (lightweight-charts UTCTimestamp)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
}

export interface HistoricalData {
  symbol: string;
  interval: CandleInterval;
  candles: Candle[];
  provenance: DataProvenance;
}

export interface DepthLevel {
  price: number;
  quantity: number;
  /** cumulative quantity up to and including this level */
  total: number;
}

export interface OrderBookSnapshot {
  symbol: string;
  bids: DepthLevel[];
  asks: DepthLevel[];
  /** Best bid / best ask / spread, computed by the normalizer. */
  bid: number | null;
  ask: number | null;
  spread: number | null;
  spreadPercent: number | null;
  provenance: DataProvenance;
}

export interface Trade {
  symbol: string;
  id: string;
  price: number;
  quantity: number;
  side: "buy" | "sell";
  time: number; // unix ms
  isBuyerMaker: boolean;
}

export interface SearchHit {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  exchange?: string;
  provider: string;
}

/* ------------------------------- crypto ------------------------------- */

export interface CryptoMarket {
  id: string;
  symbol: string; // lowercase, e.g. "btc"
  name: string;
  price: number | null;
  changePercent24h: number | null;
  changePercent7d?: number | null;
  changePercent30d?: number | null;
  marketCap: number | null;
  marketCapRank: number | null;
  volume24h: number | null;
  circulatingSupply: number | null;
  totalSupply: number | null;
  fdv: number | null;
  high24h: number | null;
  low24h: number | null;
  provenance: DataProvenance;
}

export interface CryptoGlobalData {
  totalMarketCap: number;
  totalVolume24h: number;
  btcDominance: number;
  ethDominance: number;
  marketCapChange24h: number;
  activeCryptocurrencies: number;
  fearGreedValue: number | null;
  fearGreedLabel: string | null;
  provenance: DataProvenance;
}

export interface FundingRate {
  symbol: string;
  markPrice: number | null;
  indexPrice: number | null;
  fundingRate: number | null;
  nextFundingTime: number | null;
  openInterest: number | null;
  openInterestValue: number | null;
  longShortRatio?: number | null;
  provenance: DataProvenance;
}

export interface LiquidationEvent {
  symbol: string;
  side: "long" | "short";
  price: number;
  quantity: number;
  time: number;
}

/* ------------------------------- news -------------------------------- */

export type NewsCategory = "markets" | "crypto" | "economy" | "company" | "commodities" | "forex";

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  source: string;
  url: string;
  publishedAt: number; // unix ms
  category: NewsCategory;
  symbols: string[];
  imageUrl?: string | null;
  provenance: DataProvenance;
}

/* --------------------------- economic calendar ------------------------ */

export type EventImportance = "low" | "medium" | "high";

export interface EconomicEvent {
  id: string;
  title: string;
  country: string; // ISO code
  currency?: string;
  category: string;
  importance: EventImportance;
  time: number; // unix ms
  actual?: number | null;
  forecast?: number | null;
  previous?: number | null;
  unit?: string;
  provenance: DataProvenance;
}

/* ------------------------------- research ----------------------------- */

export interface CompanyProfile {
  symbol: string;
  name: string;
  description: string;
  sector?: string;
  industry?: string;
  country?: string;
  website?: string;
  employees?: number;
  exchange?: string;
  ipoDate?: string;
  metrics: {
    marketCap?: number | null;
    peRatio?: number | null;
    forwardPe?: number | null;
    pbRatio?: number | null;
    eps?: number | null;
    dividendYield?: number | null;
    beta?: number | null;
    revenueTtm?: number | null;
    grossMargin?: number | null;
    operatingMargin?: number | null;
    profitMargin?: number | null;
    returnOnEquity?: number | null;
    debtToEquity?: number | null;
    currentRatio?: number | null;
    freeCashFlow?: number | null;
    revenueGrowth?: number | null;
    earningsGrowth?: number | null;
    targetPrice?: number | null;
    recommendation?: string | null;
    week52High?: number | null;
    week52Low?: number | null;
    avgVolume?: number | null;
    sharesOutstanding?: number | null;
    bookValue?: number | null;
  };
  provenance: DataProvenance;
}

export interface FinancialStatementRow {
  period: string; // e.g. "2024-12-31" or "TTM"
  values: Record<string, number | null>;
}

export interface FinancialStatements {
  symbol: string;
  incomeStatement: { columns: string[]; rows: Record<string, Array<number | null>> };
  balanceSheet: { columns: string[]; rows: Record<string, Array<number | null>> };
  cashFlow: { columns: string[]; rows: Record<string, Array<number | null>> };
  provenance: DataProvenance;
}

export interface EarningsEntry {
  date: string;
  epsEstimate: number | null;
  epsActual: number | null;
  surprisePercent: number | null;
}

/* ------------------------------- screener ----------------------------- */

export type ScreenerUniverse = "us-stocks" | "idx-stocks" | "crypto";

export interface ScreenerRow {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  exchange?: string;
  sector?: string;
  price: number | null;
  changePercent: number | null;
  volume: number | null;
  avgVolume?: number | null;
  marketCap: number | null;
  peRatio?: number | null;
  pbRatio?: number | null;
  eps?: number | null;
  dividendYield?: number | null;
  rsi14?: number | null;
  sma50?: number | null;
  sma200?: number | null;
  high52w?: number | null;
  low52w?: number | null;
  fdv?: number | null;
  circulatingSupply?: number | null;
  provenance: DataProvenance;
}

/* ------------------------------- heatmap ------------------------------ */

export interface HeatmapNode {
  symbol: string;
  name: string;
  group: string; // sector / category / exchange
  marketCap: number | null; // sizing weight
  changePercent: number | null; // color
  price?: number | null;
  volume?: number | null;
}

export interface HeatmapPayload {
  universe: ScreenerUniverse | "global-indices" | "sectors";
  timeframe: "1d" | "7d" | "30d";
  nodes: HeatmapNode[];
  provenance: DataProvenance;
}

/* ----------------------------- market status --------------------------- */

export interface MarketSession {
  name: string; // e.g. "NYSE", "NASDAQ", "LSE", "IDX", "Binance (24/7)"
  timezone: string;
  state: "open" | "closed" | "pre" | "post";
  /** 0..1 progress through the current state window, when computable */
  progress?: number;
  nextEvent?: string; // e.g. "Opens in 2h 14m"
}

/* ----------------------------- API envelopes --------------------------- */

export interface ApiOk<T> {
  ok: true;
  data: T;
}
export interface ApiErr {
  ok: false;
  error: string;
  code?: string;
  /** HTTP status suggested for the client */
  status?: number;
}
export type ApiResult<T> = ApiOk<T> | ApiErr;

/** Provider error with retry classification. */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly provider: string,
    readonly status?: number,
    readonly retryable: boolean = false,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
