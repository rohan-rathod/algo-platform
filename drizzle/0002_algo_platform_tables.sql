DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE settings (
  id INTEGER PRIMARY KEY,
  cash REAL NOT NULL,
  initial_capital REAL NOT NULL,
  algo_enabled INTEGER NOT NULL DEFAULT 0,
  kill_switch INTEGER NOT NULL DEFAULT 0,
  strategy TEXT NOT NULL DEFAULT 'combo',
  position_size_pct REAL NOT NULL DEFAULT 20,
  max_position_pct REAL NOT NULL DEFAULT 25,
  max_positions INTEGER NOT NULL DEFAULT 5,
  stop_loss_pct REAL NOT NULL DEFAULT 5,
  take_profit_pct REAL NOT NULL DEFAULT 12,
  daily_loss_limit_pct REAL NOT NULL DEFAULT 3
);
--> statement-breakpoint
CREATE TABLE holdings (
  symbol TEXT PRIMARY KEY,
  qty INTEGER NOT NULL,
  avg_price REAL NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  opened_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE trades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT NOT NULL,
  side TEXT NOT NULL,
  qty INTEGER NOT NULL,
  price REAL NOT NULL,
  charges REAL NOT NULL,
  pnl REAL,
  reason TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE quote_cache (
  symbol TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price REAL,
  change_pct REAL,
  as_of TEXT,
  history_json TEXT NOT NULL DEFAULT '[]',
  fetched_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE algo_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE equity_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  equity REAL NOT NULL,
  cash REAL NOT NULL,
  holdings_value REAL NOT NULL,
  created_at INTEGER NOT NULL
);
