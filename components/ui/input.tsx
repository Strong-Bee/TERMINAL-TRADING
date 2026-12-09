"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid, type = "text", ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "h-7 w-full border bg-background px-2 text-[13px] text-foreground placeholder:text-faint",
        "focus:outline-none focus:border-ring",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        invalid ? "border-negative" : "border-border",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export const Label = ({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label className={cn("text-[11px] font-medium uppercase tracking-wide text-muted", className)} {...props} />
);

/** Compact numeric input with unit suffix, used in order tickets/filters. */
export const NumberInput = React.forwardRef<HTMLInputElement, InputProps & { suffix?: string }>(
  ({ className, suffix, ...props }, ref) => (
    <div className="relative w-full">
      <Input ref={ref} type="number" className={cn("num pr-10", className)} {...props} />
      {suffix && (
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] uppercase text-faint">
          {suffix}
        </span>
      )}
    </div>
  ),
);
NumberInput.displayName = "NumberInput";
