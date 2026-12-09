"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** Standard full-height page frame for terminal modules. */
export function PageShell({
  title,
  subtitle,
  icon,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)}>
      {(title || actions) && (
        <div className="flex shrink-0 items-center gap-2 border-b border-border bg-panel px-3 py-1.5">
          {icon && <span className="text-accent [&_svg]:size-4">{icon}</span>}
          <div className="min-w-0">
            {title && <h1 className="truncate text-sm font-bold tracking-tight text-foreground">{title}</h1>}
            {subtitle && <p className="truncate text-[10px] text-faint">{subtitle}</p>}
          </div>
          {actions && <div className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</div>}
        </div>
      )}
      <div className={cn("min-h-0 flex-1 overflow-auto", bodyClassName)}>{children}</div>
    </div>
  );
}
