"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { useLiveQuotes } from "@/lib/hooks/use-market-data";
import { useNow } from "@/lib/hooks/use-now";
import { useRealtime } from "@/store/realtime";
import { useWatchlists } from "@/store/watchlists";
import { describeSymbol } from "@/lib/market-data/universe";
import { cn, formatCompact, formatPercent, formatPrice, signClass } from "@/lib/utils";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { TableSkeleton, ErrorState, EmptyState } from "@/components/ui/states";

export type QuoteColumn =
  | "name" | "price" | "change" | "changePct" | "open" | "high" | "low"
  | "prevClose" | "volume" | "quoteVolume" | "marketCap" | "bid" | "ask" | "dayRange" | "watch";

export interface LiveQuoteTableProps {
  symbols: string[];
  columns?: QuoteColumn[];
  /** ms between REST refreshes; WS symbols update continuously */
  refetchMs?: number;
  onRowClick?: (symbol: string) => void;
  compact?: boolean;
  maxHeight?: string;
  emptyHint?: string;
}

const DEFAULT_COLUMNS: QuoteColumn[] = ["name", "price", "changePct", "high", "low", "volume"];

const HEADERS: Record<QuoteColumn, string> = {
  name: "Symbol",
  price: "Last",
  change: "Chg",
  changePct: "Chg %",
  open: "Open",
  high: "High",
  low: "Low",
  prevClose: "Prev Cls",
  volume: "Volume",
  quoteVolume: "Turnover",
  marketCap: "Mkt Cap",
  bid: "Bid",
  ask: "Ask",
  dayRange: "Day Range",
  watch: "",
};

export function LiveQuoteTable({
  symbols,
  columns = DEFAULT_COLUMNS,
  refetchMs = 20_000,
  onRowClick,
  compact = false,
  maxHeight = "100%",
  emptyHint,
}: LiveQuoteTableProps) {
  const router = useRouter();
  const { quotes, isLoading, error } = useLiveQuotes(symbols, { refetchIntervalMs: refetchMs });
  const ticks = useRealtime((s) => s.ticks);
  const [sort, setSort] = React.useState<{ col: QuoteColumn; dir: "asc" | "desc" } | null>(null);
  const activeList = useWatchlists((s) => s.watchlists.find((w) => w.id === s.activeId));
  const toggleSymbol = useWatchlists((s) => s.toggleSymbol);

  const now = useNow(1200);

  const sorted = React.useMemo(() => {
    if (!sort) return quotes;
    const val = (q: (typeof quotes)[number]) => {
      switch (sort.col) {
        case "name": return q.symbol;
        case "price": return q.price ?? -Infinity;
        case "change": return q.change ?? -Infinity;
        case "changePct": return q.changePercent ?? -Infinity;
        case "open": return q.open ?? -Infinity;
        case "high": return q.high ?? -Infinity;
        case "low": return q.low ?? -Infinity;
        case "prevClose": return q.previousClose ?? -Infinity;
        case "volume": return q.volume ?? -Infinity;
        case "quoteVolume": return q.quoteVolume ?? -Infinity;
        case "marketCap": return q.marketCap ?? -Infinity;
        case "bid": return q.bid ?? -Infinity;
        case "ask": return q.ask ?? -Infinity;
        default: return 0;
      }
    };
    return [...quotes].sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      const cmp = typeof va === "string" ? String(va).localeCompare(String(vb)) : (va as number) - (vb as number);
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [quotes, sort]);

  if (symbols.length === 0) {
    return <EmptyState icon={<Star />} title="No symbols" hint={emptyHint ?? "Add symbols to see live quotes."} />;
  }
  if (isLoading) return <TableSkeleton rows={8} cols={Math.min(columns.length, 6)} />;
  if (error && quotes.length === 0) return <ErrorState error={error} />;

  const renderCell = (col: QuoteColumn, q: (typeof quotes)[number]) => {
    const flash = now > 0 && ticks[q.symbol] && now - ticks[q.symbol].at < 900 ? (ticks[q.symbol].dir === 1 ? "flash-up" : "flash-down") : "";
    switch (col) {
      case "name": {
        const desc = describeSymbol(q.symbol);
        return (
          <Td key={col} align="left" className="!font-sans">
            <div className="flex items-center gap-1.5">
              <span className="num font-semibold text-foreground">{q.symbol}</span>
              {!compact && <span className="truncate text-[10px] text-faint">{desc.name !== q.symbol ? desc.name : ""}</span>}
            </div>
          </Td>
        );
      }
      case "price":
        return <Td key={col} align="right" className={cn("font-semibold text-foreground", flash)}>{formatPrice(q.price)}</Td>;
      case "change":
        return <Td key={col} align="right" className={signClass(q.change)}>{q.change == null ? "—" : q.change >= 0 ? "+" : ""}{formatPrice(q.change, q.change != null && Math.abs(q.change) < 1 ? 4 : 2)}</Td>;
      case "changePct":
        return (
          <Td key={col} align="right">
            <span className={cn("inline-block min-w-14 px-1 text-center font-semibold", q.changePercent != null && q.changePercent !== 0 ? (q.changePercent > 0 ? "bg-positive/15 text-positive" : "bg-negative/15 text-negative") : "text-muted")}>
              {formatPercent(q.changePercent)}
            </span>
          </Td>
        );
      case "open": return <Td key={col} align="right" className="text-muted">{formatPrice(q.open)}</Td>;
      case "high": return <Td key={col} align="right" className="text-muted">{formatPrice(q.high)}</Td>;
      case "low": return <Td key={col} align="right" className="text-muted">{formatPrice(q.low)}</Td>;
      case "prevClose": return <Td key={col} align="right" className="text-muted">{formatPrice(q.previousClose)}</Td>;
      case "volume": return <Td key={col} align="right" className="text-muted">{formatCompact(q.volume)}</Td>;
      case "quoteVolume": return <Td key={col} align="right" className="text-muted">{formatCompact(q.quoteVolume)}</Td>;
      case "marketCap": return <Td key={col} align="right" className="text-muted">{formatCompact(q.marketCap)}</Td>;
      case "bid": return <Td key={col} align="right" className="text-positive">{formatPrice(q.bid)}</Td>;
      case "ask": return <Td key={col} align="right" className="text-negative">{formatPrice(q.ask)}</Td>;
      case "dayRange":
        return (
          <Td key={col} align="right" className="text-muted">
            {q.dayRange ? `${formatPrice(q.dayRange[0])} – ${formatPrice(q.dayRange[1])}` : "—"}
          </Td>
        );
      case "watch":
        return (
          <Td key={col} align="center" className="!px-1">
            <button
              onClick={(e) => { e.stopPropagation(); toggleSymbol(q.symbol); }}
              className={cn("p-0.5", activeList?.symbols.includes(q.symbol) ? "text-accent" : "text-faint hover:text-muted")}
              title="Toggle watchlist"
            >
              <Star className="size-3" fill={activeList?.symbols.includes(q.symbol) ? "currentColor" : "none"} />
            </button>
          </Td>
        );
    }
  };

  return (
    <div className="relative flex h-full flex-col" style={{ maxHeight }}>
      <div className="min-h-0 flex-1 overflow-auto">
        <Table>
          <THead>
            <tr>
              {columns.map((col) => (
                <Th
                  key={col}
                  align={col === "name" || col === "watch" ? (col === "watch" ? "center" : "left") : "right"}
                  sortable={col !== "watch" && col !== "dayRange"}
                  active={sort?.col === col}
                  dir={sort?.dir}
                  onClick={() =>
                    setSort((s) =>
                      s?.col === col
                        ? s.dir === "desc" ? { col, dir: "asc" } : null
                        : { col, dir: "desc" },
                    )
                  }
                >
                  {HEADERS[col]}
                </Th>
              ))}
            </tr>
          </THead>
          <tbody>
            {sorted.map((q) => (
              <Tr
                key={q.symbol}
                className="cursor-pointer"
                onClick={() => (onRowClick ? onRowClick(q.symbol) : router.push(`/charts/${encodeURIComponent(q.symbol)}`))}
              >
                {columns.map((col) => renderCell(col, q))}
              </Tr>
            ))}
          </tbody>
        </Table>
      </div>
    </div>
  );
}
