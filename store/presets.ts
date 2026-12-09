"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uid } from "@/lib/utils";
import type { ScreenerUniverse } from "@/lib/market-data/types";
import type { CandleInterval } from "@/lib/market-data/types";

/* ---------------------------- screener presets ---------------------------- */

export type ScreenerField =
  | "marketCap" | "price" | "volume" | "avgVolume" | "changePercent"
  | "peRatio" | "pbRatio" | "eps" | "dividendYield"
  | "rsi14" | "fdv" | "circulatingSupply";

export interface ScreenerFilter {
  id: string;
  field: ScreenerField;
  op: "min" | "max";
  value: number;
}

export interface ScreenerPreset {
  id: string;
  name: string;
  universe: ScreenerUniverse;
  filters: ScreenerFilter[];
  sectors: string[]; // empty = all
  sortBy: string;
  sortDir: "asc" | "desc";
  createdAt: number;
}

interface ScreenerState {
  presets: ScreenerPreset[];
  savePreset: (p: Omit<ScreenerPreset, "id" | "createdAt">) => string;
  updatePreset: (id: string, patch: Partial<ScreenerPreset>) => void;
  removePreset: (id: string) => void;
}

export const useScreenerStore = create<ScreenerState>()(
  persist(
    (set) => ({
      presets: [],
      savePreset: (p) => {
        const id = uid("scr");
        set((s) => ({ presets: [...s.presets, { ...p, id, createdAt: Date.now() }] }));
        return id;
      },
      updatePreset: (id, patch) =>
        set((s) => ({ presets: s.presets.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      removePreset: (id) => set((s) => ({ presets: s.presets.filter((p) => p.id !== id) })),
    }),
    { name: "tt-screener-presets" },
  ),
);

/* --------------------------- chart configurations -------------------------- */

export type ChartType = "candlestick" | "heikin-ashi" | "line" | "area" | "bar";

export type IndicatorId =
  | "sma20" | "sma50" | "sma200" | "ema9" | "ema21" | "ema50"
  | "vwap" | "bb" | "rsi" | "macd" | "atr" | "stoch" | "volume";

export type DrawingTool = "none" | "crosshair-line" | "trendline" | "horizontal" | "fib";

export interface ChartConfig {
  chartType: ChartType;
  interval: CandleInterval;
  indicators: IndicatorId[];
  drawings: Drawing[];
}

export interface Drawing {
  id: string;
  tool: "trendline" | "horizontal" | "fib";
  /** trendline: two points; horizontal: p1.time ignored; fib: p1 high, p2 low */
  p1: { time: number; price: number };
  p2?: { time: number; price: number };
  color?: string;
}

interface ChartState {
  /** per-symbol last-used config (fast restore) */
  lastBySymbol: Record<string, Partial<ChartConfig>>;
  /** named saved configurations */
  saved: Array<{ id: string; name: string; config: ChartConfig; createdAt: number }>;
  remember: (symbol: string, patch: Partial<ChartConfig>) => void;
  saveConfig: (name: string, config: ChartConfig) => string;
  removeConfig: (id: string) => void;
}

export const DEFAULT_CHART_CONFIG: ChartConfig = {
  chartType: "candlestick",
  interval: "1d",
  indicators: ["volume"],
  drawings: [],
};

export const useChartStore = create<ChartState>()(
  persist(
    (set) => ({
      lastBySymbol: {},
      saved: [],
      remember: (symbol, patch) =>
        set((s) => ({ lastBySymbol: { ...s.lastBySymbol, [symbol]: { ...s.lastBySymbol[symbol], ...patch } } })),
      saveConfig: (name, config) => {
        const id = uid("cfg");
        set((s) => ({ saved: [...s.saved, { id, name, config, createdAt: Date.now() }] }));
        return id;
      },
      removeConfig: (id) => set((s) => ({ saved: s.saved.filter((c) => c.id !== id) })),
    }),
    { name: "tt-chart-configs" },
  ),
);
