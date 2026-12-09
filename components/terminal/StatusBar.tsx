"use client";

import * as React from "react";
import { useRealtime } from "@/store/realtime";
import { usePaper, summarizePortfolio } from "@/store/paper";
import { useSettings } from "@/store/settings";
import { useProviderHealth } from "@/lib/hooks/use-market-data";
import { useAuth } from "@/store/auth";
import { TerminalClock } from "./TerminalClock";
import { cn, formatCurrency } from "@/lib/utils";
import { Tip } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";

/**
 * Bottom status strip: connection state, provider health, paper account,
 * demo-mode disclosure and the terminal clock.
 */
export function StatusBar() {
  const wsState = useRealtime((s) => s.wsState);
  const wsLastMessageAt = useRealtime((s) => s.wsLastMessageAt);
  const quotes = useRealtime((s) => s.quotes);
  const paper = usePaper();
  const showSeconds = useSettings((s) => s.showSeconds);
  const auth = useAuth();
  const { data: health } = useProviderHealth();

  const prices = React.useMemo(() => {
    const out: Record<string, number> = {};
    for (const [sym, q] of Object.entries(quotes)) {
      if (q.price != null) out[sym] = q.price;
    }
    return out;
  }, [quotes]);

  const summary = React.useMemo(() => summarizePortfolio(paper, prices), [paper, prices]);
  const tracked = Object.keys(quotes).length;
  const demo = health?.data?.demoMode || auth.mode === "demo";

  return (
    <footer className="flex h-6 shrink-0 items-center gap-3 border-t border-border bg-panel px-2 text-[10px] text-muted">
      {/* WS connection */}
      <Tip label={wsLastMessageAt ? `Last tick ${new Date(wsLastMessageAt).toLocaleTimeString()}` : "Waiting for ticks"}>
        <span className="flex items-center gap-1">
          <span
            className={cn(
              "size-1.5 rounded-full",
              wsState === "open" ? "bg-positive pulse-dot" : wsState === "connecting" ? "bg-accent" : "bg-negative",
            )}
          />
          <span className="uppercase tracking-wide">
            WS:{wsState === "open" ? "LIVE" : wsState === "connecting" ? "CONN" : wsState === "error" ? "ERR" : "OFF"}
          </span>
        </span>
      </Tip>

      <span className="num hidden sm:inline">{tracked} streams</span>

      {/* provider health */}
      {health?.data && (
        <Tip label="Upstream provider health — see Settings → Data Providers">
          <span className="num hidden items-center gap-1 md:flex">
            providers:
            {health.data.providers.slice(0, 4).map((p) => (
              <span
                key={String(p.provider)}
                className={cn(
                  "uppercase",
                  (p.failures as number) > (p.requests as number) * 0.5 ? "text-negative" : "text-positive",
                )}
              >
                {String(p.provider)}
                <span className="text-faint">({String(p.requests)})</span>{" "}
              </span>
            ))}
          </span>
        </Tip>
      )}

      {demo && <Badge variant="demo">DEMO MODE</Badge>}

      <div className="ml-auto flex items-center gap-3">
        {/* paper account */}
        <Tip label="Paper-trading (simulated) account">
          <span className="num flex items-center gap-2">
            <span className="uppercase text-faint">PAPER</span>
            <span className={cn(summary.totalPnl >= 0 ? "text-positive" : "text-negative")}>
              {formatCurrency(summary.equity)}
            </span>
            <span className={cn(summary.totalPnl >= 0 ? "text-positive" : "text-negative")}>
              ({summary.totalPnl >= 0 ? "+" : ""}
              {formatCurrency(summary.totalPnl)})
            </span>
          </span>
        </Tip>
        <TerminalClock showSeconds={showSeconds} compact />
      </div>
    </footer>
  );
}
