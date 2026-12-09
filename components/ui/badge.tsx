"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 border px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide leading-4 whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-border text-muted bg-surface",
        live: "border-positive/40 text-positive bg-positive/10",
        demo: "border-accent/50 text-accent bg-accent/10",
        delayed: "border-info/40 text-info bg-info/10",
        error: "border-negative/40 text-negative bg-negative/10",
        positive: "border-positive/30 text-positive bg-positive/10",
        negative: "border-negative/30 text-negative bg-negative/10",
        accent: "border-accent/40 text-accent bg-accent/10",
        outline: "border-border-strong text-foreground bg-transparent",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), "num", className)} {...props} />;
}

export { badgeVariants };
