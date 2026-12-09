"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CandlestickChart } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { useWatchlists, selectActiveWatchlist } from "@/store/watchlists";
import { useLiveQuotes } from "@/lib/hooks/use-market-data";
import { cn, formatPercent, formatPrice } from "@/lib/utils";

/** Chart landing: pick a symbol from the active watchlist or recent charts. */
export default function ChartsPage() {
  const router = useRouter();
  const active = useWatchlists(selectActiveWatchlist);
  const symbols = React.useMemo(() => (active?.symbols ?? []).slice(0, 40), [active]);
  const { quotes } = useLiveQuotes(symbols, { refetchIntervalMs: 20_000 });

  return (
    <PageShell
      title="Advanced Charts"
      subtitle="Select an instrument to open the full charting workspace"
      icon={<CandlestickChart />}
    >
      <div className="grid grid-cols-2 gap-1.5 p-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {quotes.map((q) => (
          <button
            key={q.symbol}
            onClick={() => router.push(`/charts/${encodeURIComponent(q.symbol)}`)}
            className="border border-border bg-panel p-2 text-left transition-colors hover:border-accent/50 hover:bg-hover"
          >
            <div className="num text-xs font-bold text-foreground">{q.symbol}</div>
            <div className="num mt-0.5 flex items-baseline justify-between">
              <span className="text-sm font-semibold text-foreground">{formatPrice(q.price)}</span>
              <span className={cn("text-[11px] font-medium", (q.changePercent ?? 0) >= 0 ? "text-positive" : "text-negative")}>
                {formatPercent(q.changePercent)}
              </span>
            </div>
          </button>
        ))}
        {quotes.length === 0 && (
          <div className="col-span-full py-10 text-center text-xs text-faint">
            Your active watchlist is empty — add symbols from <span className="text-accent">Watchlists</span> or press{" "}
            <span className="num text-accent">Ctrl+K</span> and search any instrument.
          </div>
        )}
      </div>
    </PageShell>
  );
}

