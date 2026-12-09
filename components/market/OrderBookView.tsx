"use client";

import * as React from "react";
import { BookOpen, Info } from "lucide-react";
import { useOrderBook, useTrades } from "@/lib/hooks/use-market-data";
import { cn, formatCompact, formatPrice, formatQuantity, timeAgo } from "@/lib/utils";
import { TableSkeleton, ErrorState, EmptyState } from "@/components/ui/states";
import { DataStatusBadge } from "@/components/ui/panel";
import { Tip } from "@/components/ui/tooltip";
import type { DepthLevel, Trade } from "@/lib/market-data/types";

/**
 * Order book + market depth visualization.
 * Only renders depth when the connected provider actually publishes it;
 * otherwise shows an explicit capability notice (never synthesized depth).
 */

const LEVELS = 14;

export function OrderBookView({ symbol, showTape = true }: { symbol: string; showTape?: boolean }) {
  const { data, isLoading, error, refetch, isFetching } = useOrderBook(symbol);
  const tradesQuery = useTrades(symbol, showTape);

  if (isLoading) return <TableSkeleton rows={12} cols={4} />;
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data?.supported) {
    return (
      <EmptyState
        icon={<Info />}
        title="Market depth not available"
        hint={
          data?.reason ??
          "This venue/provider does not publish Level-2 depth for this symbol. Depth is displayed only when genuinely available."
        }
      />
    );
  }

  const book = data.book!;
  const bids = book.bids.slice(0, LEVELS);
  const asks = book.asks.slice(0, LEVELS);
  const maxTotal = Math.max(bids[bids.length - 1]?.total ?? 0, asks[asks.length - 1]?.total ?? 0, 1e-9);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* header: spread */}
      <div className="flex shrink-0 items-center justify-between border-b border-border bg-surface px-2 py-1">
        <div className="num flex items-center gap-3 text-[11px]">
          <span className="font-bold text-foreground">{symbol}</span>
          <span className="text-positive">B {formatPrice(book.bid)}</span>
          <span className="text-negative">A {formatPrice(book.ask)}</span>
          <span className="text-muted">
            Spread {formatPrice(book.spread)} ({book.spreadPercent != null ? `${book.spreadPercent.toFixed(3)}%` : "—"})
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {isFetching && <span className="size-1.5 animate-pulse rounded-full bg-accent" />}
          <DataStatusBadge status={book.provenance.status} />
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-auto lg:grid-cols-2">
        {/* Depth ladder */}
        <div className="flex min-h-0 flex-col">
          <DepthSide side="ask" levels={asks} maxTotal={maxTotal} />
          <div className="num flex items-center justify-center gap-2 border-y border-border bg-background px-2 py-1 text-xs font-bold text-foreground">
            {formatPrice(book.bid)}
            <span className="text-[10px] font-normal text-faint">mid</span>
            {book.bid != null && book.ask != null && (
              <span className="text-[10px] font-normal text-muted">
                {((((book.ask - book.bid) / book.bid) * 100)).toFixed(3)}%
              </span>
            )}
          </div>
          <DepthSide side="bid" levels={bids} maxTotal={maxTotal} />
          <DepthChart bids={bids} asks={asks} />
        </div>

        {/* Trade tape */}
        {showTape && (
          <div className="flex min-h-0 flex-col border-l border-border">
            <div className="flex h-7 shrink-0 items-center justify-between border-b border-border bg-surface px-2 text-[10px] font-bold uppercase tracking-wider text-muted">
              <span className="flex items-center gap-1"><BookOpen className="size-3" /> Time & Sales</span>
              {tradesQuery.data?.trades[0] && (
                <span className="num font-normal normal-case text-faint">{timeAgo(tradesQuery.data.trades[0].time)}</span>
              )}
            </div>
            <TapeList trades={tradesQuery.data?.supported ? tradesQuery.data.trades : []} />
          </div>
        )}
      </div>
    </div>
  );
}

function DepthSide({ side, levels, maxTotal }: { side: "bid" | "ask"; levels: DepthLevel[]; maxTotal: number }) {
  return (
    <div className="min-h-0 flex-1 overflow-hidden">
      <div className="num grid grid-cols-3 border-b border-border px-2 py-0.5 text-[9px] uppercase tracking-wider text-faint">
        <span className="text-left">Price</span>
        <span className="text-right">Size</span>
        <span className="text-right">Total</span>
      </div>
      {(side === "ask" ? [...levels].reverse() : levels).map((l) => (
        <div key={`${side}-${l.price}`} className="num relative grid grid-cols-3 px-2 py-[1.5px] text-[11px]">
          <div
            className={cn("absolute inset-y-0 right-0", side === "bid" ? "bg-positive/12" : "bg-negative/12")}
            style={{ width: `${Math.min(100, (l.total / maxTotal) * 100)}%` }}
          />
          <span className={cn("relative text-left font-medium", side === "bid" ? "text-positive" : "text-negative")}>
            {formatPrice(l.price)}
          </span>
          <span className="relative text-right text-muted">{formatQuantity(l.quantity)}</span>
          <span className="relative text-right text-faint">{formatCompact(l.total, 1)}</span>
        </div>
      ))}
    </div>
  );
}

/** Cumulative depth chart (buy vs sell pressure). */
function DepthChart({ bids, asks }: { bids: DepthLevel[]; asks: DepthLevel[] }) {
  const W = 300;
  const H = 56;
  const path = (levels: DepthLevel[], dir: 1 | -1) => {
    if (levels.length < 2) return "";
    const maxT = levels[levels.length - 1].total || 1;
    const maxP = Math.max(...levels.map((l) => l.price));
    const minP = Math.min(...levels.map((l) => l.price));
    const range = maxP - minP || 1;
    const pts = levels.map((l) => {
      const x = dir === 1 ? ((l.price - minP) / range) * (W / 2) : W - ((maxP - l.price) / range) * (W / 2);
      const y = H - (l.total / maxT) * (H - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return `M${pts.join(" L")}`;
  };
  if (bids.length < 2 || asks.length < 2) return null;
  return (
    <Tip label="Cumulative depth: bids (green) vs asks (red) by total size at each level">
      <div className="shrink-0 border-t border-border bg-background px-1 pt-1">
        <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
          <path d={path(asks, -1)} fill="none" stroke="var(--negative)" strokeWidth="1.25" />
          <path d={path(bids, 1)} fill="none" stroke="var(--positive)" strokeWidth="1.25" />
        </svg>
      </div>
    </Tip>
  );
}

export function TapeList({ trades }: { trades: Trade[] }) {
  if (trades.length === 0) {
    return <EmptyState title="No recent trades" hint="Trades appear here when the venue publishes a public tape." />;
  }
  let buyVol = 0;
  let sellVol = 0;
  for (const t of trades) {
    if (t.side === "buy") buyVol += t.quantity * t.price;
    else sellVol += t.quantity * t.price;
  }
  const total = buyVol + sellVol || 1;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* buy/sell volume analysis */}
      <div className="shrink-0 border-b border-border px-2 py-1">
        <div className="flex h-1.5 w-full overflow-hidden rounded-none bg-negative/60">
          <div className="h-full bg-positive/80" style={{ width: `${(buyVol / total) * 100}%` }} />
        </div>
        <div className="num mt-0.5 flex justify-between text-[9px]">
          <span className="text-positive">BUY {((buyVol / total) * 100).toFixed(1)}%</span>
          <span className="text-negative">SELL {((sellVol / total) * 100).toFixed(1)}%</span>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {trades.map((t) => (
          <div key={t.id} className="num grid grid-cols-[52px_1fr_1fr] gap-1 px-2 py-[1.5px] text-[11px]">
            <span className="text-faint">
              {new Date(t.time).toLocaleTimeString("en-GB", { hour12: false })}
            </span>
            <span className={cn("text-right font-medium", t.side === "buy" ? "text-positive" : "text-negative")}>
              {formatPrice(t.price)}
            </span>
            <span className="text-right text-muted">{formatQuantity(t.quantity)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
