"use client";

import * as React from "react";
import { Briefcase } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Panel } from "@/components/ui/panel";
import { AccountSummaryBar, PositionsTable, TradesTable } from "@/components/market/PositionsTable";
import { AllocationDonut, EquityCurve, RiskMetrics } from "@/components/market/PortfolioCharts";
import { usePaper } from "@/store/paper";
import { useChart } from "@/lib/hooks/use-market-data";
import { US_LARGE_CAPS, IDX_STOCKS } from "@/lib/market-data/universe";
import type { EquitySnapshot } from "@/store/paper";

const SECTOR_MAP = new Map<string, string>([
  ...US_LARGE_CAPS.map((s) => [s.symbol, s.sector] as [string, string]),
  ...IDX_STOCKS.map((s) => [s.symbol, s.sector] as [string, string]),
]);

/** Benchmark comparison: paper equity vs ^GSPC buy & hold, normalized to 100. */
function BenchmarkComparison() {
  const equity = usePaper((s) => s.equity);
  const { data } = useChart("^GSPC", "1d", 400);

  const series = React.useMemo<{ equity: EquitySnapshot[]; spx: EquitySnapshot[] } | null>(() => {
    if (!data?.candles?.length || equity.length < 2) return null;
    const start = equity[0].t;
    // daily equity points (last snapshot per day)
    const byDay = new Map<string, EquitySnapshot>();
    for (const e of equity) {
      const day = new Date(e.t).toISOString().slice(0, 10);
      byDay.set(day, e);
    }
    const eqDaily = Array.from(byDay.values()).filter((e) => e.t >= start);
    if (eqDaily.length < 2) return null;
    // spx closes from the same window
    const spxCandles = data.candles.filter((c) => c.time * 1000 >= start - 5 * 86400000);
    if (spxCandles.length < 2) return null;
    const eqBase = eqDaily[0].equity || 1;
    const spxBase = spxCandles[0].close || 1;
    return {
      equity: eqDaily.map((e) => ({ ...e, equity: (e.equity / eqBase) * 100 })),
      spx: spxCandles.map((c) => ({ t: c.time * 1000, equity: (c.close / spxBase) * 100, cash: 0 })),
    };
  }, [equity, data]);

  if (!series) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-center text-[11px] leading-4 text-faint">
        Comparison needs at least two days of equity snapshots plus S&P 500 history since the first snapshot.
      </div>
    );
  }

  // merge onto the equity timeline for a single chart
  const spxAt = (t: number) => {
    let best = series.spx[0];
    for (const p of series.spx) {
      if (p.t <= t) best = p;
      else break;
    }
    return best.equity;
  };
  const combined = series.equity.map((e) => ({ ...e, equity: e.equity }));
  const bench = combined.map((e) => ({ t: e.t, equity: spxAt(e.t), cash: 0 }));
  const lastEq = combined[combined.length - 1].equity;
  const lastB = bench[bench.length - 1].equity;

  return (
    <div className="flex h-full flex-col">
      <div className="num flex items-center gap-3 px-2 pt-1 text-[10px]">
        <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-accent" /> Paper equity <b className={lastEq >= 100 ? "text-positive" : "text-negative"}>{lastEq.toFixed(1)}</b></span>
        <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-info" /> S&P 500 <b className={lastB >= 100 ? "text-positive" : "text-negative"}>{lastB.toFixed(1)}</b></span>
        <span className="text-faint">(indexed to 100)</span>
      </div>
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0">
          <NormalizedDualLine equity={combined} bench={bench} />
        </div>
      </div>
    </div>
  );
}

function NormalizedDualLine({ equity, bench }: { equity: EquitySnapshot[]; bench: EquitySnapshot[] }) {
  const W = 600;
  const H = 150;
  const all = [...equity.map((e) => e.equity), ...bench.map((e) => e.equity), 100];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const range = max - min || 1;
  const t0 = equity[0].t;
  const t1 = equity[equity.length - 1].t;
  const tRange = t1 - t0 || 1;
  const x = (t: number) => ((t - t0) / tRange) * W;
  const y = (v: number) => H - 6 - ((v - min) / range) * (H - 14);
  const path = (pts: EquitySnapshot[]) => pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t).toFixed(1)},${y(p.equity).toFixed(1)}`).join(" ");
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <line x1={0} x2={W} y1={y(100)} y2={y(100)} stroke="var(--border-strong)" strokeDasharray="4 3" />
      <path d={path(bench)} fill="none" stroke="var(--info)" strokeWidth={1.25} opacity={0.9} />
      <path d={path(equity)} fill="none" stroke="var(--accent)" strokeWidth={1.75} />
    </svg>
  );
}

/** Sector exposure bars derived from open positions + reference sector map. */
function SectorExposure() {
  const positions = usePaper((s) => s.positions);
  const rows = React.useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const p of Object.values(positions)) {
      if (p.qty === 0) continue;
      const sector = SECTOR_MAP.get(p.symbol) ?? "Other / Non-US";
      const v = Math.abs(p.qty * p.avgPrice); // cost-basis weight (price-independent)
      map.set(sector, (map.get(sector) ?? 0) + v);
      total += v;
    }
    if (total === 0) return [];
    return Array.from(map.entries())
      .map(([sector, value]) => ({ sector, value, pct: (value / total) * 100 }))
      .sort((a, b) => b.value - a.value);
  }, [positions]);

  if (rows.length === 0) {
    return <div className="p-3 text-[11px] text-faint">Open positions to see sector exposure (cost-basis weighted).</div>;
  }

  return (
    <div className="space-y-1 p-2">
      {rows.map((r) => (
        <div key={r.sector}>
          <div className="flex justify-between text-[10px]">
            <span className="text-muted">{r.sector}</span>
            <span className="num text-foreground">{r.pct.toFixed(1)}%</span>
          </div>
          <div className="h-1.5 w-full bg-hover">
            <div className="h-full bg-accent/70" style={{ width: `${r.pct}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function PortfolioPage() {
  const trades = usePaper((s) => s.trades);
  const positions = usePaper((s) => s.positions);
  const openCount = Object.values(positions).filter((p) => p.qty !== 0).length;

  return (
    <PageShell
      title="Portfolio"
      subtitle="Simulated account — allocation, performance, risk and transaction history"
      icon={<Briefcase />}
      actions={<span className="num text-[10px] text-faint">{openCount} open · {trades.length} fills</span>}
    >
      <div className="flex h-full min-h-0 flex-col">
        <AccountSummaryBar />
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-auto p-2 xl:grid-cols-3">
          <Panel title="Asset Allocation" className="min-h-56">
            <AllocationDonut size={140} />
          </Panel>
          <Panel title="Equity Curve & Drawdown" className="min-h-56 xl:col-span-2">
            <EquityCurve height={150} showDrawdown />
          </Panel>
          <Panel title="Performance vs S&P 500" className="min-h-56 xl:col-span-2">
            <BenchmarkComparison />
          </Panel>
          <Panel title="Sector Exposure" className="min-h-56">
            <SectorExposure />
          </Panel>
          <Panel title="Risk Metrics (from snapshot history)" className="min-h-52 xl:col-span-1">
            <RiskMetrics />
          </Panel>
          <Panel fill noPad title="Positions" className="xl:col-span-2">
            <div className="max-h-72 overflow-auto">
              <PositionsTable />
            </div>
          </Panel>
        </div>
        <div className="shrink-0 px-2 pb-2">
          <Panel title="Transaction History" noPad>
            <div className="max-h-64 overflow-auto">
              <TradesTable />
            </div>
          </Panel>
        </div>
      </div>
    </PageShell>
  );
}

