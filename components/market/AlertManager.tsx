"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Bell, BellOff, Pencil, Plus, Trash2 } from "lucide-react";
import { useAlerts, alertConditionLabel, type Alert, type AlertCondition } from "@/store/alerts";
import { useLiveQuotes } from "@/lib/hooks/use-market-data";
import { formatPrice, timeAgo } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label, NumberInput } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/states";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { toast } from "@/store/notifications";

const alertSchema = z.object({
  symbol: z.string().min(1, "Symbol required").max(24),
  condition: z.enum([
    "price_above", "price_below", "pct_change_above", "pct_change_below",
    "volume_above", "rsi_above", "rsi_below",
  ]),
  value: z.number({ message: "Value required" }).finite("Value required"),
  once: z.boolean(),
  cooldownMinutes: z.number().min(1).max(1440),
  note: z.string().max(120).optional(),
});

type AlertForm = z.infer<typeof alertSchema>;

const CONDITIONS: Array<{ id: AlertCondition; label: string }> = [
  { id: "price_above", label: "Price ≥" },
  { id: "price_below", label: "Price ≤" },
  { id: "pct_change_above", label: "24h change % ≥" },
  { id: "pct_change_below", label: "24h change % ≤" },
  { id: "volume_above", label: "Volume ≥" },
  { id: "rsi_above", label: "RSI(14) ≥" },
  { id: "rsi_below", label: "RSI(14) ≤" },
];

function AlertFormDialog({
  open,
  onOpenChange,
  editing,
  defaultSymbol,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing: Alert | null;
  defaultSymbol?: string;
}) {
  const create = useAlerts((s) => s.create);
  const update = useAlerts((s) => s.update);
  const { register, handleSubmit, setValue, watch, reset, formState: { errors } } = useForm<AlertForm>({
    resolver: zodResolver(alertSchema),
    defaultValues: {
      symbol: editing?.symbol ?? defaultSymbol ?? "",
      condition: editing?.condition ?? "price_above",
      value: editing?.value ?? NaN,
      once: editing?.once ?? true,
      cooldownMinutes: editing?.cooldownMinutes ?? 60,
      note: editing?.note ?? "",
    },
  });

  React.useEffect(() => {
    if (open) {
      reset({
        symbol: editing?.symbol ?? defaultSymbol ?? "",
        condition: editing?.condition ?? "price_above",
        value: editing?.value ?? NaN,
        once: editing?.once ?? true,
        cooldownMinutes: editing?.cooldownMinutes ?? 60,
        note: editing?.note ?? "",
      });
    }
  }, [open, editing, defaultSymbol, reset]);

  const condition = watch("condition");
  const symbol = watch("symbol")?.toUpperCase() ?? "";
  const { quotes } = useLiveQuotes(symbol ? [symbol] : [], { refetchIntervalMs: 15_000 });
  const livePrice = quotes[0]?.price ?? null;

  const submit = (data: AlertForm) => {
    const payload = {
      symbol: data.symbol.toUpperCase().trim(),
      condition: data.condition,
      value: data.value,
      enabled: true,
      once: data.once,
      cooldownMinutes: data.cooldownMinutes,
      note: data.note?.trim() || undefined,
    };
    if (editing) {
      update(editing.id, { ...payload, triggered: false, triggeredAt: null });
      toast("Alert updated", { variant: "success" });
    } else {
      create(payload);
      toast(`Alert created: ${payload.symbol} ${alertConditionLabel(payload as Alert)}`, { variant: "success" });
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bell className="size-4 text-accent" /> {editing ? "Edit Alert" : "New Alert"}
          </DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form id="alert-form" onSubmit={handleSubmit(submit)} className="space-y-3">
            <div>
              <Label htmlFor="al-symbol">Symbol</Label>
              <Input id="al-symbol" className="num mt-0.5 uppercase" invalid={!!errors.symbol} placeholder="BTCUSDT, AAPL, ^GSPC…" {...register("symbol")} />
              {errors.symbol && <p className="text-[10px] text-negative">{errors.symbol.message}</p>}
              {livePrice != null && (
                <p className="num mt-0.5 text-[10px] text-faint">
                  live: {formatPrice(livePrice)}
                  {quotes[0]?.changePercent != null && ` · 24h ${quotes[0].changePercent.toFixed(2)}%`}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Condition</Label>
                <Select value={condition} onValueChange={(v) => setValue("condition", v as AlertCondition)}>
                  <SelectTrigger className="mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CONDITIONS.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="al-value">Value</Label>
                <NumberInput id="al-value" step="any" className="mt-0.5" invalid={!!errors.value} {...register("value", { valueAsNumber: true })} />
                {errors.value && <p className="text-[10px] text-negative">{errors.value.message}</p>}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-xs text-muted">
                <Switch checked={watch("once")} onCheckedChange={(v) => setValue("once", v)} />
                Trigger once
              </label>
              <div className="flex items-center gap-1.5">
                <Label htmlFor="al-cd" className="whitespace-nowrap">Cooldown</Label>
                <NumberInput id="al-cd" className="w-20" min={1} max={1440} suffix="min" {...register("cooldownMinutes", { valueAsNumber: true })} />
              </div>
            </div>
            <div>
              <Label htmlFor="al-note">Note (optional)</Label>
              <Input id="al-note" className="mt-0.5" maxLength={120} placeholder="Why this alert matters…" {...register("note")} />
            </div>
            {(condition === "rsi_above" || condition === "rsi_below") && (
              <p className="border border-info/30 bg-info/10 px-2 py-1 text-[10px] leading-4 text-info">
                RSI alerts evaluate on daily RSI(14) where the provider has sufficient history; they fire on the next
                evaluation cycle after data is available.
              </p>
            )}
          </form>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" size="sm" type="button" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="primary" size="sm" type="submit" form="alert-form">
            {editing ? "Save" : "Create Alert"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Full alert manager: create / edit / pause / delete, with live prices. */
export function AlertManager({ defaultSymbol, compact = false }: { defaultSymbol?: string; compact?: boolean }) {
  const alerts = useAlerts((s) => s.alerts);
  const toggle = useAlerts((s) => s.toggle);
  const remove = useAlerts((s) => s.remove);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Alert | null>(null);

  const symbols = React.useMemo(() => Array.from(new Set(alerts.map((a) => a.symbol))), [alerts]);
  const { quotes } = useLiveQuotes(symbols, { refetchIntervalMs: 15_000 });
  const priceMap = React.useMemo(() => new Map(quotes.map((q) => [q.symbol, q.price])), [quotes]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-2 py-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
          {alerts.filter((a) => a.enabled).length} active / {alerts.length} total
        </span>
        <Button
          size="xs"
          variant="outline"
          className="ml-auto"
          onClick={() => { setEditing(null); setDialogOpen(true); }}
        >
          <Plus className="size-3" /> New Alert
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {alerts.length === 0 ? (
          <EmptyState
            icon={<BellOff />}
            title="No alerts configured"
            hint="Create price, percentage, volume or RSI alerts — they evaluate in the background against live quotes and fire notifications."
            action={<Button size="sm" variant="primary" onClick={() => { setEditing(null); setDialogOpen(true); }}><Plus className="size-3" /> Create your first alert</Button>}
          />
        ) : (
          <Table>
            {!compact && (
              <THead>
                <tr>
                  <Th>Symbol</Th>
                  <Th>Condition</Th>
                  <Th align="right">Last</Th>
                  <Th align="center">State</Th>
                  <Th align="center">On</Th>
                  <Th align="center"> </Th>
                </tr>
              </THead>
            )}
            <tbody>
              {alerts.map((a) => {
                const price = priceMap.get(a.symbol) ?? null;
                return (
                  <Tr key={a.id}>
                    <Td align="left" className="font-bold">{a.symbol}</Td>
                    <Td align="left" className="!font-sans text-muted">
                      {alertConditionLabel(a)}
                      {a.note && <span className="ml-1 text-[9px] text-faint">· {a.note}</span>}
                    </Td>
                    <Td align="right">{price != null ? formatPrice(price) : "—"}</Td>
                    <Td align="center">
                      {a.triggered ? (
                        <span className="bg-accent/20 px-1 text-[9px] font-bold uppercase text-accent" title={a.triggeredAt ? `Fired ${timeAgo(a.triggeredAt)}` : ""}>
                          fired
                        </span>
                      ) : a.enabled ? (
                        <span className="bg-positive/15 px-1 text-[9px] font-bold uppercase text-positive">armed</span>
                      ) : (
                        <span className="bg-hover px-1 text-[9px] font-bold uppercase text-faint">paused</span>
                      )}
                    </Td>
                    <Td align="center">
                      <Switch checked={a.enabled} onCheckedChange={() => toggle(a.id)} />
                    </Td>
                    <Td align="center" className="!px-1">
                      <span className="flex items-center justify-center gap-0.5">
                        <button
                          className="p-0.5 text-faint hover:text-accent"
                          onClick={() => { setEditing(a); setDialogOpen(true); }}
                          title="Edit"
                        >
                          <Pencil className="size-3" />
                        </button>
                        <button className="p-0.5 text-faint hover:text-negative" onClick={() => remove(a.id)} title="Delete">
                          <Trash2 className="size-3" />
                        </button>
                      </span>
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </div>

      <AlertFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editing={editing}
        defaultSymbol={defaultSymbol}
      />
    </div>
  );
}

export { AlertFormDialog };
