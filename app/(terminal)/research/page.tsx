"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, Search } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Panel } from "@/components/ui/panel";
import { Input } from "@/components/ui/input";
import { useSearch } from "@/lib/hooks/use-market-data";
import { US_LARGE_CAPS, IDX_STOCKS, SECTORS } from "@/lib/market-data/universe";

export default function ResearchPage() {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const { data: hits, isFetching } = useSearch(query.length >= 2 ? query : "");

  return (
    <PageShell
      title="Research"
      subtitle="Company profiles, financial statements, ratios and earnings history"
      icon={<FlaskConical />}
    >
      <div className="space-y-2 p-2">
        <Panel title="Instrument Lookup">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value.toUpperCase())}
              placeholder="Search any listed company or ticker (min 2 chars)…"
              className="num h-8 pl-7"
              autoFocus
            />
            {query.length >= 2 && hits && (
              <div className="absolute left-0 right-0 top-9 z-30 max-h-72 overflow-y-auto border border-border-strong bg-panel shadow-xl">
                {isFetching && <div className="px-2 py-1 text-[10px] text-faint">searching…</div>}
                {hits.map((h) => (
                  <button
                    key={`${h.provider}:${h.symbol}`}
                    className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-xs hover:bg-hover"
                    onClick={() => router.push(`/research/${encodeURIComponent(h.symbol)}`)}
                  >
                    <span className="num w-24 shrink-0 font-bold text-accent">{h.symbol}</span>
                    <span className="flex-1 truncate text-foreground">{h.name}</span>
                    <span className="text-[9px] uppercase text-faint">{h.assetClass}</span>
                    <span className="text-[9px] text-faint">{h.exchange}</span>
                  </button>
                ))}
                {!isFetching && hits.length === 0 && (
                  <div className="px-2 py-2 text-[11px] text-faint">No matches.</div>
                )}
              </div>
            )}
          </div>
        </Panel>

        <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          <Panel noPad title="US Large Caps">
            <div className="grid max-h-96 grid-cols-2 gap-px overflow-y-auto p-1 sm:grid-cols-3">
              {US_LARGE_CAPS.map((s) => (
                <button
                  key={s.symbol}
                  onClick={() => router.push(`/research/${s.symbol}`)}
                  className="flex items-baseline gap-1.5 px-1.5 py-1 text-left hover:bg-hover"
                >
                  <span className="num text-[11px] font-bold text-foreground">{s.symbol}</span>
                  <span className="truncate text-[10px] text-faint">{s.name}</span>
                </button>
              ))}
            </div>
          </Panel>
          <Panel noPad title="IDX Blue Chips">
            <div className="grid max-h-96 grid-cols-2 gap-px overflow-y-auto p-1 sm:grid-cols-3">
              {IDX_STOCKS.map((s) => (
                <button
                  key={s.symbol}
                  onClick={() => router.push(`/research/${encodeURIComponent(s.symbol)}`)}
                  className="flex items-baseline gap-1.5 px-1.5 py-1 text-left hover:bg-hover"
                >
                  <span className="num text-[11px] font-bold text-foreground">{s.symbol.replace(".JK", "")}</span>
                  <span className="truncate text-[10px] text-faint">{s.name}</span>
                </button>
              ))}
            </div>
          </Panel>
        </div>

        <Panel title="Sector reference (SPDR ETFs)">
          <div className="flex flex-wrap gap-1.5">
            {SECTORS.map((s) => (
              <button
                key={s.etf}
                onClick={() => router.push(`/research/${s.etf}`)}
                className="border border-border bg-surface px-2 py-1 text-[11px] text-muted hover:border-accent/50 hover:text-foreground"
              >
                <span className="num font-bold text-accent">{s.etf}</span> · {s.sector}
              </button>
            ))}
          </div>
        </Panel>
      </div>
    </PageShell>
  );
}

