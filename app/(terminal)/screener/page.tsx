"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Download, Filter, Save, Star, Trash2, X } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Panel, DataStatusBadge } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TableSkeleton, ErrorState, EmptyState } from "@/components/ui/states";
import { Tip } from "@/components/ui/tooltip";
import { useScreener } from "@/lib/hooks/use-market-data";
import { useScreenerStore, type ScreenerField, type ScreenerFilter, type ScreenerPreset } from "@/store/presets";
import { useWatchlists } from "@/store/watchlists";
import { useShallow } from "zustand/react/shallow";
import { SECTORS } from "@/lib/market-data/universe";
import { cn, downloadCsv, formatCompact, formatPercent, formatPrice, uid } from "@/lib/utils";
import type { ScreenerRow, ScreenerUniverse } from "@/lib/market-data/types";

const STOCK_FIELDS: Array<{ id: ScreenerField; label: string }> = [
  { id: "marketCap", label: "Market Cap ≥/≤" },
  { id: "price", label: "Price" },
  { id: "volume", label: "Volume" },
  { id: "avgVolume", label: "Avg Volume" },
  { id: "changePercent", label: "Change %" },
  { id: "peRatio", label: "P/E" },
  { id: "pbRatio", label: "P/B" },
  { id: "eps", label: "EPS" },
  { id: "dividendYield", label: "Div Yield %" },
  { id: "rsi14", label: "RSI(14)" },
];

const CRYPTO_FIELDS: Array<{ id: ScreenerField; label: string }> = [
  { id: "marketCap", label: "Market Cap" },
  { id: "price", label: "Price" },
  { id: "volume", label: "Volume 24h" },
  { id: "changePercent", label: "Change % 24h" },
  { id: "fdv", label: "FDV" },
  { id: "circulatingSupply", label: "Circulating Supply" },
];

type SortKey = keyof ScreenerRow;

const STOCK_COLUMNS: Array<{ key: SortKey; label: string }> = [
  { key: "symbol", label: "Symbol" },
  { key: "sector", label: "Sector" },
  { key: "price", label: "Price" },
  { key: "changePercent", label: "Chg %" },
  { key: "volume", label: "Volume" },
  { key: "marketCap", label: "Mkt Cap" },
  { key: "peRatio", label: "P/E" },
  { key: "pbRatio", label: "P/B" },
  { key: "eps", label: "EPS" },
  { key: "dividendYield", label: "Div %" },
  { key: "rsi14", label: "RSI" },
  { key: "sma50", label: "SMA50" },
  { key: "sma200", label: "SMA200" },
];

const CRYPTO_COLUMNS: Array<{ key: SortKey; label: string }> = [
  { key: "symbol", label: "Symbol" },
  { key: "price", label: "Price" },
  { key: "changePercent", label: "24h %" },
  { key: "volume", label: "Volume 24h" },
  { key: "marketCap", label: "Mkt Cap" },
  { key: "fdv", label: "FDV" },
  { key: "circulatingSupply", label: "Circ. Supply" },
];

export default function ScreenerPage() {
  const router = useRouter();
  const [universe, setUniverse] = React.useState<ScreenerUniverse>("us-stocks");
  const [technicals, setTechnicals] = React.useState(false);
  const [filters, setFilters] = React.useState<ScreenerFilter[]>([]);
  const [sectors, setSectors] = React.useState<string[]>([]);
  const [sort, setSort] = React.useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "marketCap", dir: "desc" });

  const presets = useScreenerStore((s) => s.presets);
  const savePreset = useScreenerStore((s) => s.savePreset);
  const removePreset = useScreenerStore((s) => s.removePreset);
  const toggleSymbol = useWatchlists((s) => s.toggleSymbol);
  const watched = useWatchlists(useShallow((s) => s.watchlists.find((w) => w.id === s.activeId)?.symbols ?? []));

  const needsTechnicals = universe !== "crypto" && (technicals || filters.some((f) => f.field === "rsi14"));
  const { data, isLoading, error, refetch, isFetching } = useScreener(universe, needsTechnicals);

  const fields = universe === "crypto" ? CRYPTO_FIELDS : STOCK_FIELDS;
  const columns = universe === "crypto" ? CRYPTO_COLUMNS : STOCK_COLUMNS;

  /* ------------------------------ filtering ------------------------------ */
  const filtered = React.useMemo(() => {
    let rows = data?.rows ?? [];
    if (universe !== "crypto" && sectors.length > 0) {
      rows = rows.filter((r) => sectors.includes(r.sector ?? ""));
    }
    for (const f of filters) {
      rows = rows.filter((r) => {
        const v = r[f.field];
        if (v == null) return false;
        return f.op === "min" ? (v as number) >= f.value : (v as number) <= f.value;
      });
    }
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const va = a[sort.key];
      const vb = b[sort.key];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === "string" || typeof vb === "string") return String(va).localeCompare(String(vb)) * dir;
      return ((va as number) - (vb as number)) * dir;
    });
  }, [data, filters, sectors, sort, universe]);

  /* ------------------------------ presets ------------------------------- */
  const applyPreset = (p: ScreenerPreset) => {
    setUniverse(p.universe);
    setFilters(p.filters);
    setSectors(p.sectors ?? []);
    setSort({ key: (p.sortBy as SortKey) ?? "marketCap", dir: p.sortDir ?? "desc" });
  };

  const exportCsv = () => {
    const rows = filtered.map((r) => {
      const out: Record<string, unknown> = { symbol: r.symbol, name: r.name };
      for (const c of columns) out[String(c.key)] = r[c.key];
      return out;
    });
    downloadCsv(`screener-${universe}-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  /* --------------------------- virtualization ---------------------------- */
  const parentRef = React.useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 26,
    overscan: 12,
  });

  return (
    <PageShell
      title="Market Screener"
      subtitle="Multi-condition screening over live provider data"
      icon={<Filter />}
      actions={
        <>
          {isFetching && <span className="size-1.5 animate-pulse rounded-full bg-accent" />}
          <span className="num text-[10px] text-faint">{filtered.length} matches</span>
          <Button size="xs" variant="outline" onClick={exportCsv} disabled={filtered.length === 0}>
            <Download className="size-3" /> CSV
          </Button>
        </>
      }
    >
      <div className="flex h-full min-h-0 flex-col gap-2 p-2">
        {/* filter bar */}
        <Panel title="Filters">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={universe} onValueChange={(v) => { setUniverse(v as ScreenerUniverse); setFilters([]); setSectors([]); }}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="us-stocks">US Stocks</SelectItem>
                <SelectItem value="idx-stocks">IDX Stocks</SelectItem>
                <SelectItem value="crypto">Crypto</SelectItem>
              </SelectContent>
            </Select>

            {universe !== "crypto" && (
              <label className="flex items-center gap-1.5 text-[11px] text-muted">
                <Switch checked={technicals} onCheckedChange={setTechnicals} />
                Technicals (RSI/SMA)
              </label>
            )}

            {/* condition pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {filters.map((f) => (
                <span key={f.id} className="flex items-center gap-1 border border-border bg-surface px-1 py-0.5 text-[10px]">
                  <span className="text-muted">{fields.find((x) => x.id === f.field)?.label.split(" ")[0] ?? f.field}</span>
                  <button
                    className="font-bold text-accent"
                    onClick={() => setFilters((prev) => prev.map((p) => (p.id === f.id ? { ...p, op: p.op === "min" ? "max" : "min" } : p)))}
                    title="Toggle ≥ / ≤"
                  >
                    {f.op === "min" ? "≥" : "≤"}
                  </button>
                  <input
                    type="number"
                    value={f.value}
                    onChange={(e) => setFilters((prev) => prev.map((p) => (p.id === f.id ? { ...p, value: parseFloat(e.target.value) || 0 } : p)))}
                    className="num w-20 border border-border bg-background px-1 text-[10px] outline-none"
                  />
                  <button className="text-faint hover:text-negative" onClick={() => setFilters((prev) => prev.filter((p) => p.id !== f.id))}>
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <Select
                value=""
                onValueChange={(v) => {
                  if (!v) return;
                  setFilters((prev) => [...prev, { id: uid("f"), field: v as ScreenerField, op: "min", value: 0 }]);
                }}
              >
                <SelectTrigger className="h-6 w-36 text-[10px]">
                  <SelectValue placeholder="+ Add condition" />
                </SelectTrigger>
                <SelectContent>
                  {fields.map((f) => (
                    <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* presets */}
            <div className="ml-auto flex items-center gap-1">
              {presets.filter((p) => p.universe === universe).map((p) => (
                <span key={p.id} className="flex items-center gap-0.5 border border-border-strong bg-surface px-1.5 py-0.5">
                  <button className="text-[10px] text-accent hover:underline" onClick={() => applyPreset(p)}>
                    {p.name}
                  </button>
                  <button className="text-faint hover:text-negative" onClick={() => removePreset(p.id)}>
                    <Trash2 className="size-2.5" />
                  </button>
                </span>
              ))}
              <Tip label="Save current filters as a preset">
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    const name = window.prompt("Preset name");
                    if (name?.trim()) {
                      savePreset({ name: name.trim(), universe, filters, sectors, sortBy: String(sort.key), sortDir: sort.dir });
                    }
                  }}
                >
                  <Save className="size-3" /> Save
                </Button>
              </Tip>
            </div>
          </div>

          {/* sector chips */}
          {universe !== "crypto" && (
            <div className="mt-2 flex flex-wrap gap-1">
              {SECTORS.map((s) => (
                <button
                  key={s.sector}
                  onClick={() =>
                    setSectors((prev) => (prev.includes(s.sector) ? prev.filter((x) => x !== s.sector) : [...prev, s.sector]))
                  }
                  className={cn(
                    "border px-1.5 py-0.5 text-[10px] transition-colors",
                    sectors.includes(s.sector)
                      ? "border-accent/60 bg-accent/15 text-accent"
                      : "border-border bg-surface text-muted hover:text-foreground",
                  )}
                >
                  {s.sector}
                </button>
              ))}
              {sectors.length > 0 && (
                <button className="px-1.5 text-[10px] text-faint hover:text-negative" onClick={() => setSectors([])}>
                  clear
                </button>
              )}
            </div>
          )}
        </Panel>

        {/* results */}
        <Panel fill noPad title="Results" actions={<DataStatusBadge status={data ? "live" : undefined} />}>
          {isLoading && <TableSkeleton rows={12} cols={7} />}
          {error && !data && <ErrorState error={error} onRetry={() => refetch()} />}
          {data && filtered.length === 0 && (
            <EmptyState title="No instruments match these conditions" hint="Loosen filters or clear sector chips." />
          )}
          {data && filtered.length > 0 && (
            <div className="flex h-full flex-col">
              {/* header row (shares grid template with body rows) */}
              <div
                className="grid shrink-0 items-center border-b border-border bg-surface text-[10px] uppercase tracking-wider text-faint"
                style={{ gridTemplateColumns: gridTemplate(columns.length) }}
              >
                <span className="px-1 text-center">★</span>
                {columns.map((c) => (
                  <button
                    key={String(c.key)}
                    onClick={() =>
                      setSort((s) => (s.key === c.key ? { key: c.key, dir: s.dir === "desc" ? "asc" : "desc" } : { key: c.key, dir: "desc" }))
                    }
                    className={cn(
                      "flex items-center gap-0.5 whitespace-nowrap px-2 py-1.5 hover:text-foreground",
                      c.key === "symbol" || c.key === "sector" ? "justify-start" : "justify-end",
                      sort.key === c.key && "text-accent",
                    )}
                  >
                    {c.label}
                    {sort.key === c.key && <span className="text-[9px]">{sort.dir === "asc" ? "▲" : "▼"}</span>}
                  </button>
                ))}
              </div>

              {/* virtualized body */}
              <div ref={parentRef} className="min-h-0 flex-1 overflow-auto">
                <div style={{ height: `${virtualizer.getTotalSize()}px`, position: "relative", width: "100%" }}>
                  {virtualizer.getVirtualItems().map((vRow) => {
                    const r = filtered[vRow.index];
                    const isWatched = watched.includes(r.symbol);
                    return (
                      <div
                        key={r.symbol}
                        className="row-hover absolute left-0 grid w-full cursor-pointer items-center border-b border-border/40 text-[11px]"
                        style={{ height: `${vRow.size}px`, transform: `translateY(${vRow.start}px)`, gridTemplateColumns: gridTemplate(columns.length) }}
                        onClick={() => router.push(`/charts/${encodeURIComponent(r.symbol)}`)}
                      >
                        <span
                          className="px-1 text-center"
                          onClick={(e) => { e.stopPropagation(); toggleSymbol(r.symbol); }}
                        >
                          <Star className={cn("inline size-3", isWatched ? "text-accent" : "text-faint hover:text-muted")} fill={isWatched ? "currentColor" : "none"} />
                        </span>
                        {columns.map((c) => {
                          const v = r[c.key];
                          const isStr = c.key === "symbol" || c.key === "sector";
                          return (
                            <span
                              key={String(c.key)}
                              className={cn(
                                "num truncate whitespace-nowrap px-2",
                                isStr ? "text-left" : "text-right",
                                c.key === "symbol" && "font-bold text-foreground",
                                c.key === "changePercent" && ((v as number) >= 0 ? "text-positive" : "text-negative"),
                                !isStr && c.key !== "changePercent" && "text-muted",
                              )}
                            >
                              {v == null
                                ? "—"
                                : isStr
                                  ? String(v)
                                  : c.key === "changePercent"
                                    ? formatPercent(v as number)
                                    : c.key === "price" || c.key === "eps" || c.key === "peRatio" || c.key === "pbRatio" || c.key === "sma50" || c.key === "sma200" || c.key === "rsi14"
                                      ? formatPrice(v as number)
                                      : formatCompact(v as number)}
                            </span>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </PageShell>
  );
}

/** First two columns (star + symbol) fixed; remaining share equal width. */
function gridTemplate(colCount: number): string {
  return `28px 96px repeat(${Math.max(0, colCount - 1)}, minmax(64px, 1fr))`;
}


