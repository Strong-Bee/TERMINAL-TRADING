<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

# terminal-trading — Agent Quick Reference

**Stack:** Next.js 16 (App Router, Cache Components, Turbopack) · React 19 · TypeScript (strict) · Tailwind CSS v4 · Zustand · TanStack Query · SQLite (`node:sqlite`)

**Core philosophy:** Local-first, demo-mode-safe, explicit provenance. Live data only from real providers; demo fixtures always stamped `DEMO`. No brokerage connectivity.

---

## Developer Commands

```bash
npm install               # install deps
npm run dev               # http://localhost:3000 (Turbopack)
npm run build             # production build
npm run start             # production server
npm run lint              # eslint (uses eslint-config-next)
npx tsc --noEmit          # type check (strict)
```

**Required order:** `lint` → `tsc --noEmit` → `build` (CI runs all three)

---

## Architecture at a Glance

```
app/
  (terminal)/…            # auth-gated shell + 19 module routes
  api/…                   # server-side provider proxy (keys never reach browser)
  login/                  # SQLite-backed email/password auth or labeled demo session
  reset-password/         # token-based password recovery
components/
  ui/                     # design-system primitives (Panel, Button, Select, …)
  terminal/               # shell: header, sidebar, ticker, status bar, workspace canvas, palette
  chart/TradingChart.tsx  # lightweight-charts v5 + indicator panes + drawing primitives
  market/                 # shared views (OrderBook, NewsFeed, Calendar, Ticket, Treemap, Portfolio)
  widgets/                # 19 lazy-loaded workspace widgets + registry-driven loader
lib/
  market-data/            # provider abstraction (base, binance, coingecko, yahoo, fmp, rss-news)
                          # registry (symbol routing), cache (TTL + dedupe + stale-grace),
                          # fetch (retry, backoff, 429/Retry-After), normalizers, indicators,
                          # sessions, universe, fixtures (labeled demo only)
  realtime/binance-ws.ts  # ref-counted combined-stream WS manager: backoff reconnect + watchdog
  db/                     # SQLite connection + schema bootstrap + auth (scrypt, sessions, audit)
  backend/sync.ts         # server sync (snapshot upsert/pull via /api/state, per-user isolation)
  api-auth.ts             # session-cookie helpers for route handlers
  commands/, hooks/, nav.ts, widgets/, utils.ts
store/                    # zustand: settings, auth, realtime overlay, workspaces (split-tree
                          # layout), watchlists, paper engine, alerts, notifications/toasts,
                          # screener/chart presets, ui — local-first persist
db/schema.sql             # SQLite DDL: users/sessions/password_resets, user_state snapshots,
                          #   normalized relational model (workspaces, watchlists, portfolios,
                          #   paper_orders/trades, alerts, screeners, chart configs, audit_log)
```

---

## Data Flow (Critical)

1. Client components → typed hooks (`lib/hooks/use-market-data.ts`) via **TanStack Query** (dedupe, caching, refetch intervals, error/loading states)
2. Hooks hit `/api/*` route handlers → **provider registry** routes each symbol (Binance for `*USDT` crypto pairs, Yahoo for equities/indices/FX/commodities/rates)
3. Providers normalize into shared types (`lib/market-data/types.ts`); every payload carries `provenance {provider, timestamp, fetchedAt, status}` rendered by `DataStatusIndicator` badges
4. Server-side **TTL cache + in-flight dedupe + stale-grace** protects free-tier rate limits; **retry/backoff** honors `Retry-After`
5. Crypto symbols additionally receive **WebSocket** ticks merged into a realtime overlay store; equities poll (labeled `POLLING` vs `LIVE`)

---

## Key Conventions & Gotchas

### Routing & Auth
- All terminal routes live under `app/(terminal)/` — protected by the shell layout (`app/(terminal)/layout.tsx`)
- Demo mode: `MARKET_DATA_DEMO=1` enables offline fixtures; **always stamped `DEMO`**
- SQLite auth is built-in (no external service); demo guest mode is local-only

### State Management (Zustand)
- Each domain has its own store file in `store/` (e.g., `paper.ts`, `workspaces.ts`, `alerts.ts`)
- All stores persist to `localStorage` via `persist` middleware
- Server sync (`lib/backend/sync.ts`) pulls newer snapshots at session start, pushes debounced snapshots to `/api/state` → SQLite `user_state` (scoped by session user_id)

### Provider Abstraction
- Add a provider: implement `MarketDataProvider` in `lib/market-data/providers/`, register in `lib/market-data/registry.ts` `PROVIDERS` (order = routing priority)
- Use `fetchWithRetry` and `tracked()` for health monitoring
- Expose in `/api/providers/health` if needed

### Command Palette (`Ctrl/⌘K`)
- Single registry: `lib/commands/registry.ts`
- Slash commands (`/chart BTCUSDT`, `/market`, `/screener`, …) + symbol search + workspace/app commands
- Widget components receive props they don't always use → `@typescript-eslint/no-unused-vars` allows `_` prefix

### Realtime (Binance WebSocket)
- `lib/realtime/binance-ws.ts`: ref-counted combined-stream manager, exponential backoff reconnect, watchdog
- Ticks merge into `store/realtime.ts` overlay; components subscribe via `useRealtimeOverlay()`

### Paper Trading (Simulated, Local)
- `store/paper.ts` — market orders fill against live reference price; limit/stop orders rest and match via background engine (`useTerminalEngine`)
- Buys reserve cash at order time; fees (configurable bps) apply per fill
- Positions track signed qty (long/short), avg cost, realized/unrealized P&L
- Equity snapshots (≤1/min) drive curve, drawdown, risk metrics
- Reset anytime from Trading or Settings

### Chart Engine
- `components/chart/TradingChart.tsx` wraps `lightweight-charts` v5
- Supports: candles/HA/line/area/bar, 9 timeframes, SMA/EMA/VWAP/BB/RSI/MACD/ATR/Stoch
- Drawing: trendline, horizontal, Fib retracement; saved configs, fullscreen

---

## Environment Variables (see `.env.example`)

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_PATH` | No | SQLite file path (default `./data/terminal.db`) |
| `COOKIE_SECURE` | No | `0` = allow session cookie over plain HTTP in production |
| `FMP_API_KEY` | No | Economic calendar & FMP screener |
| `MARKET_DATA_DEMO` | No | `1` = offline fixtures (stamped `DEMO`) |

**Server-only secrets** (`FMP_API_KEY`, future vendor keys) read exclusively inside route handlers/providers — never in client code.

---

## Adding a Module / Route

1. Create page under `app/(terminal)/<module>/page.tsx`
2. Add sidebar entry in `components/terminal/TerminalSidebar.tsx` (nav config in `lib/nav.ts`)
3. Add command palette entry in `lib/commands/registry.ts`
4. If data needed: add provider capability, register in `lib/market-data/registry.ts`, create API route under `app/api/`
5. Add widget (optional) in `components/widgets/` + register in `lib/widgets/registry.ts`

---

## Testing & Quality

- No test runner configured; rely on `lint` + `tsc --noEmit` + manual verification
- TypeScript strict mode + `isolatedModules` + `noEmit` — all type errors block build
- ESLint extends `eslint-config-next` (core-web-vitals + typescript)
- Unused vars warning allows `_` prefix for intentional placeholders

---

## Production Notes

- Market-data responses: `Cache-Control: no-store`
- Next 16 Cache Components: dynamic GET handlers opt in via `await connection()`
- Yahoo Finance is unofficial — availability varies; app degrades to explicit error states (never fabricated numbers)
- SQLite per-user isolation: every `/api/state` and auth query is scoped by the session's `user_id` (see `db/schema.sql`, `lib/db/auth.ts`)

---

## References

- `README.md` — full feature map, keyboard shortcuts, architecture diagram
- `lib/market-data/types.ts` — shared normalized types (Quote, ChartPoint, OrderBook, etc.)
- `lib/commands/registry.ts` — command palette registry
- `lib/widgets/registry.ts` — widget registry
- `store/*.ts` — Zustand stores (single source of truth for client state)
- `db/schema.sql` — SQLite schema (auth, snapshots, normalized model)