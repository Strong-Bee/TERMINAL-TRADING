-- ============================================================
-- terminal-trading · SQLite schema (applied idempotently on boot)
-- Auth (users/sessions), per-user state snapshots, audit log,
-- plus the normalized relational model for server-side reads.
-- ============================================================

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ---------- auth ----------
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,          -- scrypt: salt:hash (hex)
  name TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,          -- unix ms
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,               -- 256-bit random hex
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  user_agent TEXT,
  ip TEXT
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS password_resets (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

-- ---------- per-user JSON snapshots (local-first sync) ----------
CREATE TABLE IF NOT EXISTS user_state (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL CHECK (key IN (
    'settings','workspaces','watchlists','alerts',
    'paper','notifications','screener','charts'
  )),
  value TEXT NOT NULL,                  -- JSON (zustand persist snapshot)
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
);

-- ---------- normalized relational model ----------
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark','light')),
  density TEXT NOT NULL DEFAULT 'compact' CHECK (density IN ('compact','cozy')),
  timezone TEXT NOT NULL DEFAULT 'UTC',
  sidebar_collapsed INTEGER NOT NULL DEFAULT 0,
  show_ticker INTEGER NOT NULL DEFAULT 1,
  show_seconds INTEGER NOT NULL DEFAULT 1,
  animations INTEGER NOT NULL DEFAULT 1,
  fee_bps INTEGER NOT NULL DEFAULT 10 CHECK (fee_bps BETWEEN 0 AND 500),
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0,
  layout TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS workspaces_user_idx ON workspaces(user_id);

CREATE TABLE IF NOT EXISTS workspace_widgets (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  leaf_id TEXT NOT NULL,
  widget_type TEXT NOT NULL,
  config TEXT NOT NULL DEFAULT '{}',
  position INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS workspace_widgets_ws_idx ON workspace_widgets(workspace_id);

CREATE TABLE IF NOT EXISTS watchlists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS watchlists_user_idx ON watchlists(user_id);

CREATE TABLE IF NOT EXISTS watchlist_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  watchlist_id TEXT NOT NULL REFERENCES watchlists(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  added_at INTEGER NOT NULL,
  UNIQUE (watchlist_id, symbol)
);
CREATE INDEX IF NOT EXISTS watchlist_items_list_idx ON watchlist_items(watchlist_id);

CREATE TABLE IF NOT EXISTS portfolios (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Paper Account',
  base_currency TEXT NOT NULL DEFAULT 'USD',
  starting_cash REAL NOT NULL DEFAULT 100000,
  cash REAL NOT NULL DEFAULT 100000,
  fee_bps INTEGER NOT NULL DEFAULT 10,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS portfolio_positions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  portfolio_id TEXT NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol TEXT NOT NULL,
  qty REAL NOT NULL DEFAULT 0,
  avg_price REAL NOT NULL DEFAULT 0,
  realized_pnl REAL NOT NULL DEFAULT 0,
  fees_paid REAL NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  UNIQUE (portfolio_id, symbol)
);

CREATE TABLE IF NOT EXISTS paper_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  portfolio_id TEXT REFERENCES portfolios(id) ON DELETE SET NULL,
  symbol TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('buy','sell')),
  type TEXT NOT NULL CHECK (type IN ('market','limit','stop')),
  qty REAL NOT NULL CHECK (qty > 0),
  limit_price REAL,
  stop_price REAL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','filled','cancelled','rejected')),
  filled_qty REAL NOT NULL DEFAULT 0,
  avg_fill_price REAL,
  fee_total REAL NOT NULL DEFAULT 0,
  reject_reason TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK (type <> 'limit' OR limit_price IS NOT NULL),
  CHECK (type <> 'stop' OR stop_price IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS paper_orders_user_idx ON paper_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS paper_orders_open_idx ON paper_orders(user_id, status) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS paper_trades (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id TEXT REFERENCES paper_orders(id) ON DELETE SET NULL,
  symbol TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('buy','sell')),
  qty REAL NOT NULL CHECK (qty > 0),
  price REAL NOT NULL,
  fee REAL NOT NULL DEFAULT 0,
  realized_pnl REAL NOT NULL DEFAULT 0,
  executed_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS paper_trades_user_idx ON paper_trades(user_id, executed_at DESC);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  portfolio_id TEXT REFERENCES portfolios(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('deposit','withdrawal','fee','adjustment')),
  amount REAL NOT NULL,
  note TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol TEXT NOT NULL,
  condition TEXT NOT NULL CHECK (condition IN (
    'price_above','price_below','pct_change_above','pct_change_below',
    'volume_above','rsi_above','rsi_below'
  )),
  value REAL NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  once INTEGER NOT NULL DEFAULT 1,
  cooldown_minutes INTEGER NOT NULL DEFAULT 60 CHECK (cooldown_minutes BETWEEN 1 AND 1440),
  triggered INTEGER NOT NULL DEFAULT 0,
  triggered_at INTEGER,
  last_trigger_price REAL,
  note TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS alerts_user_idx ON alerts(user_id);

CREATE TABLE IF NOT EXISTS saved_screeners (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  universe TEXT NOT NULL CHECK (universe IN ('us-stocks','idx-stocks','crypto')),
  filters TEXT NOT NULL DEFAULT '[]',
  sectors TEXT NOT NULL DEFAULT '[]',
  sort_by TEXT NOT NULL DEFAULT 'marketCap',
  sort_dir TEXT NOT NULL DEFAULT 'desc' CHECK (sort_dir IN ('asc','desc')),
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS chart_configurations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  config TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('alert','fill','system','data')),
  title TEXT NOT NULL,
  body TEXT,
  href TEXT,
  read INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  detail TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_log_user_idx ON audit_log(user_id, created_at DESC);
