"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { usePaper, derivePositions, summarizePortfolio } from "@/store/paper";
import { useLiveQuotes } from "@/lib/hooks/use-market-data";
import { cn, formatPercent, formatPrice, formatQuantity } from "@/lib/utils";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tooltip";
import { toast } from "@/store/notifications";

/** Open paper positions with live mark-to-market P&L. */
export function PositionsTable({ onCloseOnly = false }: { onCloseOnly?: boolean } = {}) {
  const router = useRouter();
  const positions = usePaper((s) => s.positions);
  const closePosition = usePaper((s) => s.closePosition);
  const symbols = React.useMemo(
    () => Object.values(positions).filter((p) => p.qty !== 0).map((p) => p.symbol),
    [positions],
  );
  const { quotes } = useLiveQuotes(symbols, { refetchIntervalMs: 10_000 });
  const prices = React.useMemo(() => {
    const m: Record<string, number> = {};
    for (const q of quotes) if (q.price != null) m[q.symbol] = q.price;
    return m;
  }, [quotes]);

  const rows = React.useMemo(() => derivePositions(positions, prices), [positions, prices]);

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No open positions"
        hint="Place a paper order from the Trading module or an order-ticket widget — fills mark against live prices."
      />
    );
  }

  const totals = rows.reduce(
    (acc, r) => ({
      value: acc.value + (r.marketValue ?? 0),
      upnl: acc.upnl + (r.unrealizedPnl ?? 0),
    }),
    { value: 0, upnl: 0 },
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        <Table>
          <THead>
            <tr>
              <Th>Symbol</Th>
              <Th align="right">Qty</Th>
              <Th align="right">Avg Entry</Th>
              <Th align="right">Last</Th>
              <Th align="right">Mkt Value</Th>
              <Th align="right">uP&L</Th>
              <Th align="right">uP&L %</Th>
              <Th align="right">rP&L</Th>
              {!onCloseOnly && <Th align="center"> </Th>}
            </tr>
          </THead>
          <tbody>
            {rows.map((r) => (
              <Tr key={r.symbol} className="cursor-pointer" onClick={() => router.push(`/charts/${encodeURIComponent(r.symbol)}`)}>
                <Td align="left" className="!font-sans">
                  <span className={cn("num font-bold", r.qty > 0 ? "text-positive" : "text-negative")}>
                    {r.symbol}
                  </span>
                  <span className="ml-1.5 text-[9px] uppercase text-faint">{r.qty > 0 ? "long" : "short"}</span>
                </Td>
                <Td align="right">{formatQuantity(r.qty)}</Td>
                <Td align="right" className="text-muted">{formatPrice(r.avgPrice)}</Td>
                <Td align="right" className="text-foreground">{r.price != null ? formatPrice(r.price) : "—"}</Td>
                <Td align="right">{r.marketValue != null ? formatPrice(r.marketValue) : "—"}</Td>
                <Td align="right" className={cn("font-medium", (r.unrealizedPnl ?? 0) >= 0 ? "text-positive" : "text-negative")}>
                  {r.unrealizedPnl != null ? formatPrice(r.unrealizedPnl) : "—"}
                </Td>
                <Td align="right" className={cn((r.unrealizedPnlPct ?? 0) >= 0 ? "text-positive" : "text-negative")}>
                  {formatPercent(r.unrealizedPnlPct)}
                </Td>
                <Td align="right" className={cn(r.realizedPnl >= 0 ? "text-positive" : "text-negative")}>
                  {formatPrice(r.realizedPnl)}
                </Td>
                {!onCloseOnly && (
                  <Td align="center" className="!px-1">
                    <Tip label="Close position at market (paper)">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const { error } = closePosition(r.symbol, prices[r.symbol] ?? NaN);
                          if (error) toast(error, { variant: "error" });
                          else toast(`Closed ${r.symbol} at market`, { variant: "success" });
                        }}
                        className="p-0.5 text-faint hover:text-negative"
                      >
                        <X className="size-3.5" />
                      </button>
                    </Tip>
                  </Td>
                )}
              </Tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-border bg-surface text-[11px] font-bold">
              <Td align="left" className="!font-sans text-muted">Total</Td>
              <Td align="right" colSpan={3} />
              <Td align="right">{formatPrice(totals.value)}</Td>
              <Td align="right" className={totals.upnl >= 0 ? "text-positive" : "text-negative"}>{formatPrice(totals.upnl)}</Td>
              <Td colSpan={onCloseOnly ? 2 : 3} />
            </tr>
          </tfoot>
        </Table>
      </div>
    </div>
  );
}

/** Open orders list with cancel actions. */
export function OrdersTable() {
  const orders = usePaper((s) => s.orders);
  const cancelOrder = usePaper((s) => s.cancelOrder);
  const pending = orders.filter((o) => o.status === "pending");
  const recent = orders.filter((o) => o.status !== "pending").slice(0, 50);

  if (orders.length === 0) {
    return <EmptyState title="No orders yet" hint="Submitted paper orders and their lifecycle appear here." />;
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-auto">
      {pending.length > 0 && (
        <>
          <div className="sticky top-0 z-10 bg-surface px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
            Working orders ({pending.length})
          </div>
          <Table>
            <tbody>
              {pending.map((o) => (
                <Tr key={o.id}>
                  <Td align="left" className="!font-sans">
                    <span className={cn("num font-bold", o.side === "buy" ? "text-positive" : "text-negative")}>
                      {o.side.toUpperCase()}
                    </span>{" "}
                    <span className="num font-medium">{o.symbol}</span>
                    <span className="ml-1.5 text-[9px] uppercase text-faint">{o.type}</span>
                  </Td>
                  <Td align="right">{formatQuantity(o.qty)}</Td>
                  <Td align="right" className="text-muted">
                    @ {formatPrice(o.type === "limit" ? o.limitPrice : o.stopPrice)}
                  </Td>
                  <Td align="center" className="!px-1">
                    <Button variant="ghost" size="xs" className="text-negative" onClick={() => cancelOrder(o.id)}>
                      Cancel
                    </Button>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </>
      )}
      <div className="bg-surface px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
        Order history
      </div>
      <Table>
        <THead>
          <tr>
            <Th>Time</Th>
            <Th>Symbol</Th>
            <Th>Side</Th>
            <Th>Type</Th>
            <Th align="right">Qty</Th>
            <Th align="right">Fill / Trigger</Th>
            <Th align="right">Fee</Th>
            <Th align="center">Status</Th>
          </tr>
        </THead>
        <tbody>
          {recent.map((o) => (
            <Tr key={o.id}>
              <Td align="left">{new Date(o.createdAt).toLocaleString("en-GB", { hour12: false })}</Td>
              <Td align="left" className="font-bold">{o.symbol}</Td>
              <Td align="left" className={o.side === "buy" ? "text-positive" : "text-negative"}>{o.side.toUpperCase()}</Td>
              <Td align="left" className="uppercase text-muted">{o.type}</Td>
              <Td align="right">{formatQuantity(o.qty)}</Td>
              <Td align="right">{o.avgFillPrice != null ? formatPrice(o.avgFillPrice) : formatPrice(o.limitPrice ?? o.stopPrice)}</Td>
              <Td align="right" className="text-muted">{formatPrice(o.feeTotal)}</Td>
              <Td align="center">
                <span
                  className={cn(
                    "px-1 text-[9px] font-bold uppercase",
                    o.status === "filled" ? "bg-positive/15 text-positive" : o.status === "cancelled" ? "bg-hover text-muted" : "bg-negative/15 text-negative",
                  )}
                >
                  {o.status}
                </span>
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}

/** Trade blotter (fills). */
export function TradesTable() {
  const trades = usePaper((s) => s.trades);
  if (trades.length === 0) return <EmptyState title="No fills yet" hint="Executed paper trades are recorded here with fees and realized P&L." />;
  return (
    <div className="h-full overflow-auto">
      <Table>
        <THead>
          <tr>
            <Th>Time</Th>
            <Th>Symbol</Th>
            <Th>Side</Th>
            <Th align="right">Qty</Th>
            <Th align="right">Price</Th>
            <Th align="right">Fee</Th>
            <Th align="right">Realized P&L</Th>
          </tr>
        </THead>
        <tbody>
          {trades.map((t) => (
            <Tr key={t.id}>
              <Td align="left">{new Date(t.time).toLocaleString("en-GB", { hour12: false })}</Td>
              <Td align="left" className="font-bold">{t.symbol}</Td>
              <Td align="left" className={t.side === "buy" ? "text-positive" : "text-negative"}>{t.side.toUpperCase()}</Td>
              <Td align="right">{formatQuantity(t.qty)}</Td>
              <Td align="right">{formatPrice(t.price)}</Td>
              <Td align="right" className="text-muted">{formatPrice(t.fee)}</Td>
              <Td align="right" className={t.realizedPnl >= 0 ? "text-positive" : "text-negative"}>
                {t.realizedPnl !== 0 ? formatPrice(t.realizedPnl) : "—"}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}

/** Compact account summary strip (equity / cash / P&L). */
export function AccountSummaryBar() {
  const paper = usePaper();
  const symbols = React.useMemo(() => Object.values(paper.positions).filter((p) => p.qty !== 0).map((p) => p.symbol), [paper.positions]);
  const { quotes } = useLiveQuotes(symbols, { refetchIntervalMs: 10_000 });
  const prices = React.useMemo(() => {
    const m: Record<string, number> = {};
    for (const q of quotes) if (q.price != null) m[q.symbol] = q.price;
    return m;
  }, [quotes]);
  const s = React.useMemo(() => summarizePortfolio(paper, prices), [paper, prices]);

  return (
    <div className="num flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-border bg-surface px-3 py-1.5 text-[11px]">
      <Stat label="Equity" value={formatPrice(s.equity)} bold />
      <Stat label="Cash" value={formatPrice(s.cash)} />
      <Stat label="Positions" value={formatPrice(s.positionsValue)} />
      <Stat label="Total P&L" value={`${s.totalPnl >= 0 ? "+" : ""}${formatPrice(s.totalPnl)} (${s.totalPnlPct.toFixed(2)}%)`} className={s.totalPnl >= 0 ? "text-positive" : "text-negative"} bold />
      <Stat label="uP&L" value={formatPrice(s.unrealizedPnl)} className={s.unrealizedPnl >= 0 ? "text-positive" : "text-negative"} />
      <Stat label="rP&L" value={formatPrice(s.realizedPnl)} className={s.realizedPnl >= 0 ? "text-positive" : "text-negative"} />
      <Stat label="Exposure" value={`${s.exposurePct.toFixed(1)}%`} />
      <Stat label="Fees paid" value={formatPrice(s.feesPaid)} className="text-muted" />
    </div>
  );
}

function Stat({ label, value, className, bold }: { label: string; value: string; className?: string; bold?: boolean }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-[9px] uppercase tracking-wider text-faint">{label}</span>
      <span className={cn(bold && "font-bold", className ?? "text-foreground")}>{value}</span>
    </span>
  );
}
