"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertTriangle, Info } from "lucide-react";
import { usePaper } from "@/store/paper";
import { useLiveQuotes } from "@/lib/hooks/use-market-data";
import { useSettings } from "@/store/settings";
import { cn, formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label, NumberInput } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/store/notifications";

const orderSchema = z
  .object({
    side: z.enum(["buy", "sell"]),
    type: z.enum(["market", "limit", "stop"]),
    qty: z.number({ message: "Quantity required" }).positive("Quantity must be > 0"),
    limitPrice: z.number().optional(),
    stopPrice: z.number().optional(),
  })
  .refine((d) => d.type !== "limit" || (d.limitPrice != null && d.limitPrice > 0), {
    message: "Limit price required",
    path: ["limitPrice"],
  })
  .refine((d) => d.type !== "stop" || (d.stopPrice != null && d.stopPrice > 0), {
    message: "Stop price required",
    path: ["stopPrice"],
  });

type OrderForm = z.infer<typeof orderSchema>;

/**
 * PAPER-trading order ticket. Executions are simulated locally against
 * live provider prices — this terminal has NO brokerage connectivity and
 * cannot place real orders. The banner below makes that explicit.
 */
export function OrderTicket({ symbol, onSymbolChange }: { symbol: string; onSymbolChange?: (s: string) => void }) {
  const placeOrder = usePaper((s) => s.placeOrder);
  const cash = usePaper((s) => s.cash);
  const feeBps = usePaper((s) => s.feeBps);
  const timezone = useSettings((s) => s.timezone);
  const { quotes } = useLiveQuotes([symbol], { refetchIntervalMs: 10_000 });
  const quote = quotes[0];
  const price = quote?.price ?? null;

  const {
    register, handleSubmit, watch, setValue, formState: { errors }, reset,
  } = useForm<OrderForm>({
    resolver: zodResolver(orderSchema),
    defaultValues: { side: "buy", type: "market", qty: undefined as unknown as number },
    shouldUnregister: true,
  });

  const [side, type, qty, limitPrice, stopPrice] = watch(["side", "type", "qty", "limitPrice", "stopPrice"]);

  // when symbol changes, prefill sensible qty
  React.useEffect(() => {
    reset({ side: "buy", type: "market", qty: undefined as unknown as number });
  }, [symbol, reset]);

  const execPrice = type === "market" ? price : type === "limit" ? (limitPrice ?? null) : (stopPrice ?? null);
  const notional = qty && execPrice ? qty * execPrice : null;
  const fee = notional != null ? (notional * feeBps) / 10_000 : null;
  const buyingPower = cash;

  const pctOfBuyingPower = (pct: number) => {
    if (price == null || price <= 0) return;
    const target = ((buyingPower * pct) / (price * (1 + feeBps / 10_000)));
    setValue("qty", parseFloat(target.toFixed(target > 10 ? 2 : 6)), { shouldValidate: true });
  };

  const onSubmit = (data: OrderForm) => {
    const { order, error } = placeOrder({
      symbol,
      side: data.side,
      type: data.type,
      qty: data.qty,
      limitPrice: data.limitPrice,
      stopPrice: data.stopPrice,
      refPrice: price,
    });
    if (error) {
      toast(`Order rejected: ${error}`, { variant: "error", durationMs: 5000 });
      return;
    }
    if (order.status === "filled") {
      toast(`${data.side.toUpperCase()} ${data.qty} ${symbol} filled @ ${formatPrice(order.avgFillPrice ?? price)}`, {
        variant: "success",
      });
    } else {
      toast(`${data.side.toUpperCase()} ${data.type} order placed for ${data.qty} ${symbol}`, { variant: "info" });
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* simulated banner */}
      <div className="mb-2 flex items-start gap-1.5 border border-accent/40 bg-accent/10 px-2 py-1.5 text-[10px] leading-3.5 text-accent">
        <AlertTriangle className="mt-px size-3 shrink-0" />
        <span>
          <strong>PAPER TRADING — SIMULATED ONLY.</strong> Orders execute locally against live market prices. This
          terminal is not connected to any broker and cannot place real orders.
        </span>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-2">
        {/* side/type are controlled via setValue; keep them registered under shouldUnregister */}
        <input type="hidden" {...register("side")} />
        <input type="hidden" {...register("type")} />
        {/* symbol */}
        <div>
          <Label htmlFor="ot-symbol">Symbol</Label>
          {onSymbolChange ? (
            <Input
              id="ot-symbol"
              value={symbol}
              onChange={(e) => onSymbolChange(e.target.value.toUpperCase())}
              className="num mt-0.5 font-bold"
            />
          ) : (
            <div className="num mt-0.5 border border-border bg-surface px-2 py-1 text-sm font-bold">{symbol}</div>
          )}
          {quote && price != null && (
            <div className="num mt-0.5 flex items-center gap-2 text-[11px]">
              <span className="font-bold text-foreground">{formatPrice(price)}</span>
              <span className={quote.changePercent != null && quote.changePercent >= 0 ? "text-positive" : "text-negative"}>
                {quote.changePercent != null ? `${quote.changePercent >= 0 ? "+" : ""}${quote.changePercent.toFixed(2)}%` : ""}
              </span>
              {quote.bid != null && quote.ask != null && (
                <span className="text-faint">B {formatPrice(quote.bid)} / A {formatPrice(quote.ask)}</span>
              )}
              <span className="text-faint">{new Date(quote.provenance.timestamp).toLocaleTimeString("en-GB", { timeZone: timezone, hour12: false })}</span>
            </div>
          )}
          {price == null && (
            <div className="mt-0.5 flex items-center gap-1 text-[10px] text-faint">
              <Info className="size-3" /> waiting for a live price…
            </div>
          )}
        </div>

        {/* side + type */}
        <div className="grid grid-cols-2 gap-2">
          <div className="grid grid-cols-2 gap-px border border-border">
            <button
              type="button"
              onClick={() => setValue("side", "buy")}
              className={cn("py-1.5 text-xs font-bold uppercase transition-colors", side === "buy" ? "bg-positive text-black" : "bg-surface text-muted hover:text-foreground")}
            >
              Buy
            </button>
            <button
              type="button"
              onClick={() => setValue("side", "sell")}
              className={cn("py-1.5 text-xs font-bold uppercase transition-colors", side === "sell" ? "bg-negative text-white" : "bg-surface text-muted hover:text-foreground")}
            >
              Sell
            </button>
          </div>
          <Select value={type} onValueChange={(v) => setValue("type", v as OrderForm["type"])}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="market">Market</SelectItem>
              <SelectItem value="limit">Limit</SelectItem>
              <SelectItem value="stop">Stop</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* quantity */}
        <div>
          <Label htmlFor="ot-qty">Quantity</Label>
          <NumberInput id="ot-qty" step="any" min={0} suffix={symbol} invalid={!!errors.qty} className="mt-0.5" {...register("qty", { valueAsNumber: true })} />
          {errors.qty && <p className="mt-0.5 text-[10px] text-negative">{errors.qty.message}</p>}
          <div className="mt-1 flex gap-1">
            {[0.25, 0.5, 0.75, 1].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => pctOfBuyingPower(p)}
                className="flex-1 border border-border bg-surface py-0.5 text-[10px] text-muted transition-colors hover:bg-hover hover:text-foreground"
              >
                {p * 100}%
              </button>
            ))}
          </div>
        </div>

        {/* conditional prices */}
        {type === "limit" && (
          <div>
            <Label htmlFor="ot-limit">Limit price</Label>
            <NumberInput id="ot-limit" step="any" min={0} invalid={!!errors.limitPrice} className="mt-0.5" {...register("limitPrice", { valueAsNumber: true })} />
            {errors.limitPrice && <p className="mt-0.5 text-[10px] text-negative">{errors.limitPrice.message}</p>}
          </div>
        )}
        {type === "stop" && (
          <div>
            <Label htmlFor="ot-stop">Stop trigger price</Label>
            <NumberInput id="ot-stop" step="any" min={0} invalid={!!errors.stopPrice} className="mt-0.5" {...register("stopPrice", { valueAsNumber: true })} />
            {errors.stopPrice && <p className="mt-0.5 text-[10px] text-negative">{errors.stopPrice.message}</p>}
            <p className="mt-0.5 text-[10px] text-faint">
              Triggers a simulated market {side} when price {side === "buy" ? "rises to" : "falls to"} the stop level.
            </p>
          </div>
        )}

        {/* estimate */}
        <div className="space-y-0.5 border border-border bg-surface p-2 text-[11px]">
          <Row label="Estimated price" value={execPrice != null ? formatPrice(execPrice) : "—"} />
          <Row label="Notional" value={notional != null ? formatPrice(notional) : "—"} />
          <Row label={`Fee (${(feeBps / 100).toFixed(2)}%)`} value={fee != null ? formatPrice(fee) : "—"} />
          <Row label="Buying power" value={formatPrice(buyingPower)} />
          {side === "buy" && notional != null && notional + (fee ?? 0) > buyingPower && (
            <p className="text-[10px] font-medium text-negative">Exceeds available cash</p>
          )}
        </div>

        <Button
          type="submit"
          variant={side === "buy" ? "buy" : "sell"}
          size="md"
          className={cn("w-full font-bold uppercase", side === "buy" && "bg-positive text-black hover:bg-positive/80", side === "sell" && "bg-negative text-white hover:bg-negative/80")}
        >
          {side === "buy" ? "Buy" : "Sell"} {symbol || "—"} · Paper
        </Button>
      </form>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted">{label}</span>
      <span className="num text-foreground">{value}</span>
    </div>
  );
}
