"use client";

import * as React from "react";
import { useSettings } from "@/store/settings";
import { formatTime } from "@/lib/utils";

/** Global terminal clock rendering in the user-selected timezone. */
export function TerminalClock({ showSeconds = true, compact = false }: { showSeconds?: boolean; compact?: boolean }) {
  const timezone = useSettings((s) => s.timezone);
  const [now, setNow] = React.useState(() => new Date());

  React.useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const tzAbbr = React.useMemo(() => {
    try {
      const parts = new Intl.DateTimeFormat("en-US", { timeZone: timezone, timeZoneName: "short" }).formatToParts(now);
      return parts.find((p) => p.type === "timeZoneName")?.value ?? timezone;
    } catch {
      return timezone;
    }
  }, [timezone, now]);

  return (
    <div className={compact ? "num text-[11px] leading-none" : "num text-xs leading-none"}>
      <span className="text-foreground">
        {formatTime(now, timezone)}
        {!showSeconds && <span className="invisible">:00</span>}
      </span>
      {!compact && <span className="ml-1.5 text-[10px] text-faint">{tzAbbr}</span>}
    </div>
  );
}
