"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useShallow } from "zustand/react/shallow";
import { uid } from "@/lib/utils";
import { DEFAULT_WATCHLIST_SYMBOLS } from "@/lib/market-data/universe";

export interface Watchlist {
  id: string;
  name: string;
  symbols: string[];
  createdAt: number;
}

interface WatchlistState {
  watchlists: Watchlist[];
  activeId: string;
  create: (name: string, symbols?: string[]) => string;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  setActive: (id: string) => void;
  addSymbol: (symbol: string, watchlistId?: string) => void;
  removeSymbol: (symbol: string, watchlistId?: string) => void;
  toggleSymbol: (symbol: string) => boolean; // returns true when now present
  moveSymbol: (watchlistId: string, from: number, to: number) => void;
  isInAnyWatchlist: (symbol: string) => boolean;
}

const defaultList: Watchlist = {
  id: "wl-default",
  name: "Terminal Default",
  symbols: [...DEFAULT_WATCHLIST_SYMBOLS],
  createdAt: Date.now(),
};

export const useWatchlists = create<WatchlistState>()(
  persist(
    (set, get) => ({
      watchlists: [defaultList],
      activeId: defaultList.id,

      create: (name, symbols = []) => {
        const id = uid("wl");
        set((s) => ({
          watchlists: [...s.watchlists, { id, name, symbols, createdAt: Date.now() }],
          activeId: id,
        }));
        return id;
      },

      rename: (id, name) =>
        set((s) => ({ watchlists: s.watchlists.map((w) => (w.id === id ? { ...w, name } : w)) })),

      remove: (id) =>
        set((s) => {
          const watchlists = s.watchlists.filter((w) => w.id !== id);
          if (watchlists.length === 0) watchlists.push({ ...defaultList, id: uid("wl"), createdAt: Date.now() });
          return { watchlists, activeId: s.activeId === id ? watchlists[0].id : s.activeId };
        }),

      setActive: (activeId) => set({ activeId }),

      addSymbol: (symbol, watchlistId) =>
        set((s) => {
          const target = watchlistId ?? s.activeId;
          const sym = symbol.toUpperCase();
          return {
            watchlists: s.watchlists.map((w) =>
              w.id === target && !w.symbols.includes(sym) ? { ...w, symbols: [...w.symbols, sym] } : w,
            ),
          };
        }),

      removeSymbol: (symbol, watchlistId) =>
        set((s) => {
          const target = watchlistId ?? s.activeId;
          const sym = symbol.toUpperCase();
          return {
            watchlists: s.watchlists.map((w) =>
              w.id === target ? { ...w, symbols: w.symbols.filter((x) => x !== sym) } : w,
            ),
          };
        }),

      toggleSymbol: (symbol) => {
        const sym = symbol.toUpperCase();
        const { activeId } = get();
        const list = get().watchlists.find((w) => w.id === activeId);
        if (!list) return false;
        if (list.symbols.includes(sym)) {
          get().removeSymbol(sym, activeId);
          return false;
        }
        get().addSymbol(sym, activeId);
        return true;
      },

      moveSymbol: (watchlistId, from, to) =>
        set((s) => ({
          watchlists: s.watchlists.map((w) => {
            if (w.id !== watchlistId) return w;
            const symbols = [...w.symbols];
            if (from < 0 || from >= symbols.length || to < 0 || to >= symbols.length) return w;
            const [moved] = symbols.splice(from, 1);
            symbols.splice(to, 0, moved);
            return { ...w, symbols };
          }),
        })),

      isInAnyWatchlist: (symbol) => {
        const sym = symbol.toUpperCase();
        return get().watchlists.some((w) => w.symbols.includes(sym));
      },
    }),
    { name: "tt-watchlists" },
  ),
);

/** All symbols across the active watchlist (memo-friendly selector). */
export function selectActiveWatchlist(s: WatchlistState): Watchlist {
  return s.watchlists.find((w) => w.id === s.activeId) ?? s.watchlists[0];
}

/** Unique symbol union across every watchlist (used by the alert/quote poller). */
export function selectAllWatchedSymbols(s: WatchlistState): string[] {
  const set = new Set<string>();
  for (const w of s.watchlists) for (const sym of w.symbols) set.add(sym);
  return Array.from(set);
}

/** Shallow-stable hook version (the selector builds a new array each call). */
export function useAllWatchedSymbols(): string[] {
  return useWatchlists(useShallow(selectAllWatchedSymbols));
}
