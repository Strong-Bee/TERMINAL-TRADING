"use client";

import * as React from "react";
import { ExternalLink, Newspaper, Search, Star } from "lucide-react";
import { useNews } from "@/lib/hooks/use-market-data";
import { useAllWatchedSymbols } from "@/store/watchlists";
import { cn, timeAgo } from "@/lib/utils";
import { TableSkeleton, ErrorState, EmptyState } from "@/components/ui/states";
import { Input } from "@/components/ui/input";
import { DataStatusBadge } from "@/components/ui/panel";
import {
  Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import type { NewsArticle } from "@/lib/market-data/types";

const CATEGORIES = [
  { id: "", label: "All" },
  { id: "markets", label: "Markets" },
  { id: "crypto", label: "Crypto" },
  { id: "economy", label: "Economy" },
  { id: "commodities", label: "Commodities" },
  { id: "forex", label: "FX" },
] as const;

/**
 * Financial news feed — aggregated from public RSS feeds of established
 * publishers. Every card keeps its source, publication timestamp and a link
 * to the original article. Headlines are never generated or modified.
 */
export function NewsFeed({
  compact = false,
  symbolFilter,
}: {
  compact?: boolean;
  /** restrict to a specific instrument (research pages) */
  symbolFilter?: string;
}) {
  const [category, setCategory] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [watchOnly, setWatchOnly] = React.useState(false);
  const [openArticle, setOpenArticle] = React.useState<NewsArticle | null>(null);
  const watched = useAllWatchedSymbols();
  const watchedSet = React.useMemo(
    () => new Set(watched.map((s) => s.replace(".JK", ""))),
    [watched],
  );

  const { data, isLoading, error, refetch } = useNews({
    category: category || undefined,
    q: query.trim() || undefined,
    symbol: symbolFilter,
    limit: compact ? 30 : 120,
  });

  const articles = React.useMemo(() => {
    let list = data ?? [];
    if (watchOnly) {
      list = list.filter((a) => a.symbols.some((s) => watchedSet.has(s)));
    }
    return list;
  }, [data, watchOnly, watchedSet]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* filters */}
      <div className={cn("flex shrink-0 flex-wrap items-center gap-1 border-b border-border px-2 py-1.5", compact && "py-1")}>
        {!compact && (
          <div className="relative mr-1 w-44">
            <Search className="pointer-events-none absolute left-1.5 top-1/2 size-3 -translate-y-1/2 text-faint" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search headlines…"
              className="h-6 pl-6 text-[11px]"
            />
          </div>
        )}
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setCategory(c.id)}
            className={cn(
              "px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide transition-colors",
              category === c.id ? "bg-accent/20 text-accent" : "text-muted hover:bg-hover hover:text-foreground",
            )}
          >
            {c.label}
          </button>
        ))}
        {!compact && !symbolFilter && (
          <button
            onClick={() => setWatchOnly((v) => !v)}
            className={cn(
              "ml-auto flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide transition-colors",
              watchOnly ? "bg-accent/20 text-accent" : "text-muted hover:bg-hover",
            )}
            title="Only news mentioning watchlist symbols"
          >
            <Star className="size-3" fill={watchOnly ? "currentColor" : "none"} /> Watchlist
          </button>
        )}
      </div>

      {/* list */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {isLoading && <TableSkeleton rows={6} cols={2} />}
        {error && !data && <ErrorState error={error} onRetry={() => refetch()} />}
        {!isLoading && articles.length === 0 && (
          <EmptyState
            icon={<Newspaper />}
            title={watchOnly ? "No watchlist-related news right now" : "No articles match the current filters"}
            hint={watchOnly ? "Disable the watchlist filter to see all headlines." : undefined}
          />
        )}
        {articles.map((a) => (
          <article
            key={a.id}
            onClick={() => setOpenArticle(a)}
            className="row-hover cursor-pointer border-b border-border/60 px-2 py-1.5"
          >
            <div className="flex items-start justify-between gap-2">
              <h4 className={cn("text-xs font-medium leading-4 text-foreground", compact ? "line-clamp-2" : "line-clamp-3")}>
                {a.title}
              </h4>
              <span className="num shrink-0 text-[9px] text-faint">{timeAgo(a.publishedAt)}</span>
            </div>
            {!compact && a.summary && <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-muted">{a.summary}</p>}
            <div className="mt-1 flex items-center gap-2 text-[9px] text-faint">
              <span className="font-semibold uppercase tracking-wide text-accent/80">{a.source}</span>
              <span className="uppercase">{a.category}</span>
              {a.symbols.length > 0 && (
                <span className="num flex gap-1">
                  {a.symbols.slice(0, 3).map((s) => (
                    <span key={s} className="border border-border px-1 text-info">{s}</span>
                  ))}
                </span>
              )}
            </div>
          </article>
        ))}
      </div>

      {!compact && articles.length > 0 && (
        <div className="flex shrink-0 items-center justify-between border-t border-border bg-surface px-2 py-0.5">
          <span className="text-[9px] text-faint">Aggregated via public RSS · original sources linked per article</span>
          <DataStatusBadge status="live" />
        </div>
      )}

      {/* detail */}
      <Dialog open={openArticle != null} onOpenChange={(v) => !v && setOpenArticle(null)}>
        <DialogContent className="max-w-xl">
          {openArticle && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xs normal-case tracking-normal">{openArticle.title}</DialogTitle>
              </DialogHeader>
              <DialogBody>
                <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                  <span className="font-semibold text-accent">{openArticle.source}</span>
                  <span>·</span>
                  <span>{new Date(openArticle.publishedAt).toLocaleString()}</span>
                  <span>·</span>
                  <span className="uppercase">{openArticle.category}</span>
                  {openArticle.symbols.map((s) => (
                    <span key={s} className="num border border-border px-1 text-info">{s}</span>
                  ))}
                </div>
                {openArticle.summary && <p className="text-xs leading-5 text-foreground">{openArticle.summary}</p>}
                <p className="mt-3 text-[11px] leading-4 text-faint">
                  The terminal shows the publisher&apos;s summary. Open the original article for the full text.
                </p>
                <a
                  href={openArticle.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 border border-accent/50 bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/20"
                >
                  Read on {openArticle.source} <ExternalLink className="size-3" />
                </a>
              </DialogBody>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
