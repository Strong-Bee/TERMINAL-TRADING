"use client";

import * as React from "react";
import { Globe } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { LiveQuoteTable } from "@/components/market/LiveQuoteTable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Panel } from "@/components/ui/panel";
import { useSessions } from "@/lib/hooks/use-market-data";
import { BONDS, COMMODITIES, FOREX_PAIRS, GLOBAL_INDICES, IDX_STOCKS, US_LARGE_CAPS } from "@/lib/market-data/universe";
import { cn } from "@/lib/utils";

const US_SYMBOLS = US_LARGE_CAPS.map((s) => s.symbol);
const IDX_SYMBOLS = IDX_STOCKS.map((s) => s.symbol);
const INDEX_SYMBOLS = GLOBAL_INDICES.map((i) => i.symbol);
const FX_SYMBOLS = FOREX_PAIRS.map((f) => f.symbol);
const CMD_SYMBOLS = COMMODITIES.map((c) => c.symbol);
const BOND_SYMBOLS = BONDS.map((b) => b.symbol);

export default function MarketsPage() {
  const { sessions } = useSessions();

  return (
    <PageShell
      title="Global Markets"
      subtitle="Indices · Equities · FX · Commodities · Rates — live from connected providers"
      icon={<Globe />}
    >
      <div className="flex h-full min-h-0 flex-col">
        {/* session board */}
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border bg-panel px-3 py-1.5">
          <span className="mr-1 text-[9px] font-bold uppercase tracking-widest text-faint">Sessions</span>
          {sessions.map((s) => (
            <span
              key={s.name}
              className="flex items-center gap-1.5 border border-border bg-surface px-2 py-0.5 text-[10px]"
              title={s.nextEvent}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  s.state === "open" ? "bg-positive pulse-dot" : s.state === "pre" || s.state === "post" ? "bg-accent" : "bg-faint",
                )}
              />
              <span className="font-semibold text-foreground">{s.name}</span>
              <span className="uppercase text-faint">
                {s.state === "open" ? "open" : s.state === "pre" ? "pre" : s.state === "post" ? "post" : "closed"}
              </span>
            </span>
          ))}
        </div>

        <Tabs defaultValue="indices" className="flex min-h-0 flex-1 flex-col">
          <TabsList className="shrink-0 px-2">
            <TabsTrigger value="indices">Indices</TabsTrigger>
            <TabsTrigger value="us">US Stocks</TabsTrigger>
            <TabsTrigger value="idx">IDX Stocks</TabsTrigger>
            <TabsTrigger value="fx">Forex</TabsTrigger>
            <TabsTrigger value="commodities">Commodities</TabsTrigger>
            <TabsTrigger value="bonds">Rates & Bonds</TabsTrigger>
          </TabsList>

          <div className="min-h-0 flex-1 p-2">
            <TabsContent value="indices" className="h-full">
              <Panel fill noPad title="Global Indices">
                <LiveQuoteTable
                  symbols={INDEX_SYMBOLS}
                  columns={["watch", "name", "price", "change", "changePct", "open", "high", "low", "volume"]}
                  refetchMs={20_000}
                />
              </Panel>
            </TabsContent>
            <TabsContent value="us" className="h-full">
              <Panel fill noPad title={`US Large Caps (${US_SYMBOLS.length})`}>
                <LiveQuoteTable
                  symbols={US_SYMBOLS}
                  columns={["watch", "name", "price", "changePct", "volume", "marketCap", "bid", "ask"]}
                  refetchMs={20_000}
                />
              </Panel>
            </TabsContent>
            <TabsContent value="idx" className="h-full">
              <Panel fill noPad title={`IDX Blue Chips (${IDX_SYMBOLS.length})`}>
                <LiveQuoteTable
                  symbols={IDX_SYMBOLS}
                  columns={["watch", "name", "price", "changePct", "volume", "dayRange"]}
                  refetchMs={20_000}
                />
              </Panel>
            </TabsContent>
            <TabsContent value="fx" className="h-full">
              <Panel fill noPad title="Currency Pairs">
                <LiveQuoteTable
                  symbols={FX_SYMBOLS}
                  columns={["watch", "name", "price", "changePct", "open", "high", "low", "dayRange"]}
                  refetchMs={20_000}
                />
              </Panel>
            </TabsContent>
            <TabsContent value="commodities" className="h-full">
              <Panel fill noPad title="Commodity Futures (front month)">
                <LiveQuoteTable
                  symbols={CMD_SYMBOLS}
                  columns={["watch", "name", "price", "change", "changePct", "open", "high", "low", "volume"]}
                  refetchMs={20_000}
                />
              </Panel>
            </TabsContent>
            <TabsContent value="bonds" className="h-full">
              <Panel fill noPad title="US Treasury Yields & Bonds">
                <LiveQuoteTable
                  symbols={BOND_SYMBOLS}
                  columns={["watch", "name", "price", "change", "changePct", "dayRange"]}
                  refetchMs={30_000}
                />
              </Panel>
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </PageShell>
  );
}

