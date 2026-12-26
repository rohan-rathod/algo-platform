CREATE TABLE trial_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL,
  result_pct REAL,
  created_at INTEGER NOT NULL
);
