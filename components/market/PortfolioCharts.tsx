"use client";

import * as React from "react";
import { usePaper, derivePositions, STARTING_CASH, type EquitySnapshot } from "@/store/paper";
import { useLiveQuotes } from "@/lib/hooks/use-market-data";
import { useNow } from "@/lib/hooks/use-now";
import { cn, formatCompact, formatPercent, formatPrice } from "@/lib/utils";
import { EmptyState } from "@/components/ui/states";

/* ------------------------------------------------------------------ */
/* Equity curve                                                        */
/* ------------------------------------------------------------------ */

export function EquityCurve({ height = 160, showDrawdown = false }: { height?: number; showDrawdown?: boolean }) {
  const equity = usePaper((s) => s.equity);
  const positions = usePaper((s) => s.positions);
  const symbols = React.useMemo(() => Object.values(positions).filter((p) => p.qty !== 0).map((p) => p.symbol), [positions]);
  const { quotes } = useLiveQuotes(symbols, { refetchIntervalMs: 15_000 });
  const now = useNow(30_000);

  // append a live point so the curve always reaches "now"
  const series = React.useMemo(() => {
    const prices: Record<string, number> = {};
    for (const q of quotes) if (q.price != null) prices[q.symbol] = q.price;
    let liveValue = 0;
    for (const p of Object.values(positions)) liveValue += p.qty * (prices[p.symbol] ?? p.avgPrice);
    const cash = usePaper.getState().cash;
    const points = [...equity];
    if (now > 0 && (points.length === 0 || now - points[points.length - 1].t > 30_000)) {
      points.push({ t: now, equity: cash + liveValue, cash });
    }
    return points;
  }, [equity, positions, quotes, now]);

  if (series.length < 2) {
    return (
      <EmptyState
        title="Not enough history yet"
        hint="Equity snapshots accrue while the terminal is open (one per minute). Trade and keep the tab running to build the curve."
      />
    );
  }

  return <LineChart series={series} height={height} showDrawdown={showDrawdown} />;
}

export function LineChart({
  series,
  height = 160,
  showDrawdown = false,
  baseline = STARTING_CASH,
}: {
  series: EquitySnapshot[];
  height?: number;
  showDrawdown?: boolean;
  baseline?: number;
}) {
  const W = 600;
  const eqH = showDrawdown ? height * 0.62 : height;
  const ddH = showDrawdown ? height * 0.3 : 0;

  const values = series.map((s) => s.equity);
  const min = Math.min(...values, baseline);
  const max = Math.max(...values, baseline);
  const range = max - min || 1;
  const t0 = series[0].t;
  const t1 = series[series.length - 1].t;
  const tRange = t1 - t0 || 1;

  const x = (t: number) => ((t - t0) / tRange) * W;
  const y = (v: number) => eqH - 4 - ((v - min) / range) * (eqH - 10);

  const line = series.map((s, i) => `${i === 0 ? "M" : "L"}${x(s.t).toFixed(1)},${y(s.equity).toFixed(1)}`).join(" ");
  const area = `${line} L${W},${eqH} L0,${eqH} Z`;

  // drawdown series (cumulative peak via reduce → no closure mutation)
  const drawdowns = values.reduce<{ peak: number; dd: number[] }>(
    (acc, v) => {
      const peak = Math.max(acc.peak, v);
      acc.dd.push(peak > 0 ? ((v - peak) / peak) * 100 : 0);
      return { peak, dd: acc.dd };
    },
    { peak: -Infinity, dd: [] },
  ).dd;
  const ddMin = Math.min(...drawdowns, -0.001);

  const last = values[values.length - 1];
  const up = last >= baseline;

  return (
    <div className="w-full">
      <svg width="100%" height={height} viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="block">
        <defs>
          <linearGradient id="eqgrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={up ? "var(--positive)" : "var(--negative)"} stopOpacity="0.28" />
            <stop offset="100%" stopColor={up ? "var(--positive)" : "var(--negative)"} stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* baseline */}
        <line x1={0} x2={W} y1={y(baseline)} y2={y(baseline)} stroke="var(--border-strong)" strokeDasharray="4 3" strokeWidth={1} />
        <path d={area} fill="url(#eqgrad)" />
        <path d={line} fill="none" stroke={up ? "var(--positive)" : "var(--negative)"} strokeWidth={1.5} />
        {showDrawdown && (
          <g transform={`translate(0,${eqH + 6})`}>
            <line x1={0} x2={W} y1={0} y2={0} stroke="var(--border)" strokeWidth={1} />
            {drawdowns.map((d, i) => {
              const hgt = (d / ddMin) * (ddH - 8);
              return (
                <rect
                  key={i}
                  x={x(series[i].t)}
                  y={0}
                  width={Math.max(1, W / series.length)}
                  height={Math.max(0, hgt)}
                  fill="rgba(240,68,82,0.55)"
                />
              );
            })}
          </g>
        )}
      </svg>
      <div className="num flex justify-between text-[9px] text-faint">
        <span>{new Date(t0).toLocaleString("en-GB", { hour12: false })}</span>
        <span>
          peak {formatPrice(Math.max(...values))} · trough {formatPrice(Math.min(...values))}
          {showDrawdown && ` · max DD ${formatPercent(Math.min(...drawdowns))}`}
        </span>
        <span>{new Date(t1).toLocaleString("en-GB", { hour12: false })}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Allocation donut                                                    */
/* ------------------------------------------------------------------ */

const DONUT_COLORS = ["#F0B90B", "#3B82F6", "#00C087", "#F04452", "#A78BFA", "#F97316", "#22D3EE", "#84CC16", "#E879F9", "#64748B"];

export function AllocationDonut({ size = 150 }: { size?: number }) {
  const positions = usePaper((s) => s.positions);
  const cash = usePaper((s) => s.cash);
  const symbols = React.useMemo(() => Object.values(positions).filter((p) => p.qty !== 0).map((p) => p.symbol), [positions]);
  const { quotes } = useLiveQuotes(symbols, { refetchIntervalMs: 20_000 });
  const prices = React.useMemo(() => {
    const m: Record<string, number> = {};
    for (const q of quotes) if (q.price != null) m[q.symbol] = q.price;
    return m;
  }, [quotes]);
  const rows = React.useMemo(() => derivePositions(positions, prices), [positions, prices]);

  const slices = React.useMemo(() => {
    const items = rows
      .map((r) => ({ label: r.symbol, value: Math.abs(r.marketValue ?? 0) }))
      .filter((i) => i.value > 0)
      .sort((a, b) => b.value - a.value);
    const total = items.reduce((s, i) => s + i.value, 0) + Math.max(0, cash);
    if (total <= 0) return [];
    const withCash = cash > 0 ? [...items, { label: "Cash", value: cash }] : items;
    // Precompute cumulative percentage offset so the render map stays pure.
    let acc = 0;
    return withCash.map((i) => {
      const pct = (i.value / total) * 100;
      const slice = { ...i, pct, offsetPct: acc };
      acc += pct;
      return slice;
    });
  }, [rows, cash]);

  if (slices.length === 0) {
    return <EmptyState title="No allocation" hint="Open a position to see allocation." />;
  }

  const R = 56;
  const C = 2 * Math.PI * R;

  return (
    <div className="flex items-center gap-4">
      <svg width={size} height={size} viewBox="0 0 140 140" className="shrink-0">
        <g transform="rotate(-90 70 70)">
          {slices.map((s, i) => {
            const len = (s.pct / 100) * C;
            return (
              <circle
                key={s.label}
                cx={70} cy={70} r={R}
                fill="none"
                stroke={s.label === "Cash" ? "#5B6879" : DONUT_COLORS[i % DONUT_COLORS.length]}
                strokeWidth={18}
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={-(s.offsetPct / 100) * C}
              />
            );
          })}
        </g>
      </svg>
      <div className="min-w-0 flex-1 space-y-0.5">
        {slices.slice(0, 8).map((s, i) => (
          <div key={s.label} className="flex items-center gap-1.5 text-[11px]">
            <span
              className="size-2 shrink-0"
              style={{ background: s.label === "Cash" ? "#5B6879" : DONUT_COLORS[i % DONUT_COLORS.length] }}
            />
            <span className="num min-w-14 truncate font-medium text-foreground">{s.label}</span>
            <span className="num ml-auto text-muted">{s.pct.toFixed(1)}%</span>
            <span className="num hidden w-16 text-right text-faint sm:inline">{formatCompact(s.value)}</span>
          </div>
        ))}
        {slices.length > 8 && <div className="text-[10px] text-faint">+{slices.length - 8} more…</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Risk metrics (computed from the paper account's own history)         */
/* ------------------------------------------------------------------ */

export function RiskMetrics() {
  const equity = usePaper((s) => s.equity);

  const metrics = React.useMemo(() => {
    if (equity.length < 10) return null;
    const values = equity.map((e) => e.equity);
    const returns: number[] = [];
    for (let i = 1; i < values.length; i++) {
      if (values[i - 1] > 0) returns.push(values[i] / values[i - 1] - 1);
    }
    if (returns.length < 5) return null;
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1);
    const std = Math.sqrt(variance);
    // snapshots are ~1/min while open; annualize loosely per session for comparability
    const periodsPerYear = 390; // trading minutes/day
    const annualizedReturn = mean * periodsPerYear * 100;
    const annualizedVol = std * Math.sqrt(periodsPerYear) * 100;
    const sharpe = std > 0 ? (mean / std) * Math.sqrt(periodsPerYear) : null;
    let peak = -Infinity;
    let maxDD = 0;
    for (const v of values) {
      peak = Math.max(peak, v);
      maxDD = Math.min(maxDD, (v - peak) / peak);
    }
    const wins = returns.filter((r) => r > 0).length;
    return {
      totalReturnPct: ((values[values.length - 1] - values[0]) / values[0]) * 100,
      annualizedVolPct: annualizedVol,
      annualizedReturnPct: annualizedReturn,
      sharpe,
      maxDrawdownPct: maxDD * 100,
      winRatePct: (wins / returns.length) * 100,
      samples: returns.length,
    };
  }, [equity]);

  if (!metrics) {
    return (
      <EmptyState
        title="Insufficient history"
        hint="Risk metrics compute from equity snapshots (≈10 minutes of terminal runtime with open positions)."
      />
    );
  }

  const items: Array<[string, string, string?]> = [
    ["Total Return", `${metrics.totalReturnPct >= 0 ? "+" : ""}${metrics.totalReturnPct.toFixed(2)}%`, metrics.totalReturnPct >= 0 ? "text-positive" : "text-negative"],
    ["Max Drawdown", `${metrics.maxDrawdownPct.toFixed(2)}%`, "text-negative"],
    ["Volatility (ann.)", `${metrics.annualizedVolPct.toFixed(2)}%`],
    ["Sharpe (ann.)", metrics.sharpe != null ? metrics.sharpe.toFixed(2) : "—"],
    ["Win rate", `${metrics.winRatePct.toFixed(1)}%`],
    ["Samples", String(metrics.samples)],
  ];

  return (
    <div className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-3">
      {items.map(([label, value, cls]) => (
        <div key={label} className="bg-panel p-2">
          <div className="text-[9px] uppercase tracking-wider text-faint">{label}</div>
          <div className={cn("num mt-0.5 text-sm font-bold", cls ?? "text-foreground")}>{value}</div>
        </div>
      ))}
    </div>
  );
}

export { formatPrice };
