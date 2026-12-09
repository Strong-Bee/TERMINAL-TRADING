"use client";

import * as React from "react";
import { Plus, Star } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { LiveQuoteTable } from "@/components/market/LiveQuoteTable";
import { useWatchlists, selectActiveWatchlist } from "@/store/watchlists";
import { useSearch } from "@/lib/hooks/use-market-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/store/notifications";
import type { WidgetProps } from "./types";

/** Active watchlist widget: switch lists, add via symbol search, live quotes. */
export function WatchlistWidget(_props: WidgetProps) {
  const watchlists = useWatchlists((s) => s.watchlists);
  const activeId = useWatchlists((s) => s.activeId);
  const setActive = useWatchlists((s) => s.setActive);
  const addSymbol = useWatchlists((s) => s.addSymbol);
  const active = useWatchlists(selectActiveWatchlist);

  const [query, setQuery] = React.useState("");
  const { data: hits } = useSearch(query.length >= 1 ? query : "");
  const [showSuggestions, setShowSuggestions] = React.useState(false);

  const add = (symbol: string) => {
    const sym = symbol.toUpperCase().trim();
    if (!sym) return;
    addSymbol(sym);
    setQuery("");
    setShowSuggestions(false);
    toast(`${sym} added to ${active?.name ?? "watchlist"}`, { variant: "success", durationMs: 2500 });
  };

  return (
    <Panel
      fill
      noPad
      title="Watchlist"
      icon={<Star className="size-3.5" />}
      actions={
        <Select value={activeId} onValueChange={setActive}>
          <SelectTrigger className="h-5 w-32 border-none bg-transparent text-[10px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {watchlists.map((w) => (
              <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      {/* add symbol */}
      <div className="relative shrink-0 border-b border-border p-1.5">
        <form
          className="flex gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            add(query);
          }}
        >
          <Input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setShowSuggestions(true); }}
            onFocus={() => setShowSuggestions(true)}
            placeholder="Add symbol (AAPL, BTCUSDT, BBCA.JK…)"
            className="num h-6 text-[11px] uppercase"
          />
          <Button type="submit" size="xs" variant="outline" className="shrink-0">
            <Plus className="size-3" />
          </Button>
        </form>
        {showSuggestions && query.length >= 1 && hits && hits.length > 0 && (
          <div className="absolute left-1.5 right-1.5 top-9 z-30 max-h-56 overflow-y-auto border border-border-strong bg-panel shadow-xl">
            {hits.slice(0, 10).map((h) => (
              <button
                key={`${h.provider}:${h.symbol}`}
                className="flex w-full items-center gap-2 px-2 py-1 text-left text-[11px] hover:bg-hover"
                onMouseDown={(e) => { e.preventDefault(); add(h.symbol); }}
              >
                <span className="num w-20 shrink-0 font-bold text-accent">{h.symbol}</span>
                <span className="truncate text-muted">{h.name}</span>
                <span className="ml-auto shrink-0 text-[9px] uppercase text-faint">{h.assetClass}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="min-h-0 flex-1" onClick={() => setShowSuggestions(false)}>
        <LiveQuoteTable
          symbols={active?.symbols ?? []}
          columns={["watch", "name", "price", "changePct", "volume"]}
          refetchMs={15_000}
          emptyHint="Use the search box above or ⌘K / Ctrl+K to find instruments."
        />
      </div>
    </Panel>
  );
}
