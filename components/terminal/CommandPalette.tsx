"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search, X } from "lucide-react";
import { COMMANDS, findSlashCommand, fuzzyScore, type Command, type CommandContext } from "@/lib/commands/registry";
import { useSearch } from "@/lib/hooks/use-market-data";
import { useSettings } from "@/store/settings";
import { useWorkspaces } from "@/store/workspaces";
import {
  GLOBAL_INDICES, FOREX_PAIRS, COMMODITIES, US_LARGE_CAPS, IDX_STOCKS, MAJOR_CRYPTOS,
} from "@/lib/market-data/universe";
import { cn } from "@/lib/utils";
import type { SearchHit } from "@/lib/market-data/types";
import type { AssetClass } from "@/lib/market-data/types";

const STATIC_UNIVERSE: SearchHit[] = [
  ...MAJOR_CRYPTOS.map((s) => ({ symbol: s, name: `${s} · Binance`, assetClass: "crypto" as AssetClass, exchange: "Binance", provider: "static" })),
  ...GLOBAL_INDICES.map((i) => ({ symbol: i.symbol, name: i.name, assetClass: i.assetClass, exchange: i.exchange, provider: "static" })),
  ...FOREX_PAIRS.map((i) => ({ symbol: i.symbol, name: i.name, assetClass: i.assetClass, exchange: i.exchange, provider: "static" })),
  ...COMMODITIES.map((i) => ({ symbol: i.symbol, name: i.name, assetClass: i.assetClass, exchange: i.exchange, provider: "static" })),
  ...US_LARGE_CAPS.map((s) => ({ symbol: s.symbol, name: s.name, assetClass: "stock" as AssetClass, exchange: "US", provider: "static" })),
  ...IDX_STOCKS.map((s) => ({ symbol: s.symbol, name: s.name, assetClass: "stock" as AssetClass, exchange: "IDX", provider: "static" })),
];

type ResultItem =
  | { kind: "command"; command: Command; arg?: string }
  | { kind: "symbol"; hit: SearchHit };

const ASSET_COLORS: Record<string, string> = {
  crypto: "text-accent",
  stock: "text-info",
  index: "text-positive",
  forex: "text-muted",
  commodity: "text-accent",
  etf: "text-info",
  future: "text-muted",
  bond: "text-muted",
};

export interface CommandPaletteHandle {
  open: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onAddWidget,
  onNewWorkspace,
}: {
  open: boolean;
  onClose: () => void;
  onAddWidget: () => void;
  onNewWorkspace: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [selected, setSelected] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const toggleTheme = useSettings((s) => s.toggleTheme);
  const toggleSidebar = useSettings((s) => s.toggleSidebar);
  const resetWorkspaces = useWorkspaces((s) => s.resetToDefaults);

  // Reset selection when the query changes; clear query when reopened.
  // (Guarded render-phase state adjustment — no cascading effects.)
  const [prevQuery, setPrevQuery] = React.useState(query);
  if (prevQuery !== query) {
    setPrevQuery(query);
    setSelected(0);
  }
  const [wasOpen, setWasOpen] = React.useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setQuery("");
  }

  const isSlash = query.startsWith("/");
  const slash = isSlash ? findSlashCommand(query) : null;
  const plainQuery = isSlash ? query.slice(1).split(/\s+/)[0] : query.trim();
  const { data: remoteHits } = useSearch(plainQuery.length >= 2 && !isSlash ? plainQuery : "");

  const navigate = React.useCallback(
    (href: string) => {
      onClose();
      router.push(href);
    },
    [onClose, router],
  );

  const ctx: CommandContext = React.useMemo(
    () => ({
      navigate,
      toggleTheme,
      toggleSidebar,
      openChart: (symbol) => navigate(`/charts/${encodeURIComponent(symbol)}`),
      openAddWidget: () => { onClose(); onAddWidget(); },
      resetWorkspaces: () => { onClose(); resetWorkspaces(); },
      newWorkspace: () => { onClose(); onNewWorkspace(); },
      focusSearch: () => { onClose(); },
    }),
    [navigate, toggleTheme, toggleSidebar, onClose, onAddWidget, onNewWorkspace, resetWorkspaces],
  );

  const results: ResultItem[] = React.useMemo(() => {
    const out: ResultItem[] = [];

    if (isSlash) {
      const head = plainQuery.toLowerCase();
      if (slash) {
        out.push({ kind: "command", command: slash.command, arg: slash.arg });
      } else {
        for (const c of COMMANDS) {
          if (c.slash?.startsWith(head)) out.push({ kind: "command", command: c });
        }
      }
      return out.slice(0, 12);
    }

    if (!query.trim()) {
      return COMMANDS.filter((c) => c.section === "Navigate").slice(0, 10).map((c) => ({ kind: "command" as const, command: c }));
    }

    // commands
    for (const c of COMMANDS) {
      const score = Math.max(
        fuzzyScore(query, c.title),
        ...(c.keywords ?? []).map((k) => fuzzyScore(query, k)),
      );
      if (score >= 0) out.push({ kind: "command", command: c });
    }

    // static symbols first (instant), then remote provider hits
    const seen = new Set<string>();
    const symResults: ResultItem[] = [];
    for (const hit of STATIC_UNIVERSE) {
      const score = Math.max(fuzzyScore(query, hit.symbol), fuzzyScore(query, hit.name) * 0.8);
      if (score >= 0 && !seen.has(hit.symbol)) {
        seen.add(hit.symbol);
        symResults.push({ kind: "symbol", hit });
      }
    }
    for (const hit of remoteHits ?? []) {
      if (!seen.has(hit.symbol)) {
        seen.add(hit.symbol);
        symResults.push({ kind: "symbol", hit });
      }
    }
    return [...out, ...symResults].slice(0, 16);
  }, [query, isSlash, plainQuery, slash, remoteHits]);

  // Selection is clamped to the current result set (no effect-driven reset).
  const sel = results.length === 0 ? 0 : Math.min(selected, results.length - 1);

  React.useEffect(() => {
    // focus the input whenever the palette opens (DOM sync, no state writes)
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 10);
    return () => clearTimeout(t);
  }, [open]);

  React.useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const execute = React.useCallback(
    (item: ResultItem | undefined) => {
      if (!item) return;
      if (item.kind === "command") {
        item.command.run(ctx, item.arg);
        if (!item.arg && item.command.slash) onClose();
      } else {
        onClose();
        router.push(`/charts/${encodeURIComponent(item.hit.symbol)}`);
      }
    },
    [ctx, onClose, router],
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center pt-[12vh]" role="dialog" aria-label="Command palette">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative w-full max-w-xl border border-border-strong bg-panel shadow-2xl shadow-black/70">
        {/* input row */}
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="size-4 shrink-0 text-faint" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setSelected((s) => Math.min(s + 1, results.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setSelected((s) => Math.max(s - 1, 0)); }
              else if (e.key === "Enter") { e.preventDefault(); execute(results[sel]); }
              else if (e.key === "Escape") { e.preventDefault(); onClose(); }
            }}
            placeholder="Search symbols, run /commands…  e.g. /chart BTCUSDT, AAPL, /screener"
            className="num h-10 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:font-sans placeholder:text-faint"
            spellCheck={false}
            autoComplete="off"
          />
          <button onClick={onClose} className="text-faint hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>

        {/* results */}
        <div ref={listRef} className="max-h-[50vh] overflow-y-auto py-1">
          {results.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-faint">
              No matches. Try <span className="num text-accent">/chart BTCUSDT</span> or a ticker like{" "}
              <span className="num text-accent">AAPL</span>
            </div>
          )}
          {results.map((item, i) => (
            <button
              key={item.kind === "command" ? item.command.id : `${item.hit.provider}:${item.hit.symbol}`}
              data-idx={i}
              onMouseEnter={() => setSelected(i)}
              onClick={() => execute(item)}
              className={cn(
                "flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-xs",
                i === sel ? "bg-hover" : "bg-transparent",
              )}
            >
              {item.kind === "command" ? (
                <>
                  {item.command.icon && <item.command.icon className="size-4 shrink-0 text-accent" />}
                  <span className="flex-1 truncate text-foreground">{item.command.title}</span>
                  {item.arg && <span className="num shrink-0 text-accent">{item.arg}</span>}
                  {item.command.hint && !item.arg && (
                    <span className="num shrink-0 text-[10px] text-faint">{item.command.hint}</span>
                  )}
                  <span className="shrink-0 text-[10px] uppercase tracking-wide text-faint">{item.command.section}</span>
                </>
              ) : (
                <>
                  <span className={cn("num w-20 shrink-0 font-semibold", ASSET_COLORS[item.hit.assetClass] ?? "text-foreground")}>
                    {item.hit.symbol}
                  </span>
                  <span className="flex-1 truncate text-muted">{item.hit.name}</span>
                  {item.hit.exchange && <span className="shrink-0 text-[10px] text-faint">{item.hit.exchange}</span>}
                  <span className="shrink-0 text-[10px] uppercase text-faint">{item.hit.assetClass}</span>
                </>
              )}
            </button>
          ))}
        </div>

        {/* footer */}
        <div className="flex items-center justify-between border-t border-border bg-surface px-3 py-1.5 text-[10px] text-faint">
          <span>↑↓ navigate · <CornerDownLeft className="inline size-3" /> execute · esc close</span>
          <span>Slash commands: /market /chart /screener /portfolio /news /calendar /watchlist /settings</span>
        </div>
      </div>
    </div>
  );
}
