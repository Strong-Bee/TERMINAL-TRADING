"use client";

import * as React from "react";
import { TradingChart } from "@/components/chart/TradingChart";
import { useWorkspaces } from "@/store/workspaces";
import type { WidgetProps } from "./types";

/** Advanced chart widget — symbol is stored in widget config. */
export function ChartWidget({ instance }: WidgetProps) {
  const updateConfig = useWorkspaces((s) => s.updateWidgetConfig);
  const symbol = String(instance.config.symbol ?? "BTCUSDT").toUpperCase();
  const [draft, setDraft] = React.useState(symbol);
  const [prevSymbol, setPrevSymbol] = React.useState(symbol);

  // keep the input in sync when the widget config symbol changes elsewhere
  if (prevSymbol !== symbol) {
    setPrevSymbol(symbol);
    setDraft(symbol);
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      <div className="flex h-7 shrink-0 items-center gap-1 border-b border-border px-1.5">
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            const sym = draft.trim().toUpperCase();
            if (sym && sym !== symbol) updateConfig(instance.id, { symbol: sym });
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value.toUpperCase())}
            className="num h-5 w-28 border border-border bg-background px-1.5 text-[11px] font-bold text-accent outline-none focus:border-ring"
            spellCheck={false}
            aria-label="Chart symbol"
          />
          <button type="submit" className="border border-border px-1 text-[9px] uppercase text-muted hover:bg-hover hover:text-foreground">
            Go
          </button>
        </form>
        <span className="ml-1 text-[9px] text-faint">F fullscreen · Esc cancels drawing</span>
      </div>
      <div className="min-h-0 flex-1">
        <TradingChart symbol={symbol} />
      </div>
    </div>
  );
}
