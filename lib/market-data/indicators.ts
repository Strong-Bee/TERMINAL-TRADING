/**
 * Technical indicator library — pure functions over normalized candles.
 * Shared by chart overlays and the alert/screener engines.
 * All functions return arrays aligned to the input (null where undefined).
 */

import type { Candle } from "./types";

type Num = number | null;

export function sma(values: number[], period: number): Num[] {
  const out: Num[] = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function ema(values: number[], period: number): Num[] {
  const out: Num[] = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function rsi(values: number[], period = 14): Num[] {
  const out: Num[] = new Array(values.length).fill(null);
  if (values.length <= period) return out;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss -= diff;
  }
  avgGain /= period;
  avgLoss /= period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(diff, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-diff, 0)) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export interface MacdResult {
  macd: Num[];
  signal: Num[];
  histogram: Num[];
}

export function macd(values: number[], fast = 12, slow = 26, signalPeriod = 9): MacdResult {
  const emaFast = ema(values, fast);
  const emaSlow = ema(values, slow);
  const macdLine: Num[] = values.map((_, i) =>
    emaFast[i] != null && emaSlow[i] != null ? (emaFast[i] as number) - (emaSlow[i] as number) : null,
  );
  // signal = EMA of defined macd values, re-aligned
  const defined = macdLine.filter((v): v is number => v != null);
  const signalDefined = ema(defined, signalPeriod);
  const signal: Num[] = new Array(values.length).fill(null);
  let di = 0;
  for (let i = 0; i < values.length; i++) {
    if (macdLine[i] != null) {
      signal[i] = signalDefined[di];
      di++;
    }
  }
  const histogram: Num[] = values.map((_, i) =>
    macdLine[i] != null && signal[i] != null ? (macdLine[i] as number) - (signal[i] as number) : null,
  );
  return { macd: macdLine, signal, histogram };
}

export interface BollingerResult {
  middle: Num[];
  upper: Num[];
  lower: Num[];
}

export function bollingerBands(values: number[], period = 20, mult = 2): BollingerResult {
  const middle = sma(values, period);
  const upper: Num[] = new Array(values.length).fill(null);
  const lower: Num[] = new Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i++) {
    const slice = values.slice(i - period + 1, i + 1);
    const mean = middle[i] as number;
    const variance = slice.reduce((s, v) => s + (v - mean) ** 2, 0) / period;
    const std = Math.sqrt(variance);
    upper[i] = mean + mult * std;
    lower[i] = mean - mult * std;
  }
  return { middle, upper, lower };
}

/** True Range uses candle high/low/prevClose. */
export function trueRange(candles: Candle[]): number[] {
  return candles.map((c, i) => {
    if (i === 0) return c.high - c.low;
    const prevClose = candles[i - 1].close;
    return Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose));
  });
}

export function atr(candles: Candle[], period = 14): Num[] {
  const tr = trueRange(candles);
  const out: Num[] = new Array(candles.length).fill(null);
  if (candles.length < period) return out;
  let prev = tr.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < candles.length; i++) {
    prev = (prev * (period - 1) + tr[i]) / period;
    out[i] = prev;
  }
  return out;
}

export interface StochResult {
  k: Num[];
  d: Num[];
}

export function stochastic(candles: Candle[], kPeriod = 14, dPeriod = 3): StochResult {
  const k: Num[] = new Array(candles.length).fill(null);
  for (let i = kPeriod - 1; i < candles.length; i++) {
    const slice = candles.slice(i - kPeriod + 1, i + 1);
    const high = Math.max(...slice.map((c) => c.high));
    const low = Math.min(...slice.map((c) => c.low));
    k[i] = high === low ? 50 : ((candles[i].close - low) / (high - low)) * 100;
  }
  const kValues = k.map((v) => v ?? 0);
  const d = sma(kValues, dPeriod).map((v, i) => (k[i] == null ? null : v));
  return { k, d };
}

/** Session-anchored VWAP approximation: anchored to the start of each UTC day. */
export function vwap(candles: Candle[]): Num[] {
  const out: Num[] = new Array(candles.length).fill(null);
  let cumPV = 0;
  let cumV = 0;
  let currentDay = -1;
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const day = Math.floor((c.time * 1000) / 86_400_000);
    if (day !== currentDay) {
      cumPV = 0;
      cumV = 0;
      currentDay = day;
    }
    const vol = c.volume ?? 0;
    const typical = (c.high + c.low + c.close) / 3;
    cumPV += typical * vol;
    cumV += vol;
    out[i] = cumV > 0 ? cumPV / cumV : null;
  }
  return out;
}

/** Heikin Ashi transform of OHLC candles. */
export function heikinAshi(candles: Candle[]): Candle[] {
  const out: Candle[] = [];
  let prevOpen: number | null = null;
  let prevClose: number | null = null;
  for (const c of candles) {
    const close: number = (c.open + c.high + c.low + c.close) / 4;
    const open: number = prevOpen == null || prevClose == null ? (c.open + c.close) / 2 : (prevOpen + prevClose) / 2;
    const high = Math.max(c.high, open, close);
    const low = Math.min(c.low, open, close);
    out.push({ time: c.time, open, high, low, close, volume: c.volume });
    prevOpen = open;
    prevClose = close;
  }
  return out;
}

/** Simple historical volatility (annualized %, daily returns, given period). */
export function historicalVolatility(values: number[], period = 30, annualization = 252): Num {
  if (values.length < period + 1) return null;
  const returns: number[] = [];
  for (let i = values.length - period; i < values.length; i++) {
    if (values[i - 1] > 0) returns.push(Math.log(values[i] / values[i - 1]));
  }
  if (returns.length < 2) return null;
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1);
  return Math.sqrt(variance * annualization) * 100;
}

/* ------------------------- Black–Scholes / Greeks ------------------------- */

function normCdf(x: number): number {
  // Abramowitz-Stegun approximation
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp((-x * x) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}

export interface BlackScholesInput {
  spot: number;
  strike: number;
  yearsToExpiry: number;
  riskFreeRate: number; // decimal, e.g. 0.045
  volatility: number; // decimal, e.g. 0.35
  type: "call" | "put";
}

export interface Greeks {
  price: number;
  delta: number;
  gamma: number;
  theta: number; // per day
  vega: number; // per 1% vol
  rho: number;
}

export function blackScholes(inp: BlackScholesInput): Greeks | null {
  const { spot, strike, yearsToExpiry: T, riskFreeRate: r, volatility: v, type } = inp;
  if (T <= 0 || v <= 0 || spot <= 0 || strike <= 0) return null;
  const d1 = (Math.log(spot / strike) + (r + (v * v) / 2) * T) / (v * Math.sqrt(T));
  const d2 = d1 - v * Math.sqrt(T);
  const pdf = (x: number) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI);
  if (type === "call") {
    return {
      price: spot * normCdf(d1) - strike * Math.exp(-r * T) * normCdf(d2),
      delta: normCdf(d1),
      gamma: pdf(d1) / (spot * v * Math.sqrt(T)),
      theta: (-(spot * pdf(d1) * v) / (2 * Math.sqrt(T)) - r * strike * Math.exp(-r * T) * normCdf(d2)) / 365,
      vega: (spot * Math.sqrt(T) * pdf(d1)) / 100,
      rho: (strike * T * Math.exp(-r * T) * normCdf(d2)) / 100,
    };
  }
  return {
    price: strike * Math.exp(-r * T) * normCdf(-d2) - spot * normCdf(-d1),
    delta: normCdf(d1) - 1,
    gamma: pdf(d1) / (spot * v * Math.sqrt(T)),
    theta: (-(spot * pdf(d1) * v) / (2 * Math.sqrt(T)) + r * strike * Math.exp(-r * T) * normCdf(-d2)) / 365,
    vega: (spot * Math.sqrt(T) * pdf(d1)) / 100,
    rho: (-strike * T * Math.exp(-r * T) * normCdf(-d2)) / 100,
  };
}

/** Implied volatility solver (bisection) — returns decimal vol or null. */
export function impliedVolatility(
  marketPrice: number,
  inp: Omit<BlackScholesInput, "volatility">,
): number | null {
  let lo = 0.001;
  let hi = 5;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const g = blackScholes({ ...inp, volatility: mid });
    if (!g) return null;
    if (g.price > marketPrice) hi = mid;
    else lo = mid;
  }
  const final = blackScholes({ ...inp, volatility: (lo + hi) / 2 });
  return final && Math.abs(final.price - marketPrice) < marketPrice * 0.02 ? (lo + hi) / 2 : null;
}
