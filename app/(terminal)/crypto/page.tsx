"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bitcoin, Waves } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Panel, DataStatusBadge } from "@/components/ui/panel";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { TableSkeleton, ErrorState, EmptyState } from "@/components/ui/states";
import { Input } from "@/components/ui/input";
import { TradingChart } from "@/components/chart/TradingChart";
import { useCryptoMarkets, useCryptoGlobal, useFunding, useLiveQuotes } from "@/lib/hooks/use-market-data";
import { cn, formatCompact, formatPercent, formatPrice, formatQuantity } from "@/lib/utils";
import type { CryptoMarket } from "@/lib/market-data/types";

type SortKey = "marketCapRank" | "price" | "changePercent24h" | "changePercent7d" | "marketCap" | "volume24h";

/* ------------------------- liquidation stream ------------------------- */

interface LiquidationMsg {
  symbol: string; // e.g. BTCUSDT
  side: "LONG" | "SHORT";
  price: number;
  qty: number;
  time: number;
}

function useLiquidations(binanceSymbol: string | null, max = 60) {
  const [events, setEvents] = React.useState<LiquidationMsg[]>([]);
  const [connected, setConnected] = React.useState(false);

  React.useEffect(() => {
    if (!binanceSymbol) return;
    let ws: WebSocket | null = null;
    let closedByUs = false;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;

    const connect = () => {
      // all-market liquidation stream (public), filtered client-side
      ws = new WebSocket("wss://fstream.binance.com/ws/!forceOrder@arr");
      ws.onopen = () => {
        setConnected(true);
        attempts = 0;
        setEvents([]); // fresh symbol/connection → clear the tape
      };
      ws.onmessage = (ev) => {
        try {
          const d = JSON.parse(ev.data as string) as { o?: { s: string; S: string; p: string; q: string; T: number } };
          const o = d.o;
          if (!o || o.s !== binanceSymbol) return;
          const msg: LiquidationMsg = {
            symbol: o.s,
            side: o.S === "SELL" ? "LONG" : "SHORT", // a liquidated long is force-sold
            price: parseFloat(o.p),
            qty: parseFloat(o.q),
            time: o.T,
          };
          setEvents((prev) => [msg, ...prev].slice(0, max));
        } catch { /* ignore */ }
      };
      ws.onclose = () => {
        setConnected(false);
        if (!closedByUs && attempts < 5) {
          attempts++;
          retry = setTimeout(connect, Math.min(1000 * 2 ** attempts, 20_000));
        }
      };
      ws.onerror = () => ws?.close();
    };
    connect();
    return () => {
      closedByUs = true;
      if (retry) clearTimeout(retry);
      ws?.close();
      setConnected(false);
    };
  }, [binanceSymbol, max]);

  return { events, connected };
}

/* ------------------------------ coin detail ------------------------------ */

function CoinDetail({ coin }: { coin: CryptoMarket }) {
  const binanceSymbol = `${coin.symbol.toUpperCase()}USDT`;
  const { quotes } = useLiveQuotes([binanceSymbol], { refetchIntervalMs: 15_000 });
  const binanceListed = quotes.length > 0 && quotes[0].price != null;
  const chartSymbol = binanceListed ? binanceSymbol : null;
  const { data: funding } = useFunding(binanceListed ? [binanceSymbol] : []);
  const { events, connected } = useLiquidations(binanceListed ? binanceSymbol : null);

  const f = funding?.[0];

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      {/* coin header */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border border-border bg-panel px-3 py-2">
        <div>
          <div className="text-sm font-black text-foreground">
            {coin.name} <span className="num text-xs text-accent">{coin.symbol.toUpperCase()}</span>
            <span className="ml-1.5 text-[10px] font-normal text-faint">#{coin.marketCapRank}</span>
          </div>
          <div className="num mt-0.5 flex items-center gap-3 text-[11px]">
            <span className="text-sm font-bold text-foreground">{formatPrice(coin.price)}</span>
            <span className={cn((coin.changePercent24h ?? 0) >= 0 ? "text-positive" : "text-negative")}>
              24h {formatPercent(coin.changePercent24h)}
            </span>
            <span className={cn((coin.changePercent7d ?? 0) >= 0 ? "text-positive" : "text-negative")}>
              7d {formatPercent(coin.changePercent7d)}
            </span>
            <span className={cn((coin.changePercent30d ?? 0) >= 0 ? "text-positive" : "text-negative")}>
              30d {formatPercent(coin.changePercent30d)}
            </span>
          </div>
        </div>
        <div className="num grid grid-cols-2 gap-x-4 gap-y-0.5 text-[10px] sm:grid-cols-4">
          <MetricCell label="Market Cap" value={formatCompact(coin.marketCap)} />
          <MetricCell label="FDV" value={formatCompact(coin.fdv)} />
          <MetricCell label="Volume 24h" value={formatCompact(coin.volume24h)} />
          <MetricCell label="Circ Supply" value={formatCompact(coin.circulatingSupply, 0)} />
          <MetricCell label="24h High" value={formatPrice(coin.high24h)} />
          <MetricCell label="24h Low" value={formatPrice(coin.low24h)} />
          <MetricCell label="Total Supply" value={coin.totalSupply ? formatCompact(coin.totalSupply, 0) : "—"} />
          <MetricCell
            label="Liquidity (vol/cap)"
            value={coin.marketCap ? `${((coin.volume24h ?? 0) / coin.marketCap * 100).toFixed(1)}%` : "—"}
          />
        </div>
      </div>

      {chartSymbol ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 xl:grid-cols-[1fr_380px]">
          <div className="min-h-64 border border-border bg-panel">
            <TradingChart symbol={chartSymbol} />
          </div>
          <div className="flex min-h-0 flex-col gap-2">
            <Panel title="Derivatives snapshot" className="shrink-0">
              {f ? (
                <div className="num grid grid-cols-2 gap-2 text-[11px]">
                  <MetricCell label="Mark" value={formatPrice(f.markPrice)} />
                  <MetricCell label="Funding" value={f.fundingRate != null ? `${(f.fundingRate * 100).toFixed(4)}%` : "—"} positive={(f.fundingRate ?? 0) >= 0} />
                  <MetricCell label="Open Interest" value={formatCompact(f.openInterestValue)} />
                  <MetricCell label="Long/Short" value={f.longShortRatio != null ? f.longShortRatio.toFixed(3) : "—"} />
                </div>
              ) : (
                <div className="text-[11px] text-faint">No USDⓈ-M perpetual listed for this coin.</div>
              )}
            </Panel>
            <Panel
              fill
              noPad
              title="Liquidations (live futures stream)"
              actions={
                <span className={cn("flex items-center gap-1 text-[9px] uppercase", connected ? "text-positive" : "text-faint")}>
                  <span className={cn("size-1.5 rounded-full", connected ? "bg-positive pulse-dot" : "bg-faint")} />
                  {connected ? "streaming" : "offline"}
                </span>
              }
            >
              <div className="h-full overflow-y-auto">
                {events.length === 0 ? (
                  <EmptyState
                    icon={<Waves />}
                    title={connected ? "No liquidations yet" : "Stream unavailable"}
                    hint={connected ? `Force-orders for ${binanceSymbol} will appear here in real time.` : "Binance futures stream could not be reached."}
                  />
                ) : (
                  events.map((e, i) => (
                    <div key={`${e.time}-${i}`} className="num flex items-center gap-2 border-b border-border/40 px-2 py-0.5 text-[10px]">
                      <span className="text-faint">{new Date(e.time).toLocaleTimeString("en-GB", { hour12: false })}</span>
                      <span className={cn("w-12 font-bold uppercase", e.side === "LONG" ? "text-negative" : "text-positive")}>
                        {e.side}
                      </span>
                      <span className="text-foreground">{formatPrice(e.price)}</span>
                      <span className="ml-auto text-muted">{formatQuantity(e.qty)} {coin.symbol.toUpperCase()}</span>
                      <span className="text-faint">{formatCompact(e.price * e.qty)}</span>
                    </div>
                  ))
                )}
              </div>
            </Panel>
          </div>
        </div>
      ) : (
        <Panel fill title="Depth & chart">
          <EmptyState
            title={`${coin.symbol.toUpperCase()}USDT is not trading on the connected venue (Binance)`}
            hint="Live charts and depth are shown only where a real feed exists. Market statistics above are from CoinGecko."
          />
        </Panel>
      )}
    </div>
  );
}

function MetricCell({ label, value, positive }: { label: string; value: string; positive?: boolean }) {
  return (
    <div>
      <div className="text-[8px] uppercase tracking-wider text-faint">{label}</div>
      <div className={cn("num font-medium", positive == null ? "text-foreground" : positive ? "text-positive" : "text-negative")}>
        {value}
      </div>
    </div>
  );
}

/* --------------------------------- page --------------------------------- */

function CryptoInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedId = searchParams.get("coin");
  const { data: markets, isLoading, error, refetch } = useCryptoMarkets(1, 250);
  const { data: global } = useCryptoGlobal();
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "marketCapRank", dir: "asc" });

  const selected = React.useMemo(
    () => markets?.find((m) => m.id === selectedId) ?? null,
    [markets, selectedId],
  );

  const filtered = React.useMemo(() => {
    let rows = markets ?? [];
    if (query.trim()) {
      const q = query.toLowerCase();
      rows = rows.filter((m) => m.name.toLowerCase().includes(q) || m.symbol.toLowerCase().includes(q));
    }
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const va = a[sort.key] ?? Infinity;
      const vb = b[sort.key] ?? Infinity;
      return ((va as number) - (vb as number)) * dir;
    });
  }, [markets, query, sort]);

  const sortBtn = (key: SortKey, label: string) => (
    <Th
      key={key}
      align="right"
      sortable
      active={sort.key === key}
      dir={sort.dir}
      onClick={() => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" }))}
    >
      {label}
    </Th>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {global && (
        <div className="num flex shrink-0 flex-wrap items-center gap-x-4 gap-y-0.5 border-b border-border bg-panel px-3 py-1 text-[10px]">
          <span><span className="text-faint">TOTAL CAP</span> <b className="text-foreground">{formatCompact(global.totalMarketCap)}</b></span>
          <span><span className="text-faint">24H VOL</span> <b className="text-foreground">{formatCompact(global.totalVolume24h)}</b></span>
          <span>
            <span className="text-faint">CAP Δ24H</span>{" "}
            <b className={global.marketCapChange24h >= 0 ? "text-positive" : "text-negative"}>{formatPercent(global.marketCapChange24h)}</b>
          </span>
          <span><span className="text-faint">BTC.D</span> <b className="text-foreground">{global.btcDominance.toFixed(1)}%</b></span>
          <span><span className="text-faint">ETH.D</span> <b className="text-foreground">{global.ethDominance.toFixed(1)}%</b></span>
          {global.fearGreedValue != null && (
            <span><span className="text-faint">FEAR & GREED</span> <b className="text-accent">{global.fearGreedValue} · {global.fearGreedLabel}</b></span>
          )}
          <span><span className="text-faint">ASSETS</span> <b className="text-foreground">{global.activeCryptocurrencies.toLocaleString()}</b></span>
          <span className="ml-auto"><DataStatusBadge status="live" /></span>
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 p-2 xl:grid-cols-[420px_1fr]">
        {/* markets table */}
        <Panel
          fill
          noPad
          title="Crypto Markets (CoinGecko)"
          actions={
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter…" className="h-5 w-24 text-[10px]" />
          }
        >
          {isLoading && <TableSkeleton rows={14} cols={5} />}
          {error && <ErrorState error={error} onRetry={() => refetch()} />}
          {markets && (
            <div className="h-full overflow-auto">
              <Table>
                <THead>
                  <tr>
                    <Th align="right">#</Th>
                    <Th>Coin</Th>
                    {sortBtn("price", "Price")}
                    {sortBtn("changePercent24h", "24h")}
                    {sortBtn("changePercent7d", "7d")}
                    {sortBtn("marketCap", "Mkt Cap")}
                    {sortBtn("volume24h", "Volume")}
                  </tr>
                </THead>
                <tbody>
                  {filtered.map((m) => (
                    <Tr
                      key={m.id}
                      className={cn("cursor-pointer", selectedId === m.id && "bg-accent/10")}
                      onClick={() => router.push(`/crypto?coin=${m.id}`)}
                    >
                      <Td align="right" className="text-faint">{m.marketCapRank}</Td>
                      <Td align="left" className="!font-sans">
                        <span className="num font-bold text-foreground">{m.symbol.toUpperCase()}</span>{" "}
                        <span className="text-[10px] text-faint">{m.name}</span>
                      </Td>
                      <Td align="right">{formatPrice(m.price)}</Td>
                      <Td align="right" className={(m.changePercent24h ?? 0) >= 0 ? "text-positive" : "text-negative"}>
                        {formatPercent(m.changePercent24h)}
                      </Td>
                      <Td align="right" className={(m.changePercent7d ?? 0) >= 0 ? "text-positive" : "text-negative"}>
                        {formatPercent(m.changePercent7d)}
                      </Td>
                      <Td align="right" className="text-muted">{formatCompact(m.marketCap)}</Td>
                      <Td align="right" className="text-muted">{formatCompact(m.volume24h)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Panel>

        {/* detail */}
        <div className="min-h-0">
          {selected ? (
            <CoinDetail coin={selected} />
          ) : (
            <Panel fill title="Coin Detail">
              <EmptyState
                icon={<Bitcoin />}
                title="Select a coin"
                hint="Pick any asset from the market table to see its live chart, derivatives snapshot, depth and liquidation stream where available."
              />
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CryptoPage() {
  return (
    <React.Suspense fallback={<div className="p-4 text-xs text-faint">Loading…</div>}>
      <PageShell title="Crypto Terminal" subtitle="Prices, liquidity, derivatives and liquidations from live feeds" icon={<Bitcoin />}>
        <CryptoInner />
      </PageShell>
    </React.Suspense>
  );
}

