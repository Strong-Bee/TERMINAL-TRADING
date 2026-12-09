"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "peer inline-flex h-4 w-7 shrink-0 cursor-pointer items-center border border-border-strong bg-background transition-colors",
        "data-[state=checked]:border-accent/60 data-[state=checked]:bg-accent/25",
        "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "pointer-events-none block size-3 bg-faint transition-transform",
          "data-[state=checked]:translate-x-3 data-[state=checked]:bg-accent",
        )}
      />
    </SwitchPrimitive.Root>
  );
}
