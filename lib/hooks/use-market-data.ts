"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useShallow } from "zustand/react/shallow";
import { api } from "@/lib/api-client";
import { useRealtime } from "@/store/realtime";
import { useBinanceWs } from "@/lib/realtime/binance-ws";
import type { CandleInterval, Quote } from "@/lib/market-data/types";
import { getFxSessions, getSessions } from "@/lib/market-data/sessions";

/** Symbols routable to the Binance WebSocket (spot USDT/USDC/BTC pairs). */
export function isWsCapable(symbol: string): boolean {
  return /^[A-Z0-9]{2,20}(USDT|USDC)$/.test(symbol);
}

/* ------------------------------------------------------------------ */
/* Live quotes: REST baseline + WS overlay                              */
/* ------------------------------------------------------------------ */

export interface LiveQuotesResult {
  quotes: Quote[];
  bySymbol: Map<string, Quote>;
  isLoading: boolean;
  isFetching: boolean;
  error: Error | null;
  /** overall data status for the DataStatusIndicator */
  status: "live" | "polling" | "loading" | "error" | "empty";
}

export function useLiveQuotes(
  symbols: string[],
  opts: { refetchIntervalMs?: number; enabled?: boolean } = {},
): LiveQuotesResult {
  const { refetchIntervalMs = 20_000, enabled = true } = opts;
  const key = useMemo(() => Array.from(new Set(symbols.map((s) => s.toUpperCase()))).sort().join(","), [symbols]);
  const list = useMemo(() => (key ? key.split(",") : []), [key]);
  const wsSymbols = useMemo(() => list.filter(isWsCapable), [list]);

  const query = useQuery({
    queryKey: ["quotes", key],
    queryFn: async () => {
      const quotes = await api.quotes(list);
      useRealtime.getState().ingestQuotes(quotes);
      return quotes;
    },
    enabled: enabled && list.length > 0,
    refetchInterval: refetchIntervalMs,
    refetchIntervalInBackground: false,
    staleTime: 4_000,
    retry: 2,
  });

  // Subscribe to WS streams for crypto symbols while mounted.
  useBinanceWs(enabled ? wsSymbols : []);

  const wsState = useRealtime((s) => s.wsState);
  const overlay = useRealtime(
    useShallow((s) => {
      const out: Record<string, Quote> = {};
      for (const sym of list) {
        const q = s.quotes[sym];
        if (q) out[sym] = q;
      }
      return out;
    }),
  );

  const merged = useMemo(() => {
    const base = query.data ?? [];
    const map = new Map(base.map((q) => [q.symbol, q]));
    for (const [sym, q] of Object.entries(overlay)) {
      map.set(sym, q);
    }
    // keep requested order, include overlay-only symbols too
    const ordered: Quote[] = [];
    for (const sym of list) {
      const q = map.get(sym);
      if (q) ordered.push(q);
      map.delete(sym);
    }
    for (const q of map.values()) ordered.push(q);
    return ordered;
  }, [query.data, overlay, list]);

  const bySymbol = useMemo(() => new Map(merged.map((q) => [q.symbol, q])), [merged]);

  const hasWs = wsSymbols.length > 0 && wsState === "open";
  const status: LiveQuotesResult["status"] = query.isPending && merged.length === 0
    ? "loading"
    : query.isError && merged.length === 0
      ? "error"
      : merged.length === 0
        ? "empty"
        : hasWs
          ? "live"
          : "polling";

  return {
    quotes: merged,
    bySymbol,
    isLoading: query.isPending && merged.length === 0,
    isFetching: query.isFetching,
    error: query.error as Error | null,
    status,
  };
}

/* ------------------------------------------------------------------ */
/* Individual queries                                                   */
/* ------------------------------------------------------------------ */

export function useChart(symbol: string, interval: CandleInterval, limit = 500, opts: { enabled?: boolean; refetchIntervalMs?: number } = {}) {
  return useQuery({
    queryKey: ["chart", symbol, interval, limit],
    queryFn: () => api.chart(symbol, interval, limit),
    enabled: opts.enabled !== false && Boolean(symbol),
    staleTime: 30_000,
    refetchInterval: opts.refetchIntervalMs ?? false,
    retry: 2,
  });
}

export function useSearch(q: string) {
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  return useQuery({
    queryKey: ["search", debounced.toLowerCase()],
    queryFn: () => api.search(debounced),
    enabled: debounced.length >= 1,
    staleTime: 10 * 60_000,
  });
}

export function useCryptoMarkets(page = 1, perPage = 100) {
  return useQuery({
    queryKey: ["crypto-markets", page, perPage],
    queryFn: () => api.cryptoMarkets(page, perPage),
    staleTime: 45_000,
    refetchInterval: 60_000,
  });
}

export function useCryptoGlobal() {
  return useQuery({
    queryKey: ["crypto-global"],
    queryFn: () => api.cryptoGlobal(),
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
}

export function useOrderBook(symbol: string, enabled = true, refetchMs = 2500) {
  return useQuery({
    queryKey: ["depth", symbol],
    queryFn: () => api.depth(symbol, 50),
    enabled: enabled && Boolean(symbol),
    refetchInterval: refetchMs,
    staleTime: 1_000,
    retry: 1,
  });
}

export function useTrades(symbol: string, enabled = true, refetchMs = 4000) {
  return useQuery({
    queryKey: ["trades", symbol],
    queryFn: () => api.trades(symbol, 50),
    enabled: enabled && Boolean(symbol),
    refetchInterval: refetchMs,
    staleTime: 1_500,
    retry: 1,
  });
}

export function useFunding(symbols?: string[]) {
  const key = symbols?.join(",") ?? "majors";
  return useQuery({
    queryKey: ["funding", key],
    queryFn: () => api.funding(symbols),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useNews(opts: { category?: string; q?: string; symbol?: string; limit?: number } = {}) {
  return useQuery({
    queryKey: ["news", opts.category ?? "", opts.q ?? "", opts.symbol ?? "", opts.limit ?? 80],
    queryFn: () => api.news(opts),
    staleTime: 60_000,
    refetchInterval: 3 * 60_000,
  });
}

export function useCalendar(from?: string, to?: string) {
  return useQuery({
    queryKey: ["calendar", from ?? "", to ?? ""],
    queryFn: () => api.calendar(from, to),
    enabled: Boolean(from && to),
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
  });
}

export function useHeatmap(universe: string, timeframe: string) {
  return useQuery({
    queryKey: ["heatmap", universe, timeframe],
    queryFn: () => api.heatmap(universe, timeframe),
    staleTime: 3 * 60_000,
    refetchInterval: 5 * 60_000,
  });
}

export function useScreener(universe: string, technicals = false) {
  return useQuery({
    queryKey: ["screener", universe, technicals],
    queryFn: () => api.screener(universe, technicals),
    staleTime: 2 * 60_000,
    refetchInterval: 5 * 60_000,
  });
}

export function useProfile(symbol: string) {
  return useQuery({
    queryKey: ["profile", symbol],
    queryFn: () => api.profile(symbol),
    enabled: Boolean(symbol),
    staleTime: 30 * 60_000,
  });
}

export function useStatements(symbol: string) {
  return useQuery({
    queryKey: ["statements", symbol],
    queryFn: () => api.statements(symbol),
    enabled: Boolean(symbol),
    staleTime: 3 * 60 * 60_000,
  });
}

export function useProviderHealth() {
  return useQuery({
    queryKey: ["provider-health"],
    queryFn: async () => {
      const res = await fetch("/api/providers/health");
      return (await res.json()) as {
        ok: boolean;
        data: {
          providers: Array<Record<string, unknown>>;
          optionalKeys: Record<string, boolean>;
          database?: { ok: boolean; path?: string; sizeBytes?: number | null; userCount?: number; error?: string };
          demoMode: boolean;
          cacheEntries: number;
          serverTime: string;
        };
      };
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

/** Client-side exchange session states, refreshed every 30s. */
export function useSessions() {
  const [state, setState] = useState(() => ({
    sessions: getSessions(),
    fx: getFxSessions(),
  }));
  useEffect(() => {
    const t = setInterval(() => {
      setState({ sessions: getSessions(), fx: getFxSessions() });
    }, 30_000);
    return () => clearInterval(t);
  }, []);
  return state;
}
