"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { scheduleDismiss, useToasts, type Toast } from "@/store/notifications";
import { cn } from "@/lib/utils";

const ICONS = {
  info: Info,
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
} as const;

const COLORS = {
  info: "border-info/50 text-info",
  success: "border-positive/50 text-positive",
  error: "border-negative/50 text-negative",
  warning: "border-accent/50 text-accent",
} as const;

function ToastCard({ t }: { t: Toast }) {
  const dismiss = useToasts((s) => s.dismiss);
  React.useEffect(() => {
    scheduleDismiss(t.id, t.durationMs);
  }, [t.id, t.durationMs]);
  const Icon = ICONS[t.variant];
  return (
    <div
      className={cn(
        "pointer-events-auto flex w-80 items-start gap-2 border bg-panel p-2.5 shadow-xl shadow-black/50",
        COLORS[t.variant],
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold text-foreground">{t.title}</div>
        {t.body && <div className="mt-0.5 break-words text-[11px] leading-4 text-muted">{t.body}</div>}
      </div>
      <button onClick={() => dismiss(t.id)} className="text-faint transition-colors hover:text-foreground">
        <X className="size-3.5" />
      </button>
    </div>
  );
}

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed bottom-3 right-3 z-[100] flex flex-col-reverse gap-1.5">
      {toasts.map((t) => (
        <ToastCard key={t.id} t={t} />
      ))}
    </div>
  );
}
