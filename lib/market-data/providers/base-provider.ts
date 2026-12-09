import type {
  AssetClass,
  Candle,
  CandleInterval,
  NewsArticle,
  OrderBookSnapshot,
  Quote,
  SearchHit,
  Trade,
} from "../types";

/**
 * Provider capability contract. Concrete providers implement the subset of
 * asset classes / endpoints they actually support; the registry routes
 * symbols accordingly. Optional capabilities are declared via `supports`
 * so the UI can hide unavailable features instead of showing dead controls.
 */
export interface ProviderCapabilities {
  quotes: boolean;
  historical: boolean;
  orderBook: boolean;
  trades: boolean;
  search: boolean;
  websocket: boolean;
  news?: boolean;
  screener?: boolean;
  calendar?: boolean;
  fundamentals?: boolean;
  derivatives?: boolean;
}

export interface MarketDataProvider {
  readonly id: string;
  readonly label: string;
  readonly assetClasses: AssetClass[];
  readonly capabilities: ProviderCapabilities;
  /** Cheap, synchronous routing check for a canonical symbol. */
  canHandle(symbol: string): boolean;
  getQuotes(symbols: string[]): Promise<Quote[]>;
  getHistorical(symbol: string, interval: CandleInterval, limit: number): Promise<Candle[]>;
  getOrderBook?(symbol: string, limit?: number): Promise<OrderBookSnapshot>;
  getTrades?(symbol: string, limit?: number): Promise<Trade[]>;
  search?(query: string): Promise<SearchHit[]>;
}

export interface NewsProvider {
  readonly id: string;
  getNews(limit?: number): Promise<NewsArticle[]>;
}

/* ------------------------------------------------------------------ */
/* Provider health monitoring                                          */
/* ------------------------------------------------------------------ */

export interface ProviderHealthState {
  provider: string;
  requests: number;
  failures: number;
  lastOkAt: number | null;
  lastError: string | null;
  lastErrorAt: number | null;
  avgLatencyMs: number | null;
  configured: boolean;
}

class HealthMonitor {
  private states = new Map<string, ProviderHealthState & { latencySum: number }>();

  private state(provider: string) {
    let s = this.states.get(provider);
    if (!s) {
      s = {
        provider,
        requests: 0,
        failures: 0,
        lastOkAt: null,
        lastError: null,
        lastErrorAt: null,
        avgLatencyMs: null,
        configured: true,
        latencySum: 0,
      };
      this.states.set(provider, s);
    }
    return s;
  }

  recordStart(provider: string): number {
    const s = this.state(provider);
    s.requests += 1;
    return Date.now();
  }

  recordSuccess(provider: string, startedAt: number): void {
    const s = this.state(provider);
    const latency = Date.now() - startedAt;
    const okCount = s.requests - s.failures;
    s.latencySum += latency;
    s.avgLatencyMs = okCount > 0 ? Math.round(s.latencySum / okCount) : latency;
    s.lastOkAt = Date.now();
  }

  recordFailure(provider: string, message: string): void {
    const s = this.state(provider);
    s.failures += 1;
    s.lastError = message.slice(0, 300);
    s.lastErrorAt = Date.now();
  }

  setConfigured(provider: string, configured: boolean): void {
    this.state(provider).configured = configured;
  }

  snapshot(): ProviderHealthState[] {
    return Array.from(this.states.values()).map(({ latencySum: _drop, ...rest }) => rest);
  }
}

export const healthMonitor = new HealthMonitor();

/** Wrap a provider call with health tracking. */
export async function tracked<T>(provider: string, fn: () => Promise<T>): Promise<T> {
  const started = healthMonitor.recordStart(provider);
  try {
    const result = await fn();
    healthMonitor.recordSuccess(provider, started);
    return result;
  } catch (err) {
    healthMonitor.recordFailure(provider, (err as Error)?.message ?? String(err));
    throw err;
  }
}
