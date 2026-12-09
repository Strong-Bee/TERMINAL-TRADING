# TERMINAL·TRADING — Bloomberg-style Financial Workstation

A production-grade, modular financial terminal built with **Next.js 16 (App Router, Cache Components, Turbopack)**, **React 19**, **TypeScript (strict)**, and **Tailwind CSS v4**. Inspired by Bloomberg Terminal, Refinitiv Eikon, TradingView and Interactive Brokers TWS.

> **Data integrity policy.** Live data comes only from real providers (Binance REST/WebSocket, CoinGecko, Yahoo Finance, public RSS news feeds, optional FMP). When a provider is unavailable or unconfigured, the UI shows an explicit *unavailable / not configured* state. Offline-development fixtures exist behind `MARKET_DATA_DEMO=1` and are **always** stamped and rendered as `DEMO` — simulated data is never presented as live. Paper trading is clearly labeled as simulation; this codebase contains **no brokerage connectivity** and cannot place real orders.

---

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000 → continue in Demo Mode at /login
```

Optional configuration (see `.env.example`): `DATABASE_PATH` for the SQLite file, `FMP_API_KEY` for the economic calendar & FMP screener, `MARKET_DATA_DEMO=1` for offline fixtures.

**Accounts & persistence are built on SQLite** (Node's built-in `node:sqlite`, zero native dependencies). Register at `/login` — users, sessions, preferences and synced state live in `data/terminal.db` (created automatically). "Continue in Demo Mode" keeps everything in the browser only.

```bash
npm run build        # production build
npm run lint         # eslint
npx tsc --noEmit     # type check
```

## Feature map

| Module | Route | Data source (real) |
|---|---|---|
| Workspace overview (multi-panel, widgets) | `/` | — |
| Global markets (indices, stocks, FX, commodities, rates) | `/markets` | Yahoo Finance |
| Watchlists (CRUD, multi-list, live quotes) | `/watchlists` | Yahoo + Binance |
| Advanced charts (candles/HA/line/area/bar, 9 timeframes, SMA/EMA/VWAP/BB/RSI/MACD/ATR/Stoch, trendline/horizontal/Fib drawing, saved configs, fullscreen) | `/charts`, `/charts/[symbol]` | Yahoo + Binance |
| Screener (filter builder, presets, sectors, technicals, CSV export, virtualized table) | `/screener` | Yahoo universe / CoinGecko top-250 |
| Market heatmap (treemap, 5 universes, 1D/7D/30D, sector grouping) | `/heatmap` | Yahoo / CoinGecko |
| Order book & depth (L2 ladder, cumulative depth chart, spread, tape) | `/orderbook` | Binance (only where depth genuinely exists) |
| Paper trading (market/limit/stop, matching engine, fees, positions, fills, equity) | `/trading` | fills against live quotes |
| Portfolio (allocation, equity curve, drawdown, S&P benchmark, sector exposure, risk) | `/portfolio` | derived from the simulated book |
| Derivatives (funding, OI, long/short, Black–Scholes greeks, IV solver, HV, futures board) | `/derivatives` | Binance USDⓈ-M futures + live ^TNX |
| Crypto terminal (250 coins, detail, chart, funding, **live liquidation stream**) | `/crypto` | CoinGecko + Binance |
| Forex (majors, derived currency strength, session board) | `/forex` | Yahoo |
| Commodities | `/commodities` | Yahoo futures |
| Economic calendar | `/calendar` | FMP when keyed; otherwise honest "not configured" state |
| News terminal (search, categories, watchlist filter, source links) | `/news` | CNBC/MarketWatch/CoinDesk/Cointelegraph/Investing.com RSS |
| Research (profile, valuation, margins, statements, earnings history) | `/research`, `/research/[symbol]` | Yahoo quoteSummary |
| Analytics (attribution, monthly P&L, risk metrics) | `/analytics` | derived |
| Alerts (price/%/volume/RSI, once or cooldown, background engine, notifications) | `/alerts` | evaluated on live quotes |
| Settings (theme, timezone, fees, provider health, account) | `/settings` | `/api/providers/health` |

**Command palette** (`Ctrl/⌘K`, or `/`): symbol search (static universe + live provider search), slash commands (`/chart BTCUSDT`, `/market`, `/screener`, `/portfolio`, `/news`, `/calendar`, `/watchlist`, `/settings`, `/trade`, `/orderbook`, `/research`, …), workspace and app commands — all resolved through a single command registry (`lib/commands/registry.ts`).

**Keyboard shortcuts**: `Ctrl+K` palette · `Ctrl+B` sidebar · `Ctrl+Shift+L` theme · `Alt+1..9` workspaces · `F` chart fullscreen · `Esc` cancel drawing · `g`+key module navigation (see Settings → Shortcuts).

## Architecture

```
app/
  (terminal)/…            # auth-gated shell (header, ticker, sidebar, status bar) + 19 module routes
  api/…                   # server-side provider proxy: market/{quote,chart,search}, crypto/*,
                          #   derivatives/funding, news, calendar, heatmap, screener, research/*,
                          #   providers/health  (keys never reach the browser)
  login/                  # SQLite-backed email/password auth or labeled demo session
  reset-password/         # token-based password recovery
components/
  ui/                     # design-system primitives (Panel, Button, Select, Dialog, Table, …)
  terminal/               # shell: header, sidebar, ticker, status bar, workspace canvas, palette
  chart/TradingChart.tsx  # lightweight-charts v5 engine + indicator panes + drawing primitives
  market/                 # shared views (OrderBook, NewsFeed, Calendar, Ticket, Treemap, Portfolio)
  widgets/                # 19 lazy-loaded workspace widgets + registry-driven loader
lib/
  market-data/            # provider abstraction: base-provider (capabilities + health monitor),
                          #   binance / coingecko / yahoo / fmp / rss-news providers, registry
                          #   (symbol routing), cache (TTL + dedupe + stale-grace), fetch (retry,
                          #   backoff, 429/Retry-After), normalizers via shared types, indicators,
                          #   sessions, universe, fixtures (labeled demo only)
  db/                     # SQLite connection + schema bootstrap + auth (scrypt, sessions, audit)
  backend/sync.ts         # server sync (snapshot upsert/pull via /api/state, per-user isolation)
  api-auth.ts             # session-cookie helpers for route handlers
  realtime/binance-ws.ts  # ref-counted combined-stream WS manager: backoff reconnect + watchdog
  commands/, hooks/, nav.ts, widgets/, utils.ts
store/                    # zustand: settings, auth, realtime overlay, workspaces (split-tree
                          #   layout), watchlists, paper engine, alerts, notifications/toasts,
                          #   screener/chart presets, ui — local-first persist
db/schema.sql             # SQLite DDL: users/sessions/password_resets, user_state snapshots,
                          #   normalized relational model (workspaces, watchlists, portfolios,
                          #   paper_orders/trades, alerts, screeners, chart configs, audit_log)
```

### Data flow

1. Client components call typed hooks (`lib/hooks/use-market-data.ts`) via **TanStack Query** (dedupe, caching, refetch intervals, error/loading states).
2. Hooks hit `/api/*` route handlers → **provider registry** routes each symbol (Binance for `*USDT` crypto pairs, Yahoo for equities/indices/FX/commodities/rates).
3. Providers normalize into shared types (`lib/market-data/types.ts`); every payload carries `provenance {provider, timestamp, fetchedAt, status}` rendered by `DataStatusIndicator` badges.
4. Server-side **TTL cache + in-flight dedupe + stale-grace** protects free-tier rate limits; **retry/backoff** honors `Retry-After`.
5. Crypto symbols additionally receive **WebSocket** ticks merged into a realtime overlay store; equities poll (labeled `POLLING` vs `LIVE`).

### Paper-trading engine (simulated, local)

`store/paper.ts` — market orders fill against the live reference price; limit/stop orders rest and are matched by the background engine (`useTerminalEngine`) whenever a real quote crosses the trigger. Buys reserve cash at order time; fees (configurable bps) apply per fill; positions track signed quantity (long/short), average cost, realized/unrealized P&L; equity snapshots (≤1/min) drive the curve, drawdown and risk metrics. Reset anytime from Trading or Settings.

### Persistence

Local-first: every store persists to localStorage. When Supabase is configured, `lib/supabase/sync.ts` pulls newer cloud snapshots at session start and pushes debounced snapshots to `user_state` (RLS-scoped per user). The normalized schema in `supabase/migrations` (profiles, workspaces, workspace_widgets, watchlists, watchlist_items, portfolios, portfolio_positions, transactions, paper_orders, paper_trades, alerts, saved_screeners, chart_configurations, notifications, audit_log) is provisioned with foreign keys, indexes, constraints, `updated_at` triggers and strict per-user RLS policies.

## Adding a data provider

1. Implement `MarketDataProvider` in `lib/market-data/providers/` (capabilities + normalized returns; use `fetchWithRetry` and `tracked()` for health).
2. Register it in `lib/market-data/registry.ts` `PROVIDERS` (order = routing priority).
3. Optionally expose it in `/api/providers/health`. No UI changes required.

## Production notes

- Server-only secrets (`FMP_API_KEY`, future vendor keys) are read exclusively inside route handlers/providers.
- Market-data responses are `Cache-Control: no-store`.
- Next 16 Cache Components: dynamic GET handlers opt in via `await connection()`.
- Known limitation: Yahoo Finance is an unofficial source — availability varies by region/rate; the app degrades to explicit error states (never fabricated numbers).
#   T E R M I N A L - T R A D I N G  
 #   T E R M I N A L - T R A D I N G  
 #   T E R M I N A L - T R A D I N G  
 #   T E R M I N A L - T R A D I N G  
 