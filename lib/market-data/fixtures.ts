/**
 * Development fixtures — ONLY served when MARKET_DATA_DEMO=1 is set in the
 * server environment (offline development without upstream access).
 * Every fixture payload is stamped status:"demo" and the UI renders a
 * persistent DEMO badge. Fixtures are NEVER presented as live data.
 */

import type { Candle, CandleInterval, Quote } from "./types";

export function demoEnabled(): boolean {
  return process.env.MARKET_DATA_DEMO === "1";
}

const FIXTURE_QUOTES: Record<string, { price: number; changePct: number; name: string }> = {
  "^GSPC": { price: 6022.4, changePct: 0.42, name: "S&P 500" },
  "^IXIC": { price: 19649.95, changePct: 0.68, name: "Nasdaq Composite" },
  "^DJI": { price: 44458.3, changePct: -0.15, name: "Dow Jones" },
  "^RUT": { price: 2380.2, changePct: 0.31, name: "Russell 2000" },
  "^JKSE": { price: 7180.5, changePct: 0.52, name: "IDX Composite" },
  AAPL: { price: 241.3, changePct: 0.9, name: "Apple" },
  MSFT: { price: 428.5, changePct: 0.3, name: "Microsoft" },
  NVDA: { price: 141.2, changePct: 2.1, name: "NVIDIA" },
  BTCUSDT: { price: 96400, changePct: 1.4, name: "Bitcoin" },
  ETHUSDT: { price: 3620, changePct: -0.8, name: "Ethereum" },
};

export function demoQuote(symbol: string): Quote {
  const fx = FIXTURE_QUOTES[symbol] ?? { price: 100, changePct: 0, name: symbol };
  const now = Date.now();
  const change = fx.price * (fx.changePct / 100);
  return {
    symbol,
    price: fx.price,
    change,
    changePercent: fx.changePct,
    open: fx.price - change * 0.4,
    high: fx.price * 1.006,
    low: fx.price * 0.994,
    previousClose: fx.price - change,
    volume: 12_345_678,
    marketState: "closed",
    provenance: { provider: "demo-fixtures", timestamp: now, fetchedAt: now, status: "demo" },
  };
}

export function demoQuotes(symbols: string[]): Quote[] {
  return symbols.map(demoQuote);
}

/** Deterministic pseudo-random walk so charts look plausible offline. */
export function demoCandles(symbol: string, interval: CandleInterval, limit: number): Candle[] {
  const seed = Array.from(symbol).reduce((a, c) => a + c.charCodeAt(0), 0);
  const rnd = mulberry32(seed);
  const base = FIXTURE_QUOTES[symbol]?.price ?? 100;
  const stepSec = intervalSeconds(interval);
  const now = Math.floor(Date.now() / 1000);
  const start = now - limit * stepSec;
  const out: Candle[] = [];
  let price = base * (0.85 + rnd() * 0.1);
  for (let i = 0; i < limit; i++) {
    const drift = (base - price) * 0.002;
    const shock = (rnd() - 0.48) * base * 0.012;
    const open = price;
    const close = Math.max(base * 0.5, open + drift + shock);
    const high = Math.max(open, close) * (1 + rnd() * 0.004);
    const low = Math.min(open, close) * (1 - rnd() * 0.004);
    out.push({ time: start + i * stepSec, open, high, low, close, volume: Math.round(1e6 * (0.5 + rnd())) });
    price = close;
  }
  return out;
}

export function intervalSeconds(interval: CandleInterval): number {
  const map: Record<CandleInterval, number> = {
    "1m": 60, "3m": 180, "5m": 300, "15m": 900, "30m": 1800,
    "1h": 3600, "2h": 7200, "4h": 14400, "6h": 21600, "8h": 28800, "12h": 43200,
    "1d": 86400, "1w": 604800, "1M": 2592000,
  };
  return map[interval];
}

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
