"use client";

import * as React from "react";

/**
 * Ticking "current time" for render-pure countdowns and freshness checks.
 * Returns 0 until the first tick lands (one frame after mount), so callers
 * must treat 0 as "not started yet".
 */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = React.useState(0);
  React.useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [intervalMs]);
  return now;
}
