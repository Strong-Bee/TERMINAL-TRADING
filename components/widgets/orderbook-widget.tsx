"use client";

import * as React from "react";
import { Panel } from "@/components/ui/panel";
import { OrderBookView, TapeList } from "@/components/market/OrderBookView";
import { useTrades } from "@/lib/hooks/use-market-data";
import { useWorkspaces } from "@/store/workspaces";
import { Input } from "@/components/ui/input";
import { TableSkeleton } from "@/components/ui/states";
import type { WidgetProps } from "./types";

function SymbolBar({ instance, symbol, setSymbol }: { instance: WidgetProps["instance"]; symbol: string; setSymbol: (s: string) => void }) {
  const updateConfig = useWorkspaces((s) => s.updateWidgetConfig);
  const [draft, setDraft] = React.useState(symbol);
  const [prevSymbol, setPrevSymbol] = React.useState(symbol);
  if (prevSymbol !== symbol) {
    setPrevSymbol(symbol);
    setDraft(symbol);
  }
  return (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        const sym = draft.trim().toUpperCase();
        if (sym && sym !== symbol) {
          setSymbol(sym);
          updateConfig(instance.id, { symbol: sym });
        }
      }}
    >
      <Input
        value={draft}
        onChange={(e) => setDraft(e.target.value.toUpperCase())}
        className="num h-5 w-24 text-[11px] font-bold text-accent"
        aria-label="Order book symbol"
      />
      <button type="submit" className="border border-border px-1 text-[9px] uppercase text-muted hover:bg-hover">Go</button>
    </form>
  );
}

export function OrderBookWidget({ instance }: WidgetProps) {
  const [symbol, setSymbol] = React.useState(String(instance.config.symbol ?? "BTCUSDT").toUpperCase());
  return (
    <Panel fill noPad title="Order Book & Depth" actions={<SymbolBar instance={instance} symbol={symbol} setSymbol={setSymbol} />}>
      <div className="h-full min-h-0">
        <OrderBookView symbol={symbol} showTape />
      </div>
    </Panel>
  );
}

export function TapeWidget({ instance }: WidgetProps) {
  const [symbol, setSymbol] = React.useState(String(instance.config.symbol ?? "BTCUSDT").toUpperCase());
  const { data, isLoading } = useTrades(symbol, true, 3500);
  return (
    <Panel fill noPad title="Time & Sales" actions={<SymbolBar instance={instance} symbol={symbol} setSymbol={setSymbol} />}>
      <div className="h-full min-h-0">
        {isLoading && <TableSkeleton rows={8} cols={3} />}
        {data && (data.supported ? <TapeList trades={data.trades} /> : (
          <div className="p-3 text-center text-[11px] text-faint">{data.reason}</div>
        ))}
      </div>
    </Panel>
  );
}
