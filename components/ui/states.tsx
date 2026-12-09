"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse bg-hover", className)} />;
}

/** Table-shaped loading placeholder. */
export function TableSkeleton({ rows = 8, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-1.5 p-2">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-2">
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className={cn("h-4 flex-1", c === 0 && "max-w-28")} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  hint,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  hint?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex h-full min-h-32 flex-col items-center justify-center gap-1.5 p-6 text-center", className)}>
      {icon && <div className="mb-1 text-faint [&_svg]:size-7">{icon}</div>}
      <div className="text-[13px] font-medium text-muted">{title}</div>
      {hint && <div className="max-w-sm text-xs leading-5 text-faint">{hint}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  className,
}: {
  error: Error | string | null | undefined;
  onRetry?: () => void;
  className?: string;
}) {
  const message = typeof error === "string" ? error : error?.message;
  return (
    <div className={cn("flex h-full min-h-24 flex-col items-center justify-center gap-2 p-4 text-center", className)}>
      <div className="text-xs font-medium text-negative">Data feed error</div>
      {message && <div className="max-w-md break-words text-[11px] leading-4 text-faint">{message}</div>}
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-1 border border-border px-2 py-0.5 text-[11px] text-muted transition-colors hover:bg-hover hover:text-foreground"
        >
          Retry
        </button>
      )}
    </div>
  );
}
