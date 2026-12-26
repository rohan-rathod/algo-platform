import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  cash: real("cash").notNull(),
  initialCapital: real("initial_capital").notNull(),
  algoEnabled: integer("algo_enabled").notNull().default(0),
  killSwitch: integer("kill_switch").notNull().default(0),
  strategy: text("strategy").notNull().default("combo"),
  positionSizePct: real("position_size_pct").notNull().default(20),
  maxPositionPct: real("max_position_pct").notNull().default(25),
  maxPositions: integer("max_positions").notNull().default(5),
  stopLossPct: real("stop_loss_pct").notNull().default(5),
  takeProfitPct: real("take_profit_pct").notNull().default(12),
  dailyLossLimitPct: real("daily_loss_limit_pct").notNull().default(3),
});

export const holdings = sqliteTable("holdings", {
  symbol: text("symbol").primaryKey(),
  qty: integer("qty").notNull(),
  avgPrice: real("avg_price").notNull(),
  source: text("source").notNull().default("manual"),
  openedAt: integer("opened_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const trades = sqliteTable("trades", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  symbol: text("symbol").notNull(),
  side: text("side").notNull(),
  qty: integer("qty").notNull(),
  price: real("price").notNull(),
  charges: real("charges").notNull(),
  pnl: real("pnl"),
  reason: text("reason").notNull(),
  source: text("source").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const quoteCache = sqliteTable("quote_cache", {
  symbol: text("symbol").primaryKey(),
  name: text("name").notNull(),
  price: real("price"),
  changePct: real("change_pct"),
  asOf: text("as_of"),
  marketCap: real("market_cap"),
  week52High: real("week52_high"),
  week52Low: real("week52_low"),
  priceDate: text("price_date"),
  historyJson: text("history_json").notNull().default("[]"),
  fetchedAt: integer("fetched_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Stocks the user searched for and added beyond the built-in universe.
// fetchQuery is what finance_ticker accepts (usually the symbol itself;
// a name token for symbols like M&M.NS that the tool rejects directly).
export const userStocks = sqliteTable("user_stocks", {
  symbol: text("symbol").primaryKey(),
  label: text("label").notNull(),
  fetchQuery: text("fetch_query").notNull(),
  addedAt: integer("added_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const algoLogs = sqliteTable("algo_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  message: text("message").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const altScans = sqliteTable("alt_scans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  payloadJson: text("payload_json").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const equitySnapshots = sqliteTable("equity_snapshots", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  equity: real("equity").notNull(),
  cash: real("cash").notNull(),
  holdingsValue: real("holdings_value").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Every backtest / walk-forward / lab run is a hypothesis trial. Logging all
// of them (not just the winners) is what makes deflated-Sharpe honesty possible.
export const trialLedger = sqliteTable("trial_ledger", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind").notNull(),
  detail: text("detail").notNull(),
  resultPct: real("result_pct"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
