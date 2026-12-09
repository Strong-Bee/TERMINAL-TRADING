"use client";

import * as React from "react";
import { Coins } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Panel } from "@/components/ui/panel";
import { LiveQuoteTable } from "@/components/market/LiveQuoteTable";
import { TradingChart } from "@/components/chart/TradingChart";
import { COMMODITIES } from "@/lib/market-data/universe";

const CMD_SYMBOLS = COMMODITIES.map((c) => c.symbol);

export default function CommoditiesPage() {
  const [symbol, setSymbol] = React.useState("GC=F");
  const meta = COMMODITIES.find((c) => c.symbol === symbol);

  return (
    <PageShell
      title="Commodities"
      subtitle="Energy · Metals · Agriculture — front-month futures"
      icon={<Coins />}
    >
      <div className="grid h-full min-h-0 grid-cols-1 gap-2 p-2 xl:grid-cols-[1fr_400px]">
        <Panel title={`Chart — ${meta?.name ?? symbol} (${symbol} · ${meta?.exchange ?? ""})`}>
          <TradingChart symbol={symbol} />
        </Panel>
        <Panel fill noPad title="Commodity Board (live)">
          <LiveQuoteTable
            symbols={CMD_SYMBOLS}
            columns={["watch", "name", "price", "change", "changePct", "open", "high", "low", "volume"]}
            refetchMs={20_000}
            onRowClick={setSymbol}
          />
        </Panel>
      </div>
    </PageShell>
  );
}

