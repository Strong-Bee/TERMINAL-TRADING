"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { TreePine } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Treemap } from "@/components/market/Treemap";
import { useHeatmap } from "@/lib/hooks/use-market-data";
import { Panel, DataStatusBadge } from "@/components/ui/panel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TableSkeleton, ErrorState } from "@/components/ui/states";

const UNIVERSES = [
  { id: "us-stocks", label: "US Stocks (S&P large caps)" },
  { id: "idx-stocks", label: "IDX Stocks (IDX blue chips)" },
  { id: "global-indices", label: "Global Indices" },
  { id: "sectors", label: "US Sectors (SPDR ETFs)" },
  { id: "crypto", label: "Crypto (top 100)" },
];

export default function HeatmapPage() {
  const router = useRouter();
  const [universe, setUniverse] = React.useState("us-stocks");
  const [timeframe, setTimeframe] = React.useState("1d");
  const [groupBy, setGroupBy] = React.useState(true);
  const { data, isLoading, error, refetch, isFetching } = useHeatmap(universe, timeframe);

  const onSelect = (symbol: string) => {
    if (universe === "crypto") router.push(`/charts/${symbol}USDT`);
    else router.push(`/charts/${encodeURIComponent(symbol)}`);
  };

  return (
    <PageShell
      title="Market Heatmap"
      subtitle="Treemap sized by market cap, colored by performance — click a cell to chart it"
      icon={<TreePine />}
      actions={
        <>
          {isFetching && <span className="size-1.5 animate-pulse rounded-full bg-accent" />}
          <Select value={timeframe} onValueChange={setTimeframe}>
            <SelectTrigger className="h-6 w-16 text-[11px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="1d">1D</SelectItem>
              <SelectItem value="7d">7D</SelectItem>
              <SelectItem value="30d">30D</SelectItem>
            </SelectContent>
          </Select>
          <Select value={universe} onValueChange={setUniverse}>
            <SelectTrigger className="h-6 w-52 text-[11px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {UNIVERSES.map((u) => (
                <SelectItem key={u.id} value={u.id}>{u.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
    >
      <div className="flex h-full min-h-0 flex-col p-2">
        <Panel
          fill
          title={`${UNIVERSES.find((u) => u.id === universe)?.label ?? universe} — ${timeframe.toUpperCase()}`}
          actions={
            <span className="flex items-center gap-2">
              {universe !== "crypto" && (
                <label className="flex items-center gap-1 text-[10px] normal-case text-muted">
                  <Switch checked={groupBy} onCheckedChange={setGroupBy} /> Group by sector
                </label>
              )}
              {data && <DataStatusBadge status={data.provenance.status} />}
            </span>
          }
          noPad
        >
          {isLoading && <TableSkeleton rows={10} cols={6} />}
          {error && <ErrorState error={error} onRetry={() => refetch()} />}
          {data && (
            <div className="h-full p-1">
              <Treemap nodes={data.nodes} groupBy={groupBy && universe !== "crypto"} onSelect={onSelect} />
            </div>
          )}
        </Panel>
      </div>
    </PageShell>
  );
}

