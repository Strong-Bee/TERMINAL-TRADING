"use client";

import * as React from "react";
import { Star, Plus, Trash2, Pencil, ArrowUp, ArrowDown } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { LiveQuoteTable } from "@/components/market/LiveQuoteTable";
import { useWatchlists } from "@/store/watchlists";
import { useSearch } from "@/lib/hooks/use-market-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import { toast } from "@/store/notifications";

export default function WatchlistsPage() {
  const { watchlists, activeId, create, rename, remove, setActive, addSymbol, removeSymbol, moveSymbol } = useWatchlists();
  const active = watchlists.find((w) => w.id === activeId) ?? watchlists[0];

  const [query, setQuery] = React.useState("");
  const { data: hits } = useSearch(query.length >= 1 ? query : "");
  const [renaming, setRenaming] = React.useState(false);
  const [renameDraft, setRenameDraft] = React.useState("");

  return (
    <PageShell
      title="Watchlists"
      subtitle="Manage symbol lists — synced across widgets, ticker and alert engine"
      icon={<Star />}
      actions={
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            const name = window.prompt("New watchlist name");
            if (name?.trim()) create(name.trim());
          }}
        >
          <Plus className="size-3.5" /> New List
        </Button>
      }
    >
      <div className="grid h-full min-h-0 grid-cols-1 gap-2 p-2 lg:grid-cols-[280px_1fr]">
        {/* left: lists + members */}
        <div className="flex min-h-0 flex-col gap-2">
          <Panel fill noPad title="Lists">
            <div className="flex h-full flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto p-1">
                {watchlists.map((w) => (
                  <div
                    key={w.id}
                    className={cn(
                      "group flex cursor-pointer items-center gap-1.5 px-2 py-1.5 text-xs",
                      w.id === activeId ? "bg-accent/10 text-accent" : "text-muted hover:bg-hover",
                    )}
                    onClick={() => setActive(w.id)}
                  >
                    <Star className="size-3 shrink-0" fill={w.id === activeId ? "currentColor" : "none"} />
                    {renaming && w.id === activeId ? (
                      <Input
                        autoFocus
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && renameDraft.trim()) {
                            rename(w.id, renameDraft.trim());
                            setRenaming(false);
                          }
                          if (e.key === "Escape") setRenaming(false);
                        }}
                        onBlur={() => setRenaming(false)}
                        className="h-5 text-xs"
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : (
                      <span className="truncate font-medium">{w.name}</span>
                    )}
                    <span className="num ml-auto text-[10px] text-faint">{w.symbols.length}</span>
                    <button
                      className="text-faint opacity-0 hover:text-accent group-hover:opacity-100"
                      onClick={(e) => { e.stopPropagation(); setRenameDraft(w.name); setRenaming(true); setActive(w.id); }}
                      title="Rename"
                    >
                      <Pencil className="size-3" />
                    </button>
                    {watchlists.length > 1 && (
                      <button
                        className="text-faint opacity-0 hover:text-negative group-hover:opacity-100"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Delete watchlist "${w.name}"?`)) remove(w.id);
                        }}
                        title="Delete"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* members */}
              <div className="shrink-0 border-t border-border">
                <div className="px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-faint">
                  Members — {active?.name}
                </div>
                <div className="max-h-52 overflow-y-auto">
                  {active?.symbols.map((sym, i) => (
                    <div key={sym} className="group flex items-center gap-1 px-2 py-0.5 text-[11px] hover:bg-hover">
                      <span className="num font-medium text-foreground">{sym}</span>
                      <span className="ml-auto flex gap-0.5 opacity-0 group-hover:opacity-100">
                        <button disabled={i === 0} onClick={() => active && moveSymbol(active.id, i, i - 1)} className="text-faint hover:text-foreground disabled:opacity-30">
                          <ArrowUp className="size-3" />
                        </button>
                        <button disabled={i === (active?.symbols.length ?? 0) - 1} onClick={() => active && moveSymbol(active.id, i, i + 1)} className="text-faint hover:text-foreground disabled:opacity-30">
                          <ArrowDown className="size-3" />
                        </button>
                        <button onClick={() => active && removeSymbol(sym, active.id)} className="text-faint hover:text-negative">
                          <Trash2 className="size-3" />
                        </button>
                      </span>
                    </div>
                  ))}
                  {active?.symbols.length === 0 && (
                    <div className="px-2 py-2 text-[10px] text-faint">Empty list — search and add symbols below.</div>
                  )}
                </div>
                {/* add */}
                <div className="relative border-t border-border p-1.5">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (query.trim() && active) {
                        addSymbol(query.trim().toUpperCase(), active.id);
                        toast(`${query.trim().toUpperCase()} added to ${active.name}`, { variant: "success", durationMs: 2000 });
                        setQuery("");
                      }
                    }}
                    className="flex gap-1"
                  >
                    <Input
                      value={query}
                      onChange={(e) => setQuery(e.target.value.toUpperCase())}
                      placeholder="Add symbol…"
                      className="num h-6 text-[11px]"
                    />
                    <Button type="submit" size="xs" variant="outline"><Plus className="size-3" /></Button>
                  </form>
                  {query.length >= 1 && hits && hits.length > 0 && (
                    <div className="absolute bottom-9 left-1.5 right-1.5 z-30 max-h-48 overflow-y-auto border border-border-strong bg-panel shadow-xl">
                      {hits.slice(0, 8).map((h) => (
                        <button
                          key={`${h.provider}:${h.symbol}`}
                          className="flex w-full items-center gap-2 px-2 py-1 text-left text-[11px] hover:bg-hover"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            if (active) addSymbol(h.symbol, active.id);
                            setQuery("");
                          }}
                        >
                          <span className="num w-20 shrink-0 font-bold text-accent">{h.symbol}</span>
                          <span className="truncate text-muted">{h.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Panel>
        </div>

        {/* right: quotes */}
        <Panel fill noPad title={`Live Quotes — ${active?.name ?? ""}`}>
          <LiveQuoteTable
            symbols={active?.symbols ?? []}
            columns={["watch", "name", "price", "change", "changePct", "open", "high", "low", "volume", "marketCap"]}
            refetchMs={15_000}
            emptyHint="This watchlist is empty. Add symbols from the search box."
          />
        </Panel>
      </div>
    </PageShell>
  );
}

