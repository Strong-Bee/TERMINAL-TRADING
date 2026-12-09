"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { applyTheme, useSettings } from "@/store/settings";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        retry: (count, err) => {
          // Do not hammer upstream on client errors.
          const status = (err as { status?: number })?.status;
          if (status && status >= 400 && status < 500) return false;
          return count < 2;
        },
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;
export function getQueryClient() {
  if (typeof window === "undefined") return makeQueryClient();
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}

/** Theme synchronizer — applies the persisted theme class to <html>. */
function ThemeSync() {
  const theme = useSettings((s) => s.theme);
  React.useEffect(() => {
    applyTheme(theme);
  }, [theme]);
  // Set initial theme before paint to avoid flash.
  React.useLayoutEffect(() => {
    applyTheme(theme);
  }, [theme]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={300} skipDelayDuration={2000}>
        <ThemeSync />
        {children}
      </TooltipProvider>
    </QueryClientProvider>
  );
}
