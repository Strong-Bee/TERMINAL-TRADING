"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { TrendingUp, AlertTriangle, RotateCcw } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { OrderTicket } from "@/components/market/OrderTicket";
import { PositionsTable, OrdersTable, TradesTable, AccountSummaryBar } from "@/components/market/PositionsTable";
import { Panel } from "@/components/ui/panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { usePaper, STARTING_CASH } from "@/store/paper";
import { useWatchlists, selectActiveWatchlist } from "@/store/watchlists";
import { useLiveQuotes } from "@/lib/hooks/use-market-data";
import { cn, formatPercent, formatPrice } from "@/lib/utils";

function TradingInner() {
  const searchParams = useSearchParams();
  const initial = (searchParams.get("symbol") ?? "BTCUSDT").toUpperCase();
  const [symbol, setSymbol] = React.useState(initial);
  const active = useWatchlists(selectActiveWatchlist);
  const quickSymbols = React.useMemo(() => (active?.symbols ?? []).slice(0, 16), [active]);
  const { quotes } = useLiveQuotes(quickSymbols, { refetchIntervalMs: 15_000 });
  const resetAccount = usePaper((s) => s.resetAccount);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* simulated environment banner */}
      <div className="flex shrink-0 items-center gap-2 border-b border-accent/40 bg-accent/10 px-3 py-1 text-[11px] text-accent">
        <AlertTriangle className="size-3.5 shrink-0" />
        <span>
          <strong>SIMULATED PAPER-TRADING ENVIRONMENT.</strong> All orders execute locally against live market prices.
          This terminal has no brokerage connectivity — no real orders can ever be placed from here.
        </span>
        <Button
          size="xs"
          variant="ghost"
          className="ml-auto text-accent"
          onClick={() => {
            if (window.confirm(`Reset the paper account to ${formatPrice(STARTING_CASH)} USD and clear all positions/orders?`)) {
              resetAccount();
            }
          }}
        >
          <RotateCcw className="size-3" /> Reset Account
        </Button>
      </div>

      <AccountSummaryBar />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 p-2 lg:grid-cols-[300px_1fr]">
        {/* left: ticket + quick pick */}
        <div className="flex min-h-0 flex-col gap-2">
          <Panel fill title="Order Ticket">
            <div className="h-full overflow-y-auto pr-1">
              <OrderTicket symbol={symbol} onSymbolChange={setSymbol} />
            </div>
          </Panel>
          <Panel title="Quick Pick — active watchlist" className="max-h-56 shrink-0">
            <div className="grid grid-cols-2 gap-1">
              {quotes.map((q) => (
                <button
                  key={q.symbol}
                  onClick={() => setSymbol(q.symbol)}
                  className={cn(
                    "flex items-center justify-between border px-1.5 py-1 text-[10px] transition-colors",
                    symbol === q.symbol ? "border-accent/60 bg-accent/10" : "border-border bg-surface hover:bg-hover",
                  )}
                >
                  <span className="num font-bold text-foreground">{q.symbol}</span>
                  <span className="num flex flex-col items-end">
                    <span className="text-muted">{formatPrice(q.price)}</span>
                    <span className={cn((q.changePercent ?? 0) >= 0 ? "text-positive" : "text-negative")}>
                      {formatPercent(q.changePercent)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </Panel>
        </div>

        {/* right: positions / orders / trades */}
        <Panel fill noPad title="Blotter">
          <Tabs defaultValue="positions" className="flex h-full min-h-0 flex-col">
            <TabsList className="shrink-0 px-1">
              <TabsTrigger value="positions">Positions</TabsTrigger>
              <TabsTrigger value="orders">Orders</TabsTrigger>
              <TabsTrigger value="trades">Fills</TabsTrigger>
            </TabsList>
            <div className="min-h-0 flex-1 overflow-hidden">
              <TabsContent value="positions" className="h-full overflow-auto">
                <PositionsTable />
              </TabsContent>
              <TabsContent value="orders" className="h-full overflow-auto">
                <OrdersTable />
              </TabsContent>
              <TabsContent value="trades" className="h-full overflow-auto">
                <TradesTable />
              </TabsContent>
            </div>
          </Tabs>
        </Panel>
      </div>
    </div>
  );
}

export default function TradingPage() {
  return (
    <React.Suspense fallback={<div className="p-4 text-xs text-faint">Loading…</div>}>
      <PageShell title="Trading" subtitle="Paper order ticket, working orders and fills" icon={<TrendingUp />}>
        <TradingInner />
      </PageShell>
    </React.Suspense>
  );
}

