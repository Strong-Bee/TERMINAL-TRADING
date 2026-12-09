"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Panel, DataStatusBadge } from "@/components/ui/panel";
import { NewsFeed } from "@/components/market/NewsFeed";
import { EconomicCalendarView } from "@/components/market/EconomicCalendarView";
import { Treemap } from "@/components/market/Treemap";
import { useHeatmap } from "@/lib/hooks/use-market-data";
import { TableSkeleton, ErrorState } from "@/components/ui/states";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useWorkspaces } from "@/store/workspaces";
import type { WidgetProps } from "./types";

export function NewsWidget(_props: WidgetProps) {
  return (
    <Panel fill noPad title="Financial News — live RSS aggregation">
      <NewsFeed compact />
    </Panel>
  );
}

export function CalendarWidget(_props: WidgetProps) {
  return (
    <Panel fill noPad title="Economic Calendar">
      <EconomicCalendarView compact />
    </Panel>
  );
}

const UNIVERSES = [
  { id: "us-stocks", label: "US Stocks" },
  { id: "idx-stocks", label: "IDX Stocks" },
  { id: "global-indices", label: "Global Indices" },
  { id: "sectors", label: "Sectors" },
  { id: "crypto", label: "Crypto" },
];

export function HeatmapWidget({ instance }: WidgetProps) {
  const router = useRouter();
  const updateConfig = useWorkspaces((s) => s.updateWidgetConfig);
  const universe = String(instance.config.universe ?? "us-stocks");
  const timeframe = String(instance.config.timeframe ?? "1d");
  const { data, isLoading, error, refetch } = useHeatmap(universe, timeframe);

  const onSelect = (symbol: string) => {
    if (universe === "crypto") router.push(`/charts/${symbol}USDT`);
    else router.push(`/charts/${encodeURIComponent(symbol)}`);
  };

  return (
    <Panel
      fill
      noPad
      title="Market Heatmap"
      actions={
        <span className="flex items-center gap-1">
          <Select value={timeframe} onValueChange={(v) => updateConfig(instance.id, { timeframe: v })}>
            <SelectTrigger className="h-5 w-14 text-[10px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="1d">1D</SelectItem>
              <SelectItem value="7d">7D</SelectItem>
              <SelectItem value="30d">30D</SelectItem>
            </SelectContent>
          </Select>
          <Select value={universe} onValueChange={(v) => updateConfig(instance.id, { universe: v })}>
            <SelectTrigger className="h-5 w-28 text-[10px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {UNIVERSES.map((u) => (
                <SelectItem key={u.id} value={u.id}>{u.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {data && <DataStatusBadge status={data.provenance.status} />}
        </span>
      }
    >
      {isLoading && <TableSkeleton rows={6} cols={4} />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && (
        <div className="h-full min-h-0 p-1">
          <Treemap nodes={data.nodes} onSelect={onSelect} groupBy={universe !== "crypto"} />
        </div>
      )}
    </Panel>
  );
}
