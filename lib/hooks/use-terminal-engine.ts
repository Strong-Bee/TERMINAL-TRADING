"use client";

import * as React from "react";
import { useRealtime } from "@/store/realtime";
import { usePaper } from "@/store/paper";
import { useAlerts } from "@/store/alerts";
import { useNotifications, toast } from "@/store/notifications";
import { useAllWatchedSymbols } from "@/store/watchlists";
import { useLiveQuotes } from "@/lib/hooks/use-market-data";
import { formatPrice, formatPercent } from "@/lib/utils";
import type { Quote } from "@/lib/market-data/types";

/**
 * Background terminal engine. Mounted once in the shell, it:
 *  1. Keeps a live quote map warm for every symbol the user cares about
 *     (watchlists + open positions + resting orders + alert symbols).
 *  2. Runs the paper-trading matching engine against those live prices.
 *  3. Evaluates price/percent alerts and fires notifications.
 *  4. Records periodic equity snapshots for the performance curve.
 *
 * It subscribes to the realtime store TRANSIENTLY (no React re-renders of
 * the shell on every tick) and never fabricates prices: matching and alert
 * evaluation only use quotes that actually arrived from a provider.
 */
export function useTerminalEngine() {
  const watched = useAllWatchedSymbols();
  const positions = usePaper((s) => s.positions);
  const orders = usePaper((s) => s.orders);
  const alerts = useAlerts((s) => s.alerts);

  const symbols = React.useMemo(() => {
    const set = new Set<string>(watched);
    for (const p of Object.values(positions)) if (p.qty !== 0) set.add(p.symbol);
    for (const o of orders) if (o.status === "pending") set.add(o.symbol);
    for (const a of alerts) if (a.enabled) set.add(a.symbol);
    return Array.from(set);
  }, [watched, positions, orders, alerts]);

  // Warm the quote cache / WS subscriptions for every tracked symbol.
  // (useLiveQuotes merges REST snapshots into the realtime store.)
  useLiveQuotes(symbols, { refetchIntervalMs: 15_000 });

  const matchOrders = usePaper((s) => s.matchOrders);
  const recordEquity = usePaper((s) => s.recordEquity);
  const evaluate = useAlerts((s) => s.evaluate);
  const notify = useNotifications((s) => s.push);

  React.useEffect(() => {
    let lastMatch = 0;
    let lastAlertCheck = 0;

    const pricesFrom = (quotes: Record<string, Quote>): Record<string, number> => {
      const out: Record<string, number> = {};
      for (const [sym, q] of Object.entries(quotes)) {
        if (q.price != null) out[sym] = q.price;
      }
      return out;
    };

    const run = () => {
      const quotes = useRealtime.getState().quotes;
      if (Object.keys(quotes).length === 0) return;
      const prices = pricesFrom(quotes);
      const now = Date.now();

      // paper order matching (throttled to ~1.5s cadence)
      if (now - lastMatch >= 1500) {
        lastMatch = now;
        const filled = matchOrders(prices);
        for (const t of filled) {
          notify({
            kind: "fill",
            title: `${t.side.toUpperCase()} ${t.qty} ${t.symbol} filled`,
            body: `Paper fill @ ${formatPrice(t.price)}${t.realizedPnl ? ` · realized ${formatPrice(t.realizedPnl)}` : ""}`,
            href: "/trading",
          });
          toast(`Paper ${t.side} filled: ${t.symbol} @ ${formatPrice(t.price)}`, { variant: "success", durationMs: 3500 });
        }
      }

      // alert evaluation (~5s cadence)
      if (now - lastAlertCheck >= 5000) {
        lastAlertCheck = now;
        const inputs = Object.values(quotes)
          .filter((q) => q.price != null)
          .map((q) => ({
            symbol: q.symbol,
            price: q.price,
            changePercent: q.changePercent,
            volume: q.volume,
          }));
        const triggered = evaluate(inputs);
        for (const a of triggered) {
          notify({
            kind: "alert",
            title: `Alert: ${a.symbol} ${describeCondition(a)}`,
            body: `Price ${formatPrice(a.lastTriggerPrice)}${a.note ? ` · ${a.note}` : ""}`,
            href: `/charts/${encodeURIComponent(a.symbol)}`,
          });
          toast(`Alert triggered: ${a.symbol} ${describeCondition(a)}`, { variant: "warning", durationMs: 6000 });
        }
      }
    };

    run();
    const unsubscribe = useRealtime.subscribe(run);
    return unsubscribe;
  }, [matchOrders, evaluate, notify]);

  /* ------------------------------ equity marking --------------------------- */
  React.useEffect(() => {
    const mark = () => {
      const quotes = useRealtime.getState().quotes;
      const prices: Record<string, number> = {};
      for (const [sym, q] of Object.entries(quotes)) if (q.price != null) prices[sym] = q.price;
      recordEquity(prices);
    };
    mark();
    const t = setInterval(mark, 60_000);
    return () => clearInterval(t);
  }, [recordEquity]);
}

function describeCondition(a: { condition: string; value: number }): string {
  switch (a.condition) {
    case "price_above": return `≥ ${a.value}`;
    case "price_below": return `≤ ${a.value}`;
    case "pct_change_above": return `24h ${formatPercent(a.value)}+`;
    case "pct_change_below": return `24h ${formatPercent(a.value)}−`;
    case "volume_above": return `volume > ${a.value}`;
    case "rsi_above": return `RSI > ${a.value}`;
    case "rsi_below": return `RSI < ${a.value}`;
    default: return `hit ${a.value}`;
  }
}
