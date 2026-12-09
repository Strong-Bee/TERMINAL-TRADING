"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Badge } from "./badge";
import type { DataSourceStatus } from "@/lib/market-data/types";

/**
 * Panel — the fundamental terminal surface: titled, bordered, dense.
 * Optional provenance badge renders LIVE / POLLING / CACHED / DEMO honestly.
 */

export interface PanelProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  /** fills the parent height with internal scroll body */
  fill?: boolean;
  noPad?: boolean;
  statusBadge?: React.ReactNode;
}

export function Panel({ title, icon, actions, className, children, fill, noPad, statusBadge, ...props }: PanelProps) {
  return (
    <div
      className={cn("flex flex-col border border-border bg-panel min-w-0", fill && "h-full min-h-0", className)}
      {...props}
    >
      {(title || actions) && (
        <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-2">
          <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
            {icon && <span className="text-faint [&_svg]:size-3.5">{icon}</span>}
            <span className="truncate">{title}</span>
            {statusBadge}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
        </div>
      )}
      <div className={cn("min-h-0 flex-1", fill && "overflow-auto", !noPad && "p-2")}>{children}</div>
    </div>
  );
}

/** Data status pill driven by payload provenance. */
export function DataStatusBadge({ status, isDemo }: { status?: DataSourceStatus; isDemo?: boolean }) {
  const effective = isDemo ? "demo" : status;
  if (!effective) return null;
  switch (effective) {
    case "live":
      return (
        <Badge variant="live" className="gap-1">
          <span className="size-1.5 rounded-full bg-positive pulse-dot" />
          Live
        </Badge>
      );
    case "demo":
      return <Badge variant="demo">Demo data</Badge>;
    case "delayed":
      return <Badge variant="delayed">Delayed</Badge>;
    case "cached":
      return <Badge variant="default">Cached</Badge>;
    case "unavailable":
      return <Badge variant="error">Unavailable</Badge>;
    default:
      return null;
  }
}
