"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Flame } from "lucide-react";
import { Panel, DataStatusBadge } from "@/components/ui/panel";
import { LiveQuoteTable } from "@/components/market/LiveQuoteTable";
import { useCryptoGlobal, useCryptoMarkets, useFunding, useLiveQuotes, useSessions } from "@/lib/hooks/use-market-data";
import { useNow } from "@/lib/hooks/use-now";
import { GLOBAL_INDICES, FOREX_PAIRS, COMMODITIES, SECTORS, US_LARGE_CAPS } from "@/lib/market-data/universe";
import { cn, formatCompact, formatPercent, formatPrice } from "@/lib/utils";
import { TableSkeleton, ErrorState } from "@/components/ui/states";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import type { WidgetProps } from "./types";

/* ------------------------------------------------------------------ */
/* Global indices overview                                              */
/* ------------------------------------------------------------------ */

const INDEX_SYMBOLS = GLOBAL_INDICES.map((i) => i.symbol);

export function MarketOverviewWidget(_props: WidgetProps) {
  const { data: global } = useCryptoGlobal();
  return (
    <Panel fill noPad title="Global Markets" icon={<Flame className="size-3.5" />}>
      {/* crypto global strip */}
      <div className="num flex flex-wrap items-center gap-x-4 gap-y-0.5 border-b border-border bg-surface px-2 py-1 text-[10px]">
        {global ? (
          <>
            <Stat label="Crypto Cap" value={formatCompact(global.totalMarketCap)} />
            <Stat label="24h Vol" value={formatCompact(global.totalVolume24h)} />
            <Stat
              label="Cap Δ24h"
              value={formatPercent(global.marketCapChange24h)}
              className={global.marketCapChange24h >= 0 ? "text-positive" : "text-negative"}
            />
            <Stat label="BTC.D" value={`${global.btcDominance.toFixed(1)}%`} />
            <Stat label="ETH.D" value={`${global.ethDominance.toFixed(1)}%`} />
            {global.fearGreedValue != null && (
              <Stat label="Fear & Greed" value={`${global.fearGreedValue} · ${global.fearGreedLabel}`} className="text-accent" />
            )}
          </>
        ) : (
          <span className="text-faint">loading global crypto stats…</span>
        )}
      </div>
      <div className="min-h-0 flex-1 p-0">
        <LiveQuoteTable
          symbols={INDEX_SYMBOLS}
          columns={["name", "price", "changePct", "dayRange", "volume"]}
          refetchMs={30_000}
        />
      </div>
    </Panel>
  );
}

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <span className="flex items-baseline gap-1">
      <span className="text-[9px] uppercase tracking-wide text-faint">{label}</span>
      <span className={cn("font-medium", className ?? "text-foreground")}>{value}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Sectors / commodities / forex boards                                 */
/* ------------------------------------------------------------------ */

export function SectorsWidget(_props: WidgetProps) {
  const symbols = React.useMemo(() => SECTORS.map((s) => s.etf), []);
  return (
    <Panel fill noPad title="Sector Performance (SPDR)">
      <LiveQuoteTable symbols={symbols} columns={["name", "price", "changePct", "volume"]} refetchMs={30_000} />
    </Panel>
  );
}

export function CommoditiesWidget(_props: WidgetProps) {
  const symbols = React.useMemo(() => COMMODITIES.map((c) => c.symbol), []);
  return (
    <Panel fill noPad title="Commodities">
      <LiveQuoteTable symbols={symbols} columns={["name", "price", "changePct", "dayRange"]} refetchMs={30_000} />
    </Panel>
  );
}

export function ForexMajorsWidget(_props: WidgetProps) {
  const symbols = React.useMemo(() => FOREX_PAIRS.map((f) => f.symbol), []);
  const { fx } = useSessions();
  return (
    <Panel
      fill
      noPad
      title="FX Majors & Sessions"
      actions={
        <span className="flex items-center gap-1.5">
          {fx.map((s) => (
            <span key={s.name} className="flex items-center gap-0.5 text-[9px] text-faint" title={`${s.name} ${s.range}`}>
              <span className={cn("size-1.5 rounded-full", s.open ? "bg-positive" : "bg-border-strong")} />
              {s.name.slice(0, 3)}
            </span>
          ))}
        </span>
      }
    >
      <LiveQuoteTable symbols={symbols} columns={["name", "price", "changePct", "dayRange"]} refetchMs={30_000} />
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/* Market breadth (advancers vs decliners)                              */
/* ------------------------------------------------------------------ */

const US_SYMBOLS = US_LARGE_CAPS.map((s) => s.symbol);

export function MarketBreadthWidget(_props: WidgetProps) {
  const { quotes, isLoading, error } = useLiveQuotes(US_SYMBOLS, { refetchIntervalMs: 60_000 });

  const stats = React.useMemo(() => {
    let adv = 0, dec = 0, unch = 0;
    let sum = 0;
    const movers: Array<{ symbol: string; pct: number }> = [];
    for (const q of quotes) {
      if (q.changePercent == null) continue;
      sum += q.changePercent;
      if (q.changePercent > 0.02) adv++;
      else if (q.changePercent < -0.02) dec++;
      else unch++;
      movers.push({ symbol: q.symbol, pct: q.changePercent });
    }
    movers.sort((a, b) => b.pct - a.pct);
    return { adv, dec, unch, avg: quotes.length ? sum / quotes.length : 0, top: movers.slice(0, 4), bottom: movers.slice(-4).reverse() };
  }, [quotes]);

  const total = stats.adv + stats.dec + stats.unch || 1;

  return (
    <Panel fill title="Market Breadth — S&P Large Caps" noPad>
      {isLoading && <TableSkeleton rows={5} cols={3} />}
      {error && !quotes.length && <ErrorState error={error} />}
      {!isLoading && (
        <div className="flex h-full flex-col p-2">
          {/* adv/dec bar */}
          <div className="flex h-4 w-full overflow-hidden border border-border">
            <div className="flex items-center justify-center bg-positive/70 text-[9px] font-bold text-black" style={{ width: `${(stats.adv / total) * 100}%` }}>
              {stats.adv > 3 ? stats.adv : ""}
            </div>
            <div className="flex items-center justify-center bg-hover text-[9px] text-faint" style={{ width: `${(stats.unch / total) * 100}%` }}>
              {stats.unch > 3 ? stats.unch : ""}
            </div>
            <div className="flex items-center justify-center bg-negative/70 text-[9px] font-bold text-white" style={{ width: `${(stats.dec / total) * 100}%` }}>
              {stats.dec > 3 ? stats.dec : ""}
            </div>
          </div>
          <div className="num mt-1 flex justify-between text-[10px]">
            <span className="text-positive">▲ {stats.adv} advancers</span>
            <span className="text-muted">avg {formatPercent(stats.avg)}</span>
            <span className="text-negative">▼ {stats.dec} decliners</span>
          </div>
          <div className="mt-auto grid grid-cols-2 gap-2 pt-2">
            <div>
              <div className="text-[9px] font-bold uppercase tracking-wider text-faint">Top gainers</div>
              {stats.top.map((m) => (
                <div key={m.symbol} className="num flex justify-between text-[10px]">
                  <span className="text-foreground">{m.symbol}</span>
                  <span className="text-positive">{formatPercent(m.pct)}</span>
                </div>
              ))}
            </div>
            <div>
              <div className="text-[9px] font-bold uppercase tracking-wider text-faint">Top losers</div>
              {stats.bottom.map((m) => (
                <div key={m.symbol} className="num flex justify-between text-[10px]">
                  <span className="text-foreground">{m.symbol}</span>
                  <span className="text-negative">{formatPercent(m.pct)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 text-[9px] leading-3 text-faint">
            Breadth computed live from {quotes.length} constituent quotes (universe: US large caps).
          </div>
        </div>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/* Crypto Fear & Greed gauge                                            */
/* ------------------------------------------------------------------ */

export function FearGreedWidget(_props: WidgetProps) {
  const { data, isLoading, error } = useCryptoGlobal();
  const value = data?.fearGreedValue;
  const label = data?.fearGreedLabel;

  const color =
    value == null ? "#5B6879"
    : value < 25 ? "#F04452"
    : value < 45 ? "#F97316"
    : value < 55 ? "#F0B90B"
    : value < 75 ? "#84CC16"
    : "#00C087";

  const angle = value != null ? -90 + (value / 100) * 180 : -90;

  return (
    <Panel fill title="Crypto Fear & Greed Index" icon={<Flame className="size-3.5" />} actions={<DataStatusBadge status={data ? "live" : undefined} />}>
      {isLoading && <TableSkeleton rows={3} cols={2} />}
      {error && <ErrorState error={error} />}
      {data && (
        <div className="flex h-full flex-col items-center justify-center gap-1 p-2">
          <svg width={150} height={86} viewBox="0 0 150 86">
            <defs>
              <linearGradient id="fg-grad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#F04452" />
                <stop offset="35%" stopColor="#F0B90B" />
                <stop offset="70%" stopColor="#84CC16" />
                <stop offset="100%" stopColor="#00C087" />
              </linearGradient>
            </defs>
            <path d="M 12 78 A 63 63 0 0 1 138 78" fill="none" stroke="url(#fg-grad)" strokeWidth={12} opacity={0.85} />
            <g transform={`rotate(${angle} 75 78)`}>
              <line x1={75} y1={78} x2={75} y2={26} stroke={color} strokeWidth={2.5} />
            </g>
            <circle cx={75} cy={78} r={4} fill={color} />
          </svg>
          <div className="num text-2xl font-black" style={{ color }}>
            {value ?? "—"}
          </div>
          <div className="text-xs font-semibold uppercase tracking-wide" style={{ color }}>
            {label ?? "unavailable"}
          </div>
          <div className="mt-1 text-center text-[9px] leading-3 text-faint">
            Source: alternative.me · BTC dominance {data.btcDominance.toFixed(1)}% · total cap {formatCompact(data.totalMarketCap)}
          </div>
        </div>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/* Crypto markets table                                                 */
/* ------------------------------------------------------------------ */

export function CryptoMarketsWidget(_props: WidgetProps) {
  const router = useRouter();
  const { data, isLoading, error, refetch } = useCryptoMarkets(1, 100);
  if (isLoading) return <Panel fill title="Crypto Markets"><TableSkeleton rows={10} cols={5} /></Panel>;
  if (error) return <Panel fill title="Crypto Markets"><ErrorState error={error} onRetry={() => refetch()} /></Panel>;
  return (
    <Panel fill noPad title="Crypto Markets — Top by Cap" actions={<DataStatusBadge status="live" />}>
      <div className="h-full overflow-auto">
        <Table>
          <THead>
            <tr>
              <Th align="right">#</Th>
              <Th>Coin</Th>
              <Th align="right">Price</Th>
              <Th align="right">24h</Th>
              <Th align="right">7d</Th>
              <Th align="right">Mkt Cap</Th>
              <Th align="right">Vol 24h</Th>
            </tr>
          </THead>
          <tbody>
            {(data ?? []).map((m) => (
              <Tr key={m.id} className="cursor-pointer" onClick={() => router.push(`/crypto?coin=${m.id}`)}>
                <Td align="right" className="text-faint">{m.marketCapRank}</Td>
                <Td align="left" className="!font-sans">
                  <span className="num font-bold text-foreground">{m.symbol.toUpperCase()}</span>{" "}
                  <span className="text-[10px] text-faint">{m.name}</span>
                </Td>
                <Td align="right" className="font-medium">{formatPrice(m.price)}</Td>
                <Td align="right" className={m.changePercent24h != null && m.changePercent24h >= 0 ? "text-positive" : "text-negative"}>
                  {formatPercent(m.changePercent24h)}
                </Td>
                <Td align="right" className={m.changePercent7d != null && m.changePercent7d >= 0 ? "text-positive" : "text-negative"}>
                  {formatPercent(m.changePercent7d)}
                </Td>
                <Td align="right" className="text-muted">{formatCompact(m.marketCap)}</Td>
                <Td align="right" className="text-muted">{formatCompact(m.volume24h)}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/* Funding rates & open interest                                        */
/* ------------------------------------------------------------------ */

export function FundingWidget(_props: WidgetProps) {
  const { data, isLoading, error, refetch } = useFunding();
  const now = useNow(30_000);

  return (
    <Panel fill noPad title="Perp Funding & Open Interest — Binance USDⓈ-M" actions={<DataStatusBadge status="live" />}>
      {isLoading && <TableSkeleton rows={6} cols={5} />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && (
        <div className="h-full overflow-auto">
          <Table>
            <THead>
              <tr>
                <Th>Perp</Th>
                <Th align="right">Mark</Th>
                <Th align="right">Funding</Th>
                <Th align="right">Next</Th>
                <Th align="right">OI (USD)</Th>
                <Th align="right">L/S</Th>
              </tr>
            </THead>
            <tbody>
              {data.map((f) => {
                const ms = f.nextFundingTime && now > 0 ? f.nextFundingTime - now : null;
                return (
                  <Tr key={f.symbol}>
                    <Td align="left" className="font-bold">{f.symbol}</Td>
                    <Td align="right">{formatPrice(f.markPrice)}</Td>
                    <Td align="right" className={cn("font-medium", (f.fundingRate ?? 0) >= 0 ? "text-positive" : "text-negative")}>
                      {f.fundingRate != null ? `${(f.fundingRate * 100).toFixed(4)}%` : "—"}
                    </Td>
                    <Td align="right" className="text-muted">
                      {ms != null && ms > 0 ? `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m` : "—"}
                    </Td>
                    <Td align="right" className="text-muted">{formatCompact(f.openInterestValue)}</Td>
                    <Td align="right" className="text-muted">{f.longShortRatio != null ? f.longShortRatio.toFixed(2) : "—"}</Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      )}
    </Panel>
  );
}
