"use client";

import * as React from "react";
import Link from "next/link";
import { useRealtime } from "@/store/realtime";
import { useLiveQuotes } from "@/lib/hooks/use-market-data";
import { useNow } from "@/lib/hooks/use-now";
import { useWatchlists, selectActiveWatchlist } from "@/store/watchlists";
import { useSettings } from "@/store/settings";
import { formatPercent, formatPrice, signClass, cn } from "@/lib/utils";

/**
 * Scrolling market ticker strip — live quotes for the active watchlist
 * (Binance symbols over WebSocket, everything else polled via REST).
 */
export function MarketTicker() {
  const active = useWatchlists(selectActiveWatchlist);
  const showTicker = useSettings((s) => s.showTicker);
  const symbols = React.useMemo(() => active?.symbols.slice(0, 40) ?? [], [active]);
  const { quotes } = useLiveQuotes(symbols, { refetchIntervalMs: 25_000 });
  const ticks = useRealtime((s) => s.ticks);
  const now = useNow(700);

  if (!showTicker) return null;
  if (quotes.length === 0) {
    return (
      <div className="flex h-7 items-center border-b border-border bg-surface px-3 text-[11px] text-faint">
        Market ticker waiting for data…
      </div>
    );
  }

  const items = [...quotes, ...quotes]; // duplicate for seamless marquee
  const duration = Math.max(45, quotes.length * 6);

  return (
    <div className="relative flex h-7 items-center overflow-hidden border-b border-border bg-surface">
      <div className="ticker-track flex shrink-0 items-center" style={{ ["--ticker-duration" as string]: `${duration}s` }}>
        {items.map((q, i) => {
          const tick = ticks[q.symbol];
          const flashing = now > 0 && tick && now - tick.at < 900;
          return (
            <Link
              key={`${q.symbol}-${i}`}
              href={`/charts/${encodeURIComponent(q.symbol)}`}
              className={cn(
                "flex shrink-0 items-center gap-1.5 border-r border-border/60 px-3 py-1 hover:bg-hover",
                flashing && (tick.dir === 1 ? "flash-up" : "flash-down"),
              )}
            >
              <span className="num text-[11px] font-semibold text-foreground">{q.symbol}</span>
              <span className={cn("num text-[11px]", signClass(q.changePercent ?? 0))}>
                {formatPrice(q.price)}
              </span>
              <span className={cn("num text-[10px]", signClass(q.changePercent ?? 0))}>
                {formatPercent(q.changePercent)}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
