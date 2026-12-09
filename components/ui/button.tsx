"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap font-medium transition-colors select-none disabled:pointer-events-none disabled:opacity-40 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-surface text-foreground border border-border hover:bg-hover",
        primary: "bg-accent text-black hover:bg-accent-hover font-semibold border border-transparent",
        buy: "bg-positive/15 text-positive border border-positive/40 hover:bg-positive/25",
        sell: "bg-negative/15 text-negative border border-negative/40 hover:bg-negative/25",
        ghost: "text-muted hover:text-foreground hover:bg-hover border border-transparent",
        outline: "border border-border-strong text-foreground hover:bg-hover bg-transparent",
        danger: "bg-negative/20 text-negative border border-negative/50 hover:bg-negative/30",
      },
      size: {
        xs: "h-6 px-2 text-[11px] [&_svg]:size-3",
        sm: "h-7 px-2.5 text-xs [&_svg]:size-3.5",
        md: "h-8 px-3 text-[13px] [&_svg]:size-4",
        lg: "h-10 px-4 text-sm [&_svg]:size-4",
        icon: "h-7 w-7 [&_svg]:size-4",
        iconSm: "h-6 w-6 [&_svg]:size-3.5",
      },
    },
    defaultVariants: { variant: "default", size: "sm" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  ),
);
Button.displayName = "Button";

export { buttonVariants };
