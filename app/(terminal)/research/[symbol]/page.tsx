"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, Star } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Panel, DataStatusBadge } from "@/components/ui/panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { TableSkeleton, ErrorState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import { Sparkline } from "@/components/ui/sparkline";
import { useProfile, useStatements, useLiveQuotes, useChart } from "@/lib/hooks/use-market-data";
import { useWatchlists } from "@/store/watchlists";
import { describeSymbol } from "@/lib/market-data/universe";
import { cn, formatCompact, formatPercent, formatPrice } from "@/lib/utils";

function Metric({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="border border-border bg-surface p-2">
      <div className="text-[9px] uppercase tracking-wider text-faint" title={hint}>{label}</div>
      <div className="num mt-0.5 text-sm font-semibold text-foreground">{value}</div>
    </div>
  );
}

function StatementsTable({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: string[];
  rows: Record<string, Array<number | null>>;
}) {
  if (columns.length === 0) return <div className="p-3 text-[11px] text-faint">No {title} data reported.</div>;
  return (
    <div className="overflow-auto">
      <Table>
        <THead>
          <tr>
            <Th className="sticky left-0 bg-surface">{title}</Th>
            {columns.map((c) => (
              <Th key={c} align="right">{c}</Th>
            ))}
          </tr>
        </THead>
        <tbody>
          {Object.entries(rows)
            .filter(([, vals]) => vals.some((v) => v != null))
            .map(([name, vals]) => (
              <Tr key={name}>
                <Td align="left" className="!font-sans sticky left-0 bg-panel text-muted">{name}</Td>
                {vals.map((v, i) => (
                  <Td key={i} align="right">
                    {v == null ? "—" : Math.abs(v) < 100 ? formatPrice(v) : formatCompact(v)}
                  </Td>
                ))}
              </Tr>
            ))}
        </tbody>
      </Table>
    </div>
  );
}

export default function ResearchSymbolPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol: raw } = React.use(params);
  const router = useRouter();
  const symbol = decodeURIComponent(raw).toUpperCase();
  const desc = describeSymbol(symbol);
  const { data: profile, isLoading: pLoading, error: pError } = useProfile(symbol);
  const { data: fin, isLoading: fLoading, error: fError } = useStatements(symbol);
  const { quotes } = useLiveQuotes([symbol], { refetchIntervalMs: 20_000 });
  const { data: chart } = useChart(symbol, "1d", 90);
  const quote = quotes[0];
  const toggleSymbol = useWatchlists((s) => s.toggleSymbol);
  const watched = useWatchlists((s) => s.watchlists.some((w) => w.symbols.includes(symbol)));

  const spark = React.useMemo(() => (chart?.candles ?? []).map((c) => c.close), [chart]);
  const m = profile?.metrics;

  return (
    <PageShell
      title={profile?.name ?? symbol}
      subtitle={`${desc.assetClass.toUpperCase()}${profile?.exchange ? ` · ${profile.exchange}` : ""}${profile?.sector ? ` · ${profile.sector}` : ""}${profile?.industry ? ` · ${profile.industry}` : ""}`}
      icon={<Building2 />}
      actions={
        <>
          <Button size="xs" variant="outline" onClick={() => router.push(`/charts/${encodeURIComponent(symbol)}`)}>
            <ArrowLeft className="size-3" /> Chart
          </Button>
          <Button size="xs" variant={watched ? "primary" : "outline"} onClick={() => toggleSymbol(symbol)}>
            <Star className="size-3" fill={watched ? "currentColor" : "none"} /> {watched ? "Watching" : "Watch"}
          </Button>
        </>
      }
    >
      <div className="space-y-2 p-2">
        {/* quote header */}
        <Panel>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div>
              <div className="num text-2xl font-black text-foreground">{formatPrice(quote?.price)}</div>
              <div className={cn("num text-xs font-medium", (quote?.changePercent ?? 0) >= 0 ? "text-positive" : "text-negative")}>
                {quote?.change != null ? `${quote.change >= 0 ? "+" : ""}${formatPrice(quote.change)}` : "—"} ({formatPercent(quote?.changePercent)})
              </div>
              {quote && <div className="mt-0.5"><DataStatusBadge status={quote.provenance.status} /></div>}
            </div>
            <div className="grid flex-1 grid-cols-2 gap-px sm:grid-cols-4 lg:grid-cols-6">
              <Metric label="Open" value={formatPrice(quote?.open)} />
              <Metric label="Day High" value={formatPrice(quote?.high)} />
              <Metric label="Day Low" value={formatPrice(quote?.low)} />
              <Metric label="Prev Close" value={formatPrice(quote?.previousClose)} />
              <Metric label="Volume" value={formatCompact(quote?.volume)} />
              <Metric label="Market Cap" value={formatCompact(m?.marketCap ?? quote?.marketCap)} />
            </div>
            {spark.length > 2 && (
              <div className="shrink-0">
                <div className="mb-0.5 text-[9px] uppercase tracking-wider text-faint">90-day</div>
                <Sparkline data={spark} width={160} height={44} />
              </div>
            )}
          </div>
        </Panel>

        {pLoading && <Panel><TableSkeleton rows={4} cols={6} /></Panel>}
        {pError && !profile && <Panel><ErrorState error={pError} /></Panel>}

        {profile && (
          <Tabs defaultValue="overview" className="flex flex-col">
            <TabsList className="w-fit">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="financials">Financials</TabsTrigger>
              <TabsTrigger value="earnings">Earnings</TabsTrigger>
            </TabsList>

            <div className="mt-2">
              <TabsContent value="overview">
                <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
                  <Panel title="Company Profile" className="lg:col-span-2">
                    <p className="whitespace-pre-line text-[11px] leading-5 text-muted">
                      {profile.description || "No description available from the provider."}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {profile.sector && <Metric label="Sector" value={<span className="text-xs">{profile.sector}</span>} />}
                      {profile.industry && <Metric label="Industry" value={<span className="text-xs">{profile.industry}</span>} />}
                      {profile.country && <Metric label="Country" value={<span className="text-xs">{profile.country}</span>} />}
                      {profile.employees != null && <Metric label="Employees" value={profile.employees.toLocaleString()} />}
                      {profile.website && (
                        <div className="col-span-full">
                          <a href={profile.website} target="_blank" rel="noopener noreferrer" className="text-[11px] text-info hover:underline">
                            {profile.website}
                          </a>
                        </div>
                      )}
                    </div>
                  </Panel>

                  <Panel title="Valuation & Key Metrics">
                    <div className="grid grid-cols-2 gap-px">
                      <Metric label="P/E (TTM)" value={m?.peRatio != null ? m.peRatio.toFixed(2) : "—"} />
                      <Metric label="Forward P/E" value={m?.forwardPe != null ? m.forwardPe.toFixed(2) : "—"} />
                      <Metric label="P/B" value={m?.pbRatio != null ? m.pbRatio.toFixed(2) : "—"} />
                      <Metric label="EPS (TTM)" value={m?.eps != null ? formatPrice(m.eps) : "—"} />
                      <Metric label="Div Yield" value={m?.dividendYield != null ? `${m.dividendYield.toFixed(2)}%` : "—"} />
                      <Metric label="Beta" value={m?.beta != null ? m.beta.toFixed(2) : "—"} />
                      <Metric label="52W High" value={formatPrice(m?.week52High)} />
                      <Metric label="52W Low" value={formatPrice(m?.week52Low)} />
                      <Metric label="Book Value" value={m?.bookValue != null ? formatPrice(m.bookValue) : "—"} />
                      <Metric label="Shares Out" value={formatCompact(m?.sharesOutstanding)} />
                      <Metric label="Target Price" value={m?.targetPrice != null ? formatPrice(m.targetPrice) : "—"} />
                      <Metric
                        label="Recommendation"
                        value={<span className="text-xs uppercase">{m?.recommendation ?? "—"}</span>}
                      />
                    </div>
                  </Panel>
                </div>
              </TabsContent>

              <TabsContent value="financials">
                {fLoading && <Panel><TableSkeleton rows={8} cols={5} /></Panel>}
                {fError && !fin && <Panel><ErrorState error={fError} /></Panel>}
                {fin && (
                  <div className="space-y-2">
                    <Panel noPad title="Profitability & Margins">
                      <div className="grid grid-cols-2 gap-px p-2 sm:grid-cols-3 lg:grid-cols-6">
                        <Metric label="Revenue (TTM)" value={formatCompact(m?.revenueTtm)} />
                        <Metric label="Gross Margin" value={m?.grossMargin != null ? `${m.grossMargin.toFixed(1)}%` : "—"} />
                        <Metric label="Operating Margin" value={m?.operatingMargin != null ? `${m.operatingMargin.toFixed(1)}%` : "—"} />
                        <Metric label="Profit Margin" value={m?.profitMargin != null ? `${m.profitMargin.toFixed(1)}%` : "—"} />
                        <Metric label="ROE" value={m?.returnOnEquity != null ? `${m.returnOnEquity.toFixed(1)}%` : "—"} />
                        <Metric label="Rev Growth" value={m?.revenueGrowth != null ? `${m.revenueGrowth.toFixed(1)}%` : "—"} />
                        <Metric label="Debt/Equity" value={m?.debtToEquity != null ? m.debtToEquity.toFixed(2) : "—"} />
                        <Metric label="Current Ratio" value={m?.currentRatio != null ? m.currentRatio.toFixed(2) : "—"} />
                        <Metric label="Free Cash Flow" value={formatCompact(m?.freeCashFlow)} />
                        <Metric label="Earnings Growth" value={m?.earningsGrowth != null ? `${m.earningsGrowth.toFixed(1)}%` : "—"} />
                      </div>
                    </Panel>
                    <Panel noPad title="Income Statement (annual)">
                      <StatementsTable title="Line item" columns={fin.statements.incomeStatement.columns} rows={fin.statements.incomeStatement.rows} />
                    </Panel>
                    <Panel noPad title="Balance Sheet (annual)">
                      <StatementsTable title="Line item" columns={fin.statements.balanceSheet.columns} rows={fin.statements.balanceSheet.rows} />
                    </Panel>
                    <Panel noPad title="Cash Flow (annual)">
                      <StatementsTable title="Line item" columns={fin.statements.cashFlow.columns} rows={fin.statements.cashFlow.rows} />
                    </Panel>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="earnings">
                <Panel noPad title="Earnings History (EPS actual vs estimate)">
                  {fin && fin.earnings.length > 0 ? (
                    <div className="overflow-auto">
                      <Table>
                        <THead>
                          <tr>
                            <Th>Period</Th>
                            <Th align="right">Estimate</Th>
                            <Th align="right">Actual</Th>
                            <Th align="right">Surprise</Th>
                          </tr>
                        </THead>
                        <tbody>
                          {fin.earnings.map((e, i) => (
                            <Tr key={i}>
                              <Td align="left">{e.date}</Td>
                              <Td align="right" className="text-muted">{e.epsEstimate != null ? formatPrice(e.epsEstimate) : "—"}</Td>
                              <Td align="right" className="font-medium">{e.epsActual != null ? formatPrice(e.epsActual) : "—"}</Td>
                              <Td align="right" className={cn(e.surprisePercent != null && e.surprisePercent >= 0 ? "text-positive" : "text-negative")}>
                                {e.surprisePercent != null ? formatPercent(e.surprisePercent) : "—"}
                              </Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                  ) : (
                    <div className="p-3 text-[11px] text-faint">
                      {fLoading ? "Loading…" : "No earnings history reported by the provider for this instrument."}
                    </div>
                  )}
                </Panel>
              </TabsContent>
            </div>
          </Tabs>
        )}
      </div>
    </PageShell>
  );
}

