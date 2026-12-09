"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { BookOpen } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { OrderBookView } from "@/components/market/OrderBookView";
import { TradingChart } from "@/components/chart/TradingChart";
import { Input } from "@/components/ui/input";
import { MAJOR_CRYPTOS } from "@/lib/market-data/universe";
import { cn } from "@/lib/utils";

function OrderBookInner() {
  const searchParams = useSearchParams();
  const initial = (searchParams.get("symbol") ?? "BTCUSDT").toUpperCase();
  const [symbol, setSymbol] = React.useState(initial);
  const [draft, setDraft] = React.useState(initial);
  const [prevInitial, setPrevInitial] = React.useState(initial);

  // Sync when the ?symbol= query param changes (adjust-state-on-prop-change).
  if (prevInitial !== initial) {
    setPrevInitial(initial);
    setSymbol(initial);
    setDraft(initial);
  }

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-2 p-2 xl:grid-cols-2">
      <div className="flex min-h-0 flex-col border border-border bg-panel">
        <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border bg-surface px-2">
          <BookOpen className="size-4 text-accent" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Order Book & Depth</span>
          <form
            className="ml-auto flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              const s = draft.trim().toUpperCase();
              if (s) setSymbol(s);
            }}
          >
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value.toUpperCase())}
              className="num h-6 w-28 text-[11px] font-bold"
              aria-label="Depth symbol"
            />
            <button type="submit" className="border border-border px-1.5 text-[10px] uppercase text-muted hover:bg-hover">Go</button>
          </form>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1 border-b border-border px-2 py-1">
          {MAJOR_CRYPTOS.map((s) => (
            <button
              key={s}
              onClick={() => { setSymbol(s); setDraft(s); }}
              className={cn(
                "num px-1.5 py-0.5 text-[10px] transition-colors",
                symbol === s ? "bg-accent/20 font-bold text-accent" : "text-muted hover:bg-hover",
              )}
            >
              {s.replace("USDT", "")}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1">
          <OrderBookView symbol={symbol} showTape />
        </div>
      </div>
      <div className="hidden min-h-0 border border-border bg-panel xl:block">
        <TradingChart symbol={symbol} compact />
      </div>
      <div className="border border-border bg-panel p-2 text-[10px] leading-4 text-faint xl:col-span-2">
        Market depth (L2) is displayed only where the connected venue publishes it — currently Binance spot for crypto
        pairs. Equity/FX depth requires a licensed data vendor and is intentionally not synthesized.
      </div>
    </div>
  );
}

export default function OrderBookPage() {
  return (
    <React.Suspense fallback={<div className="p-4 text-xs text-faint">Loading…</div>}>
      <PageShell title="Order Book" subtitle="Level-2 market depth, cumulative size, spread and trade tape" icon={<BookOpen />}>
        <OrderBookInner />
      </PageShell>
    </React.Suspense>
  );
}

