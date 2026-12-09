"use client";

import * as React from "react";
import { Layers, Info } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Panel, DataStatusBadge } from "@/components/ui/panel";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { TableSkeleton, ErrorState } from "@/components/ui/states";
import { Input, Label, NumberInput } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFunding, useLiveQuotes } from "@/lib/hooks/use-market-data";
import { useNow } from "@/lib/hooks/use-now";
import { blackScholes, impliedVolatility, historicalVolatility } from "@/lib/market-data/indicators";
import { useChart } from "@/lib/hooks/use-market-data";
import { COMMODITIES, MAJOR_CRYPTOS } from "@/lib/market-data/universe";
import { cn, formatCompact, formatPrice } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Funding & open interest table (real Binance USDⓈ-M data)             */
/* ------------------------------------------------------------------ */

function FundingTable() {
  const symbols = React.useMemo(() => [...MAJOR_CRYPTOS], []);
  const { data, isLoading, error, refetch } = useFunding(symbols);
  const now = useNow(30_000);

  if (isLoading) return <TableSkeleton rows={8} cols={6} />;
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <div className="h-full overflow-auto">
      <Table>
        <THead>
          <tr>
            <Th>Perpetual</Th>
            <Th align="right">Mark</Th>
            <Th align="right">Index</Th>
            <Th align="right">Funding</Th>
            <Th align="right">Next Funding</Th>
            <Th align="right">Open Interest</Th>
            <Th align="right">OI Value</Th>
            <Th align="right">Long/Short</Th>
          </tr>
        </THead>
        <tbody>
          {(data ?? []).map((f) => {
            const ms = f.nextFundingTime && now > 0 ? f.nextFundingTime - now : null;
            return (
              <Tr key={f.symbol}>
                <Td align="left" className="font-bold">{f.symbol}</Td>
                <Td align="right">{formatPrice(f.markPrice)}</Td>
                <Td align="right" className="text-muted">{formatPrice(f.indexPrice)}</Td>
                <Td align="right" className={cn("font-bold", (f.fundingRate ?? 0) >= 0 ? "text-positive" : "text-negative")}>
                  {f.fundingRate != null ? `${(f.fundingRate * 100).toFixed(4)}%` : "—"}
                </Td>
                <Td align="right" className="text-muted">
                  {ms != null && ms > 0
                    ? `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m`
                    : "—"}
                </Td>
                <Td align="right" className="text-muted">{formatCompact(f.openInterest)}</Td>
                <Td align="right">{formatCompact(f.openInterestValue)}</Td>
                <Td align="right" className="text-muted">{f.longShortRatio != null ? f.longShortRatio.toFixed(3) : "—"}</Td>
              </Tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Black-Scholes greeks calculator / IV solver                          */
/* ------------------------------------------------------------------ */

function GreeksCalculator() {
  const [underlying, setUnderlying] = React.useState("BTCUSDT");
  const [strikeOverride, setStrikeOverride] = React.useState<number | "">("");
  const [days, setDays] = React.useState(30);
  const [volOverride, setVolOverride] = React.useState<number | "">("");
  const [optType, setOptType] = React.useState<"call" | "put">("call");
  const [marketPrice, setMarketPrice] = React.useState<number | "">("");

  const { quotes } = useLiveQuotes([underlying, "^TNX"], { refetchIntervalMs: 30_000 });
  const spot = quotes.find((q) => q.symbol === underlying)?.price ?? null;
  const tnx = quotes.find((q) => q.symbol === "^TNX")?.price ?? null; // 10Y yield in %
  const riskFree = (tnx ?? 4.5) / 100;

  const { data: hist } = useChart(underlying, "1d", 60);
  const hv = React.useMemo(() => {
    if (!hist?.candles?.length) return null;
    return historicalVolatility(hist.candles.map((c) => c.close), 30);
  }, [hist]);

  // Render-derived suggestions: strike follows live spot, vol follows HV(30);
  // user-entered overrides always win.
  const strike: number | "" = strikeOverride !== "" ? strikeOverride : spot != null ? Math.round(spot * 100) / 100 : "";
  const volPct: number | "" = volOverride !== "" ? volOverride : hv != null ? Math.round(hv * 10) / 10 : "";

  const T = days / 365;
  const result = React.useMemo(() => {
    if (spot == null || !strike || !volPct || days <= 0) return null;
    return blackScholes({ spot, strike: Number(strike), yearsToExpiry: T, riskFreeRate: riskFree, volatility: Number(volPct) / 100, type: optType });
  }, [spot, strike, volPct, days, riskFree, optType, T]);

  const iv = React.useMemo(() => {
    if (spot == null || !strike || !marketPrice || days <= 0) return null;
    return impliedVolatility(Number(marketPrice), { spot, strike: Number(strike), yearsToExpiry: T, riskFreeRate: riskFree, type: optType });
  }, [spot, strike, marketPrice, days, riskFree, optType, T]);

  return (
    <div className="grid grid-cols-1 gap-3 p-2 lg:grid-cols-2">
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor="g-under">Underlying</Label>
            <Input
              id="g-under"
              className="num mt-0.5 uppercase"
              value={underlying}
              onChange={(e) => { setUnderlying(e.target.value.toUpperCase()); setStrikeOverride(""); setVolOverride(""); }}
            />
          </div>
          <div>
            <Label>Type</Label>
            <Select value={optType} onValueChange={(v) => setOptType(v as "call" | "put")}>
              <SelectTrigger className="mt-0.5"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="call">Call</SelectItem>
                <SelectItem value="put">Put</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="g-spot">Spot (live)</Label>
            <div className="num mt-0.5 flex h-7 items-center border border-border bg-surface px-2 text-xs text-foreground">
              {spot != null ? formatPrice(spot) : "waiting…"}
            </div>
          </div>
          <div>
            <Label htmlFor="g-strike">Strike</Label>
            <NumberInput id="g-strike" className="mt-0.5" step="any" value={strike} onChange={(e) => setStrikeOverride(e.target.value === "" ? "" : parseFloat(e.target.value))} />
          </div>
          <div>
            <Label htmlFor="g-days">Days to expiry</Label>
            <NumberInput id="g-days" className="mt-0.5" min={1} value={days} onChange={(e) => setDays(parseInt(e.target.value, 10) || 1)} />
          </div>
          <div>
            <Label htmlFor="g-vol">Volatility % (IV/HV)</Label>
            <NumberInput id="g-vol" className="mt-0.5" step="any" suffix="%" value={volPct} onChange={(e) => setVolOverride(e.target.value === "" ? "" : parseFloat(e.target.value))} />
          </div>
          <div>
            <Label>Risk-free (live ^TNX)</Label>
            <div className="num mt-0.5 flex h-7 items-center border border-border bg-surface px-2 text-xs text-foreground">
              {(riskFree * 100).toFixed(2)}%
            </div>
          </div>
          <div>
            <Label>HV(30) computed</Label>
            <div className="num mt-0.5 flex h-7 items-center border border-border bg-surface px-2 text-xs text-foreground">
              {hv != null ? `${hv.toFixed(1)}%` : "insufficient history"}
            </div>
          </div>
        </div>
        <div className="border border-info/30 bg-info/5 p-2 text-[10px] leading-4 text-info">
          <Info className="mr-1 inline size-3" />
          Greeks are computed with Black–Scholes from the live spot, live 10-year Treasury yield and the volatility you
          supply (pre-filled with realized HV(30) when enough history exists). Nothing is displayed until inputs are sufficient.
        </div>
      </div>

      <div className="space-y-2">
        {result ? (
          <div className="grid grid-cols-3 gap-px border border-border bg-border">
            <Metric label="Theo Price" value={formatPrice(result.price)} accent />
            <Metric label="Delta" value={result.delta.toFixed(4)} />
            <Metric label="Gamma" value={result.gamma.toFixed(6)} />
            <Metric label="Theta /day" value={result.theta.toFixed(3)} />
            <Metric label="Vega /1%" value={result.vega.toFixed(3)} />
            <Metric label="Rho /1%" value={result.rho.toFixed(3)} />
          </div>
        ) : (
          <div className="border border-border bg-surface p-4 text-center text-[11px] text-faint">
            Enter spot-backed inputs to compute greeks.
          </div>
        )}

        {/* IV solver */}
        <div className="border border-border bg-surface p-2">
          <Label htmlFor="g-mkt">Implied volatility solver — option market price</Label>
          <div className="mt-1 flex items-center gap-2">
            <NumberInput id="g-mkt" className="max-w-36" step="any" placeholder="e.g. 1250" value={marketPrice} onChange={(e) => setMarketPrice(e.target.value === "" ? "" : parseFloat(e.target.value))} />
            <Button size="sm" variant="outline" onClick={() => setMarketPrice("")}>Clear</Button>
            {iv != null && (
              <span className="num text-sm font-bold text-accent">IV ≈ {(iv * 100).toFixed(2)}%</span>
            )}
            {marketPrice !== "" && iv == null && spot != null && (
              <span className="text-[10px] text-negative">No IV solution for these inputs</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="bg-panel p-2">
      <div className="text-[9px] uppercase tracking-wider text-faint">{label}</div>
      <div className={cn("num mt-0.5 text-sm font-bold", accent ? "text-accent" : "text-foreground")}>{value}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Futures reference board                                              */
/* ------------------------------------------------------------------ */

function FuturesBoard() {
  const symbols = React.useMemo(() => COMMODITIES.map((c) => c.symbol), []);
  const { quotes } = useLiveQuotes(symbols, { refetchIntervalMs: 30_000 });
  return (
    <div className="grid grid-cols-2 gap-1.5 p-2 sm:grid-cols-3 lg:grid-cols-5">
      {quotes.map((q) => (
        <div key={q.symbol} className="border border-border bg-surface p-2">
          <div className="flex items-center justify-between">
            <span className="num text-[11px] font-bold text-foreground">{q.symbol}</span>
            <span className={cn("num text-[10px] font-medium", (q.changePercent ?? 0) >= 0 ? "text-positive" : "text-negative")}>
              {q.changePercent != null ? `${q.changePercent >= 0 ? "+" : ""}${q.changePercent.toFixed(2)}%` : "—"}
            </span>
          </div>
          <div className="num mt-0.5 text-sm font-bold text-foreground">{formatPrice(q.price)}</div>
          <div className="num text-[9px] text-faint">
            {COMMODITIES.find((c) => c.symbol === q.symbol)?.name} · {COMMODITIES.find((c) => c.symbol === q.symbol)?.exchange}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */

export default function DerivativesPage() {
  return (
    <PageShell
      title="Derivatives Analytics"
      subtitle="Perpetual funding & open interest · Black–Scholes greeks · futures reference"
      icon={<Layers />}
    >
      <div className="space-y-2 p-2">
        <Panel fill={false} noPad title="Perp Funding Rates & Open Interest — Binance USDⓈ-M (live)" actions={<DataStatusBadge status="live" />}>
          <div className="max-h-72 overflow-auto">
            <FundingTable />
          </div>
        </Panel>

        <Panel title="Options Analytics — Greeks & Implied Volatility">
          <GreeksCalculator />
        </Panel>

        <Panel title="Futures Reference — front-month contracts">
          <FuturesBoard />
        </Panel>

        <div className="border border-border bg-panel p-2 text-[10px] leading-4 text-faint">
          <strong className="text-muted">Options chains:</strong> live chain data (strikes, open interest per contract,
          IV surface, put/call ratios) requires a licensed options vendor. No vendor key is configured in this
          deployment, so chains are not shown rather than approximated. The greeks calculator above works from real
          underlying and rates data with explicitly supplied volatility.
        </div>
      </div>
    </PageShell>
  );
}

