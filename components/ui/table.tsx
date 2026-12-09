"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Dense terminal data-table primitives. Combine with @tanstack/react-virtual
 * for large datasets (see VirtualTable).
 */

export function Table({ className, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return <table className={cn("w-full border-collapse text-xs", className)} {...props} />;
}

export function THead({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn("sticky top-0 z-10 bg-surface text-[10px] uppercase tracking-wider text-faint", className)}
      {...props}
    />
  );
}

export interface ThProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  align?: "left" | "right" | "center";
  sortable?: boolean;
  active?: boolean;
  dir?: "asc" | "desc";
}

export function Th({ className, align = "left", sortable, active, dir, children, ...props }: ThProps) {
  return (
    <th
      className={cn(
        "select-none whitespace-nowrap border-b border-border px-2 py-1.5 font-medium",
        align === "right" && "text-right",
        align === "center" && "text-center",
        align === "left" && "text-left",
        sortable && "cursor-pointer hover:text-foreground",
        active && "text-accent",
        className,
      )}
      {...props}
    >
      <span className="inline-flex items-center gap-0.5">
        {children}
        {sortable && active && <span className="text-[9px]">{dir === "asc" ? "▲" : "▼"}</span>}
      </span>
    </th>
  );
}

export function Td({
  className,
  align = "left",
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement> & { align?: "left" | "right" | "center" }) {
  return (
    <td
      className={cn(
        "num whitespace-nowrap border-b border-border/50 px-2 py-1",
        align === "right" && "text-right",
        align === "center" && "text-center",
        className,
      )}
      {...props}
    />
  );
}

export function Tr({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn("row-hover transition-colors", className)} {...props} />;
}
