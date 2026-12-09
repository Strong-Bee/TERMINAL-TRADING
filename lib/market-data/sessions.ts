import type { MarketSession } from "./types";

/**
 * Venue session computation from published regular trading hours.
 * Holidays are NOT modeled (would require a holiday calendar dataset) —
 * states reflect regular weekly schedules only, and quotes additionally
 * carry the exchange-reported marketState from the data provider.
 */

interface VenueHours {
  name: string;
  tz: string;
  /** [openHour, openMin, closeHour, closeMin] in venue local time */
  regular: [number, number, number, number];
  /** days of week, 0=Sun */
  days: number[];
  pre?: [number, number, number, number];
  post?: [number, number, number, number];
}

const VENUES: VenueHours[] = [
  {
    name: "NYSE / NASDAQ",
    tz: "America/New_York",
    regular: [9, 30, 16, 0],
    pre: [4, 0, 9, 30],
    post: [16, 0, 20, 0],
    days: [1, 2, 3, 4, 5],
  },
  {
    name: "LSE",
    tz: "Europe/London",
    regular: [8, 0, 16, 30],
    days: [1, 2, 3, 4, 5],
  },
  {
    name: "XETRA",
    tz: "Europe/Berlin",
    regular: [9, 0, 17, 30],
    days: [1, 2, 3, 4, 5],
  },
  {
    name: "TSE",
    tz: "Asia/Tokyo",
    regular: [9, 0, 15, 0],
    days: [1, 2, 3, 4, 5],
  },
  {
    name: "HKEX",
    tz: "Asia/Hong_Kong",
    regular: [9, 30, 16, 0],
    days: [1, 2, 3, 4, 5],
  },
  {
    name: "IDX",
    tz: "Asia/Jakarta",
    regular: [9, 0, 15, 50],
    days: [1, 2, 3, 4, 5],
  },
];

function partsIn(now: Date, tz: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const weekday = weekdayMap[get("weekday")] ?? 0;
  const hour = parseInt(get("hour"), 10) % 24;
  const minute = parseInt(get("minute"), 10);
  return { weekday, minutes: hour * 60 + minute, localTime: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` };
}

const toMin = (h: number, m: number) => h * 60 + m;

function sessionForVenue(v: VenueHours, now: Date): MarketSession {
  const { weekday, minutes, localTime } = partsIn(now, v.tz);
  const tradingDay = v.days.includes(weekday);
  const [oh, om, ch, cm] = v.regular;
  const openMin = toMin(oh, om);
  const closeMin = toMin(ch, cm);

  let state: MarketSession["state"] = "closed";
  let nextEvent: string | undefined;

  if (tradingDay && minutes >= openMin && minutes < closeMin) {
    state = "open";
    const remaining = closeMin - minutes;
    nextEvent = `Closes in ${fmtDur(remaining)}`;
  } else if (tradingDay && v.pre && minutes >= toMin(v.pre[0], v.pre[1]) && minutes < openMin) {
    state = "pre";
    nextEvent = `Opens in ${fmtDur(openMin - minutes)}`;
  } else if (tradingDay && v.post && minutes >= closeMin && minutes < toMin(v.post[2], v.post[3])) {
    state = "post";
    nextEvent = `After-hours ends in ${fmtDur(toMin(v.post[2], v.post[3]) - minutes)}`;
  } else {
    // find next open
    let daysAhead = 0;
    for (let d = 0; d < 8; d++) {
      const wd = (weekday + d) % 7;
      if (v.days.includes(wd) && (d > 0 || minutes < openMin)) {
        daysAhead = d;
        break;
      }
    }
    const untilOpen = daysAhead * 1440 + openMin - minutes;
    nextEvent = `Opens in ${fmtDur(untilOpen)} · ${localTime} local`;
  }

  const progress =
    state === "open" ? (minutes - openMin) / (closeMin - openMin) : undefined;

  return { name: v.name, timezone: v.tz, state, progress, nextEvent };
}

function fmtDur(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${m}m`;
}

export function getSessions(now = new Date()): MarketSession[] {
  return VENUES.map((v) => sessionForVenue(v, now));
}

/** Forex market: continuous from Sun 17:00 ET to Fri 17:00 ET. */
export function forexFloorOpen(now = new Date()): boolean {
  const { weekday, minutes } = partsIn(now, "America/New_York");
  const t = weekday * 1440 + minutes;
  const sundayOpen = 0 * 1440 + 17 * 60; // Sun 17:00
  const fridayClose = 5 * 1440 + 17 * 60; // Fri 17:00
  return t >= sundayOpen && t < fridayClose;
}

export interface FxSession {
  name: string;
  open: boolean;
  range: string;
}

/** Named FX trading sessions (local venue times, ET-converted windows). */
export function getFxSessions(now = new Date()): FxSession[] {
  const sessions: Array<{ name: string; tz: string; open: [number, number]; close: [number, number]; range: string }> = [
    { name: "Sydney", tz: "Australia/Sydney", open: [7, 0], close: [16, 0], range: "07:00–16:00 SYD" },
    { name: "Tokyo", tz: "Asia/Tokyo", open: [9, 0], close: [18, 0], range: "09:00–18:00 JST" },
    { name: "London", tz: "Europe/London", open: [8, 0], close: [17, 0], range: "08:00–17:00 GMT" },
    { name: "New York", tz: "America/New_York", open: [8, 0], close: [17, 0], range: "08:00–17:00 ET" },
  ];
  return sessions.map((s) => {
    const { weekday, minutes } = partsIn(now, s.tz);
    const tradingDay = weekday >= 1 && weekday <= 5;
    const open = tradingDay && minutes >= toMin(s.open[0], s.open[1]) && minutes < toMin(s.close[0], s.close[1]);
    return { name: s.name, open, range: s.range };
  });
}

/** Aggregate market status for the header: "Markets Open" / "Pre-Market" / etc. */
export function usMarketStatus(now = new Date()): MarketSession {
  return sessionForVenue(VENUES[0], now);
}
