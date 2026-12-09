"use client";

import * as React from "react";
import { BarChart3 } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Panel } from "@/components/ui/panel";
import { EquityCurve, RiskMetrics } from "@/components/market/PortfolioCharts";
import { usePaper } from "@/store/paper";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/states";
import { cn, formatPercent, formatPrice } from "@/lib/utils";

/** P&L attribution per symbol from realized fills + current positions. */
function PnlAttribution() {
  const trades = usePaper((s) => s.trades);
  const positions = usePaper((s) => s.positions);

  const rows = React.useMemo(() => {
    const map = new Map<string, { realized: number; fees: number; trades: number; wins: number; qty: number; avgPrice: number }>();
    for (const t of trades) {
      const e = map.get(t.symbol) ?? { realized: 0, fees: 0, trades: 0, wins: 0, qty: positions[t.symbol]?.qty ?? 0, avgPrice: positions[t.symbol]?.avgPrice ?? 0 };
      e.realized += t.realizedPnl;
      e.fees += t.fee;
      e.trades += 1;
      if (t.realizedPnl > 0) e.wins += 1;
      map.set(t.symbol, e);
    }
    return Array.from(map.entries())
      .map(([symbol, v]) => ({ symbol, ...v }))
      .sort((a, b) => b.realized - a.realized);
  }, [trades, positions]);

  if (rows.length === 0) {
    return <EmptyState title="No realized P&L yet" hint="Attribution builds from completed round-trips in the paper blotter." />;
  }

  const maxAbs = Math.max(...rows.map((r) => Math.abs(r.realized)), 1);

  return (
    <div className="overflow-auto">
      <Table>
        <THead>
          <tr>
            <Th>Symbol</Th>
            <Th align="right">Realized P&L</Th>
            <Th>Attribution</Th>
            <Th align="right">Fills</Th>
            <Th align="right">Win rate</Th>
            <Th align="right">Fees</Th>
          </tr>
        </THead>
        <tbody>
          {rows.map((r) => (
            <Tr key={r.symbol}>
              <Td align="left" className="font-bold">{r.symbol}</Td>
              <Td align="right" className={cn("font-medium", r.realized >= 0 ? "text-positive" : "text-negative")}>
                {formatPrice(r.realized)}
              </Td>
              <Td align="left" className="!px-1">
                <div className="relative h-2.5 w-full min-w-24 bg-hover">
                  <div className="absolute inset-y-0 left-1/2 w-px bg-border-strong" />
                  <div
                    className={cn("absolute inset-y-0", r.realized >= 0 ? "bg-positive/70" : "bg-negative/70")}
                    style={
                      r.realized >= 0
                        ? { left: "50%", width: `${(r.realized / maxAbs) * 50}%` }
                        : { right: "50%", width: `${(-r.realized / maxAbs) * 50}%` }
                    }
                  />
                </div>
              </Td>
              <Td align="right" className="text-muted">{r.trades}</Td>
              <Td align="right" className="text-muted">
                {r.wins > 0 || r.trades > 0 ? `${((r.wins / Math.max(1, r.trades)) * 100).toFixed(0)}%` : "—"}
              </Td>
              <Td align="right" className="text-muted">{formatPrice(r.fees)}</Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}

/** Realized P&L by calendar month from the blotter. */
function MonthlyReturns() {
  const trades = usePaper((s) => s.trades);
  const months = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const t of trades) {
      const key = new Date(t.time).toISOString().slice(0, 7);
      map.set(key, (map.get(key) ?? 0) + t.realizedPnl);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12);
  }, [trades]);

  if (months.length === 0) return <EmptyState title="No monthly data" hint="Realized results aggregate here by calendar month." />;
  const maxAbs = Math.max(...months.map(([, v]) => Math.abs(v)), 1);

  return (
    <div className="flex h-full flex-col justify-end gap-1 p-2">
      {months.map(([month, v]) => (
        <div key={month} className="flex items-center gap-2 text-[10px]">
          <span className="num w-14 text-muted">{month}</span>
          <div className="relative h-3.5 flex-1 bg-hover">
            <div
              className={cn("absolute inset-y-0", v >= 0 ? "bg-positive/70" : "bg-negative/70")}
              style={v >= 0 ? { left: "50%", width: `${(v / maxAbs) * 50}%` } : { right: "50%", width: `${(-v / maxAbs) * 50}%` }}
            />
            <div className="absolute inset-y-0 left-1/2 w-px bg-border-strong" />
          </div>
          <span className={cn("num w-20 text-right font-medium", v >= 0 ? "text-positive" : "text-negative")}>
            {formatPrice(v)}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  const trades = usePaper((s) => s.trades);
  const wins = trades.filter((t) => t.realizedPnl > 0).length;
  const closed = trades.filter((t) => t.realizedPnl !== 0).length;

  return (
    <PageShell
      title="Analytics"
      subtitle="Performance & risk analytics for the simulated book"
      icon={<BarChart3 />}
      actions={
        <span className="num text-[10px] text-faint">
          closing fills with P&L: {closed} · win rate {closed > 0 ? formatPercent((wins / closed) * 100, 0) : "—"}
        </span>
      }
    >
      <div className="grid grid-cols-1 gap-2 p-2 xl:grid-cols-2">
        <Panel title="Equity Curve & Drawdown">
          <EquityCurve height={170} showDrawdown />
        </Panel>
        <Panel title="Risk Metrics">
          <RiskMetrics />
          <p className="mt-2 text-[10px] leading-4 text-faint">
            Metrics derive from equity snapshots recorded while the terminal runs (≈1/min). Annualization assumes a
            390-minute session; treat them as relative indicators of the simulation, not audited fund statistics.
          </p>
        </Panel>
        <Panel noPad title="P&L Attribution by Symbol">
          <div className="max-h-80 overflow-auto">
            <PnlAttribution />
          </div>
        </Panel>
        <Panel title="Realized P&L by Month">
          <MonthlyReturns />
        </Panel>
      </div>
    </PageShell>
  );
}

