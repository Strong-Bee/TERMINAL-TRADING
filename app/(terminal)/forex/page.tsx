"use client";

import * as React from "react";
import { Banknote } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Panel } from "@/components/ui/panel";
import { LiveQuoteTable } from "@/components/market/LiveQuoteTable";
import { TradingChart } from "@/components/chart/TradingChart";
import { EconomicCalendarView } from "@/components/market/EconomicCalendarView";
import { useLiveQuotes, useSessions } from "@/lib/hooks/use-market-data";
import { FOREX_PAIRS } from "@/lib/market-data/universe";
import { cn, formatPercent } from "@/lib/utils";

const FX_SYMBOLS = FOREX_PAIRS.map((f) => f.symbol);

/**
 * Currency strength meter derived from live pair changes:
 * for each currency, average the % change of all pairs containing it
 * (signed by whether it's the base or quote leg).
 */
function CurrencyStrength() {
  const { quotes } = useLiveQuotes(FX_SYMBOLS, { refetchIntervalMs: 30_000 });

  const strengths = React.useMemo(() => {
    const acc = new Map<string, { sum: number; n: number }>();
    const bump = (cur: string, v: number) => {
      const e = acc.get(cur) ?? { sum: 0, n: 0 };
      e.sum += v;
      e.n += 1;
      acc.set(cur, e);
    };
    for (const q of quotes) {
      if (q.changePercent == null) continue;
      const m = q.symbol.match(/^([A-Z]{3})([A-Z]{3})=X$/);
      if (!m) continue;
      bump(m[1], q.changePercent);
      bump(m[2], -q.changePercent);
    }
    return Array.from(acc.entries())
      .filter(([c]) => c !== "CN" && c !== "ID" && c !== "SE") // keep display tight
      .map(([currency, { sum, n }]) => ({ currency, strength: n > 0 ? sum / n : 0 }))
      .sort((a, b) => b.strength - a.strength);
  }, [quotes]);

  const maxAbs = Math.max(...strengths.map((s) => Math.abs(s.strength)), 0.01);

  return (
    <div className="space-y-1 p-2">
      {strengths.map((s) => (
        <div key={s.currency} className="flex items-center gap-2 text-[11px]">
          <span className="num w-8 font-bold text-foreground">{s.currency}</span>
          <div className="relative h-2.5 flex-1 bg-hover">
            <div className="absolute inset-y-0 left-1/2 w-px bg-border-strong" />
            <div
              className={cn("absolute inset-y-0", s.strength >= 0 ? "bg-positive/70" : "bg-negative/70")}
              style={
                s.strength >= 0
                  ? { left: "50%", width: `${(s.strength / maxAbs) * 50}%` }
                  : { right: "50%", width: `${(-s.strength / maxAbs) * 50}%` }
              }
            />
          </div>
          <span className={cn("num w-14 text-right", s.strength >= 0 ? "text-positive" : "text-negative")}>
            {formatPercent(s.strength)}
          </span>
        </div>
      ))}
      <div className="pt-1 text-[9px] leading-3 text-faint">
        Derived live from pair changes: base-currency change counted positive, quote-currency negative, averaged per currency.
      </div>
    </div>
  );
}

function SessionBoard() {
  const { fx, sessions } = useSessions();
  return (
    <div className="grid grid-cols-2 gap-1.5 p-2 sm:grid-cols-4">
      {fx.map((s) => (
        <div key={s.name} className="border border-border bg-surface p-2">
          <div className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", s.open ? "bg-positive pulse-dot" : "bg-faint")} />
            <span className="text-xs font-bold text-foreground">{s.name}</span>
          </div>
          <div className="num mt-0.5 text-[9px] text-faint">{s.range}</div>
          <div className={cn("text-[10px] font-medium uppercase", s.open ? "text-positive" : "text-muted")}>
            {s.open ? "Open" : "Closed"}
          </div>
        </div>
      ))}
      <div className="col-span-2 border border-border bg-surface p-2 sm:col-span-4">
        <div className="text-[9px] font-bold uppercase tracking-widest text-faint">Equity venues</div>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {sessions.map((s) => (
            <span key={s.name} className="flex items-center gap-1 border border-border bg-panel px-1.5 py-0.5 text-[10px]">
              <span className={cn("size-1.5 rounded-full", s.state === "open" ? "bg-positive" : s.state === "closed" ? "bg-faint" : "bg-accent")} />
              <span className="text-foreground">{s.name}</span>
              <span className="text-faint">{s.nextEvent}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ForexPage() {
  const [pair, setPair] = React.useState("EURUSD=X");

  return (
    <PageShell
      title="Forex Terminal"
      subtitle="Majors & crosses · currency strength · global sessions"
      icon={<Banknote />}
    >
      <div className="grid h-full min-h-0 grid-cols-1 gap-2 p-2 xl:grid-cols-[1fr_360px]">
        <div className="flex min-h-0 flex-col gap-2">
          <Panel title={`Chart — ${pair}`} className="h-80 shrink-0 xl:h-auto xl:min-h-0 xl:flex-1">
            <TradingChart symbol={pair} />
          </Panel>
          <Panel fill noPad title="Currency Pairs (live)" className="min-h-56">
            <LiveQuoteTable
              symbols={FX_SYMBOLS}
              columns={["watch", "name", "price", "change", "changePct", "open", "high", "low", "dayRange"]}
              refetchMs={20_000}
              onRowClick={(s) => setPair(s)}
            />
          </Panel>
        </div>
        <div className="flex min-h-0 flex-col gap-2">
          <Panel title="Currency Strength (derived)" className="shrink-0">
            <CurrencyStrength />
          </Panel>
          <Panel title="Sessions" className="shrink-0">
            <SessionBoard />
          </Panel>
          <Panel fill noPad title="FX-relevant economic events" className="min-h-56">
            <EconomicCalendarView compact />
          </Panel>
        </div>
      </div>
    </PageShell>
  );
}

