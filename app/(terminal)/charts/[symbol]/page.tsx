"use client";

import * as React from "react";
import { ArrowLeft, Star } from "lucide-react";
import Link from "next/link";
import { TradingChart } from "@/components/chart/TradingChart";
import { OrderBookView } from "@/components/market/OrderBookView";
import { useWatchlists } from "@/store/watchlists";
import { describeSymbol } from "@/lib/market-data/universe";
import { cn } from "@/lib/utils";
import { Tip } from "@/components/ui/tooltip";

export default function ChartSymbolPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol: rawSymbol } = React.use(params);
  const symbol = decodeURIComponent(rawSymbol).toUpperCase();
  const desc = describeSymbol(symbol);
  const watchlists = useWatchlists((s) => s.watchlists);
  const toggleSymbol = useWatchlists((s) => s.toggleSymbol);
  const inWatchlist = watchlists.some((w) => w.symbols.includes(symbol));

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* symbol header */}
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border bg-panel px-2">
        <Link href="/charts" className="text-faint hover:text-foreground" title="Back to chart list">
          <ArrowLeft className="size-4" />
        </Link>
        <span className="num text-sm font-black text-foreground">{symbol}</span>
        <span className="max-w-64 truncate text-xs text-muted">{desc.name !== symbol ? desc.name : ""}</span>
        <span className="border border-border px-1 text-[9px] uppercase text-faint">{desc.assetClass}</span>
        <span className="text-[9px] uppercase text-faint">{desc.currency}</span>
        <div className="ml-auto flex items-center gap-1">
          <Tip label={inWatchlist ? "Remove from watchlist" : "Add to watchlist"}>
            <button onClick={() => toggleSymbol(symbol)} className={cn("p-1", inWatchlist ? "text-accent" : "text-faint hover:text-accent")}>
              <Star className="size-4" fill={inWatchlist ? "currentColor" : "none"} />
            </button>
          </Tip>
        </div>
      </div>

      {/* chart + side depth */}
      <div className="grid min-h-0 flex-1 grid-cols-1 xl:grid-cols-[1fr_360px]">
        <div className="min-h-0 min-w-0 border-r border-border bg-panel">
          <TradingChart symbol={symbol} />
        </div>
        <div className="hidden min-h-0 xl:block">
          <OrderBookView symbol={symbol} showTape />
        </div>
      </div>
    </div>
  );
}

