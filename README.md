# TERMINAL-TRADING

### Bloomberg-inspired financial workstation built for the web

A modular financial terminal for monitoring global markets, researching assets, charting price action, screening opportunities, and testing strategies through simulated paper trading.

Built with **Next.js 16**, **React 19**, **TypeScript**, and **Tailwind CSS v4**. The interface takes inspiration from professional platforms such as Bloomberg Terminal, Refinitiv Eikon, TradingView, and Interactive Brokers TWS.

<p align="center">
  <strong>Market data integrity · Modular workspace · Real-time crypto · Simulated paper trading</strong>
</p>

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Technology stack](#technology-stack)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Available scripts](#available-scripts)
- [Architecture](#architecture)
- [Market data and integrity](#market-data-and-integrity)
- [Paper trading](#paper-trading)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Adding a market data provider](#adding-a-market-data-provider)
- [Production notes](#production-notes)
- [Disclaimer](#disclaimer)

## Overview

TERMINAL-TRADING brings multiple financial-market tools into one configurable workspace. Its modular architecture separates the user interface, market-data providers, application state, and server-side API routes.

The application is designed to make market information transparent: provider status and data provenance are surfaced in the UI, unavailable data is not replaced with fabricated values, and simulated trading is clearly distinguished from real brokerage activity.

## Features

| Module | Route | Description |
|---|---|---|
| Workspace | `/` | Multi-panel dashboard with configurable widgets |
| Global markets | `/markets` | Indices, equities, FX, commodities, and rates |
| Watchlists | `/watchlists` | Multiple watchlists, CRUD operations, and live quotes |
| Charts | `/charts` | Candlestick, Heikin-Ashi, line, area, and bar charts |
| Screener | `/screener` | Filters, presets, sectors, technical indicators, and CSV export |
| Heatmap | `/heatmap` | Market treemap across multiple universes and time ranges |
| Order book | `/orderbook` | Level 2 depth, spread, cumulative depth, and trade tape |
| Paper trading | `/trading` | Simulated market, limit, and stop orders |
| Portfolio | `/portfolio` | Allocation, equity curve, drawdown, and risk metrics |
| Derivatives | `/derivatives` | Funding, open interest, long/short data, and options analytics |
| Crypto | `/crypto` | Coin data, charts, funding, and liquidation stream |
| Forex | `/forex` | Major currency pairs, currency strength, and sessions |
| Commodities | `/commodities` | Commodity futures market data |
| Economic calendar | `/calendar` | Economic events (FMP API key required for FMP data) |
| News | `/news` | Searchable financial news from public RSS feeds |
| Research | `/research` | Asset profiles, valuation, financial statements, and earnings |
| Analytics | `/analytics` | Performance attribution, P&L, and risk metrics |
| Alerts | `/alerts` | Price, percentage, volume, and RSI alerts |
| Settings | `/settings` | Theme, timezone, fees, account, and provider health |

### Charts and technical analysis

The charting module supports:

- Candlestick, Heikin-Ashi, line, area, and bar chart types.
- Nine chart timeframes.
- SMA, EMA, VWAP, Bollinger Bands, RSI, MACD, ATR, and Stochastic indicators.
- Trendline, horizontal-line, and Fibonacci retracement drawings.
- Saved chart configurations and fullscreen mode.

### Command palette

Open the command palette with `Ctrl+K` (or `⌘K` on macOS) to search symbols, navigate modules, switch workspaces, and run commands.

Examples include `/chart BTCUSDT`, `/market`, `/screener`, `/portfolio`, `/news`, and `/watchlist`.

## Technology stack

| Layer | Technologies |
|---|---|
| Framework | Next.js 16, App Router, Turbopack |
| UI | React 19, Tailwind CSS v4, Radix UI, Lucide |
| Language | TypeScript (strict mode) |
| Client state | Zustand |
| Server state | TanStack Query |
| Charts | TradingView Lightweight Charts |
| Data visualization | D3 hierarchy |
| Validation | Zod |
| Forms | React Hook Form |
| Data providers | Binance, CoinGecko, Yahoo Finance, optional Financial Modeling Prep |
| News | Public RSS feeds |
| Persistence | Local-first browser storage, SQLite-backed account/session storage, optional Supabase sync |

## Getting started

### Requirements

- Node.js compatible with the project's Next.js version.
- npm.
- Git.

### 1. Clone the repository

```bash
git clone https://github.com/Strong-Bee/TERMINAL-TRADING.git
cd TERMINAL-TRADING
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a local environment file based on the example:

```bash
cp .env.example .env.local
```

On Windows PowerShell, you can use:

```powershell
Copy-Item .env.example .env.local
```

Add the provider credentials and optional settings you need. See [Environment configuration](#environment-configuration).

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Use the login page to register or choose the clearly labeled demo-mode option when available.

### 5. Create a production build

```bash
npm run build
npm run start
```

## Environment configuration

The following variables are optional unless you enable the corresponding integration:

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_PATH` | No | Custom path for the SQLite database |
| `FMP_API_KEY` | No | Enables supported Financial Modeling Prep data, including the economic calendar and screener |
| `MARKET_DATA_DEMO` | No | Set to `1` to enable offline demo fixtures |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Supabase project URL for optional cloud sync |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No | Supabase anon key for optional cloud sync |

Keep private provider credentials on the server. Never commit `.env.local`, API keys, access tokens, or database files to the repository.

If a particular integration is not configured, the application should show its unavailable or not-configured state rather than inventing data.

## Available scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Run the TypeScript type check |

Before submitting changes, run:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Architecture

The codebase is organized by application responsibility:

```text
app/
  (terminal)/             # Auth-gated terminal shell and feature routes
  api/                    # Server-side API routes and provider proxies
  login/                  # Registration, login, and demo entry
  reset-password/         # Password recovery

components/
  ui/                     # Shared design-system components
  terminal/               # Header, sidebar, ticker, status bar, workspace, palette
  chart/                  # Trading chart engine and drawing tools
  market/                 # Shared market views and panels
  widgets/                # Lazy-loaded workspace widgets

lib/
  market-data/            # Providers, registry, cache, normalization, indicators
  db/                     # SQLite connection, schema, and authentication
  supabase/               # Optional Supabase client and synchronization
  realtime/               # Binance WebSocket manager
  commands/               # Command palette registry
  hooks/                  # Shared application hooks
  widgets/                # Widget registry and utilities

store/                    # Zustand stores and persisted client state
db/                       # SQLite schema
supabase/migrations/      # Supabase schema and row-level security migrations
```

### Market data flow

1. UI components use typed hooks and TanStack Query for loading, caching, and refetching.
2. Hooks call server-side `/api/*` route handlers.
3. The provider registry routes symbols to the appropriate data source (for example, Binance for supported crypto pairs and Yahoo Finance for equities, indices, FX, commodities, and rates).
4. Providers normalize responses into shared application types and attach provenance metadata.
5. Server-side caching, in-flight request deduplication, retry, and backoff help manage provider limits.
6. Binance WebSocket updates feed the realtime crypto overlay; other supported instruments use polling where applicable.

### State and persistence

The application uses Zustand stores for client-side domains such as settings, workspaces, watchlists, paper trading, alerts, and notifications. Local persistence supports a local-first experience. Optional Supabase synchronization is scoped by user and protected by row-level security policies.

## Market data and integrity

TERMINAL-TRADING follows a strict data-integrity policy:

- Live market data must come from an actual configured provider.
- Provider health and data provenance are exposed to the application.
- Missing, delayed, unavailable, or unconfigured data must be represented honestly.
- Offline fixtures are enabled only through `MARKET_DATA_DEMO=1` and must be visibly labeled `DEMO`.
- Demo fixtures must never be presented as live market prices.
- Yahoo Finance is an unofficial data source; availability and rate limits may vary.

## Paper trading

Paper trading is a simulation, not a connection to a brokerage.

The local paper-trading engine supports market, limit, and stop orders, simulated fills against reference prices, configurable fees, positions, realized and unrealized P&L, and portfolio equity metrics.

Orders and fills are simulated by the application. They do not reach an exchange or broker and do not execute real trades.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+K` / `⌘K` | Open command palette |
| `Ctrl+B` | Toggle sidebar |
| `Ctrl+Shift+L` | Toggle theme |
| `Alt+1` … `Alt+9` | Switch workspaces |
| `F` | Toggle chart fullscreen |
| `Esc` | Cancel the active drawing |
| `g` then a module key | Navigate between modules |

Additional shortcuts are available in **Settings → Shortcuts**.

## Adding a market data provider

1. Implement the `MarketDataProvider` interface in `lib/market-data/providers/`.
2. Normalize provider responses into the shared types in `lib/market-data/types.ts`.
3. Use the shared retry and provider-health tracking utilities.
4. Register the provider in `lib/market-data/registry.ts`.
5. Expose provider health through the API when appropriate.
6. Keep all private API credentials and provider requests on the server.

## Production notes

- Keep provider secrets out of client bundles and source control.
- Market-data API responses use explicit cache behavior; do not assume every endpoint is statically cacheable.
- Dynamic Next.js route handlers may require connection-aware handling when Cache Components are enabled.
- Yahoo Finance is unofficial and may be unavailable or rate-limited.
- Review Supabase row-level security policies before enabling cloud synchronization.
- Run lint, type checks, and a production build after code changes.

## Disclaimer

TERMINAL-TRADING is provided for informational, research, and educational purposes. Market data may be delayed, incomplete, or unavailable. Paper trading is simulated and does not represent real execution. Nothing in this project constitutes financial, investment, or trading advice.

---

<p align="center">
  <strong>TERMINAL-TRADING</strong><br />
  Built for market research and trading workflows.
</p>
