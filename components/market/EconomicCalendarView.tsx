"use client";

import * as React from "react";
import { CalendarDays, Info } from "lucide-react";
import { useCalendar } from "@/lib/hooks/use-market-data";
import { useNow } from "@/lib/hooks/use-now";
import { useSettings } from "@/store/settings";
import { cn } from "@/lib/utils";
import { TableSkeleton, ErrorState, EmptyState } from "@/components/ui/states";
import { DataStatusBadge } from "@/components/ui/panel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { EconomicEvent, EventImportance } from "@/lib/market-data/types";

const IMPORTANCE_STYLE: Record<EventImportance, string> = {
  high: "bg-negative",
  medium: "bg-accent",
  low: "bg-border-strong",
};

export function EconomicCalendarView({ compact = false }: { compact?: boolean }) {
  const timezone = useSettings((s) => s.timezone);
  const [importance, setImportance] = React.useState<"all" | EventImportance>("all");
  const [country, setCountry] = React.useState("all");

  // window: yesterday → +10 days (recomputed hourly from a render-pure tick)
  const now = useNow(3_600_000);
  const from = React.useMemo(
    () => (now > 0 ? new Date(now - 86400000).toISOString().slice(0, 10) : undefined),
    [now],
  );
  const to = React.useMemo(
    () => (now > 0 ? new Date(now + 10 * 86400000).toISOString().slice(0, 10) : undefined),
    [now],
  );
  const { data, isLoading, error, refetch } = useCalendar(from, to);

  const countries = React.useMemo(() => {
    const set = new Map<string, number>();
    for (const e of data?.events ?? []) set.set(e.country, (set.get(e.country) ?? 0) + 1);
    return Array.from(set.entries()).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  }, [data]);

  const filtered = React.useMemo(() => {
    let list = data?.events ?? [];
    if (importance !== "all") list = list.filter((e) => e.importance === importance);
    if (country !== "all") list = list.filter((e) => e.country === country);
    return list;
  }, [data, importance, country]);

  const byDay = React.useMemo(() => {
    const groups = new Map<string, EconomicEvent[]>();
    for (const e of filtered) {
      const day = new Date(e.time).toLocaleDateString("en-CA", { timeZone: timezone });
      const list = groups.get(day) ?? [];
      list.push(e);
      groups.set(day, list);
    }
    return groups;
  }, [filtered, timezone]);

  if (isLoading) return <TableSkeleton rows={10} cols={5} />;
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;

  if (data?.mode === "unavailable") {
    return (
      <EmptyState
        icon={<Info />}
        title="Economic calendar provider not configured"
        hint={data.message ?? "Set FMP_API_KEY on the server to enable real calendar data. Events are never fabricated."}
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* filters */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-2 py-1.5">
        <CalendarDays className="size-3.5 text-accent" />
        <Select value={importance} onValueChange={(v) => setImportance(v as typeof importance)}>
          <SelectTrigger className="h-6 w-28 text-[11px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All importance</SelectItem>
            <SelectItem value="high">High impact</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
        <Select value={country} onValueChange={setCountry}>
          <SelectTrigger className="h-6 w-24 text-[11px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All countries</SelectItem>
            {countries.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="num ml-auto text-[10px] text-faint">{filtered.length} events</span>
        {data?.mode === "demo" ? <DataStatusBadge status="demo" /> : <DataStatusBadge status="live" />}
      </div>

      {/* grouped list */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {filtered.length === 0 && <EmptyState title="No events match the current filters" />}
        {Array.from(byDay.entries()).map(([day, events]) => (
          <div key={day}>
            <div className="num sticky top-0 z-10 border-y border-border bg-surface px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
              {day}
            </div>
            {events.map((e) => (
              <div key={e.id} className="row-hover grid grid-cols-[58px_28px_1fr_auto] items-center gap-2 border-b border-border/50 px-2 py-1 text-[11px]">
                <span className="num text-muted">
                  {new Date(e.time).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: timezone, hour12: false })}
                </span>
                <span className="flex items-center gap-1">
                  <span className={cn("h-2.5 w-1", IMPORTANCE_STYLE[e.importance])} />
                  <span className="num text-[10px] font-bold text-foreground">{e.country || "—"}</span>
                </span>
                <span className="truncate text-foreground">
                  {e.title}
                  <span className="ml-1.5 text-[9px] uppercase text-faint">{e.category}</span>
                </span>
                <span className="num flex gap-2.5 text-[10px]">
                  <ValueCell label="A" value={e.actual} importance={e.importance} compare={e.forecast ?? e.previous} />
                  <ValueCell label="F" value={e.forecast} />
                  <ValueCell label="P" value={e.previous} />
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      {!compact && (
        <div className="shrink-0 border-t border-border bg-surface px-2 py-0.5 text-[9px] text-faint">
          A = actual · F = forecast · P = previous — values shown only when reported by the data provider.
        </div>
      )}
    </div>
  );
}

function ValueCell({
  label,
  value,
  importance,
  compare,
}: {
  label: string;
  value?: number | null;
  importance?: EventImportance;
  compare?: number | null;
}) {
  const beat = value != null && compare != null && value !== compare ? (value > compare ? "positive" : "negative") : null;
  return (
    <span className="flex items-center gap-0.5">
      <span className="text-faint">{label}</span>
      <span
        className={cn(
          value == null ? "text-faint" : "text-foreground",
          beat === "positive" && importance === "high" && "text-positive font-bold",
          beat === "negative" && importance === "high" && "text-negative font-bold",
        )}
      >
        {value == null ? "—" : Number(value).toFixed(Math.abs(value) < 10 ? 2 : 1)}
      </span>
    </span>
  );
}
