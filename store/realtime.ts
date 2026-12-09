"use client";

import { create } from "zustand";
import type { Quote } from "@/lib/market-data/types";

/**
 * Realtime quote overlay.
 * - REST snapshots (TanStack Query) seed the store via `ingestQuotes`.
 * - The Binance WebSocket manager pushes live tickers via `ingestQuote`.
 * Components subscribe to individual symbols with `useQuote(symbol)` so a
 * tick on BTCUSDT does not re-render the AAPL row (fine-grained selectors).
 */

export type ConnectionState = "connecting" | "open" | "closed" | "error";

interface RealtimeState {
  quotes: Record<string, Quote>;
  /** last trade direction per symbol, for flash animations */
  ticks: Record<string, { dir: 1 | -1; at: number }>;
  wsState: ConnectionState;
  wsLastMessageAt: number | null;
  ingestQuote: (q: Quote) => void;
  ingestQuotes: (qs: Quote[]) => void;
  setWsState: (s: ConnectionState) => void;
  touchWs: () => void;
}

export const useRealtime = create<RealtimeState>()((set, get) => ({
  quotes: {},
  ticks: {},
  wsState: "closed",
  wsLastMessageAt: null,

  ingestQuote: (q) => {
    if (q.price == null) return;
    const prev = get().quotes[q.symbol];
    const dir: 1 | -1 = prev?.price != null ? (q.price >= prev.price ? 1 : -1) : 1;
    set((s) => ({
      quotes: { ...s.quotes, [q.symbol]: q },
      ticks: { ...s.ticks, [q.symbol]: { dir, at: Date.now() } },
    }));
  },

  ingestQuotes: (qs) => {
    if (qs.length === 0) return;
    set((s) => {
      const quotes = { ...s.quotes };
      const ticks = { ...s.ticks };
      for (const q of qs) {
        if (q.price == null) continue;
        const prev = quotes[q.symbol];
        quotes[q.symbol] = q;
        if (prev?.price != null) {
          ticks[q.symbol] = { dir: q.price >= prev.price ? 1 : -1, at: Date.now() };
        }
      }
      return { quotes, ticks };
    });
  },

  setWsState: (wsState) => set({ wsState }),
  touchWs: () => set({ wsLastMessageAt: Date.now() }),
}));

/** Fine-grained selector: single-symbol quote without whole-map rerenders. */
export function selectQuote(symbol: string) {
  return (s: RealtimeState) => s.quotes[symbol.toUpperCase()] ?? null;
}

export function selectTick(symbol: string) {
  return (s: RealtimeState) => s.ticks[symbol.toUpperCase()] ?? null;
}
