ALTER TABLE quote_cache ADD COLUMN market_cap REAL;
--> statement-breakpoint
ALTER TABLE quote_cache ADD COLUMN week52_high REAL;
--> statement-breakpoint
ALTER TABLE quote_cache ADD COLUMN week52_low REAL;
--> statement-breakpoint
ALTER TABLE quote_cache ADD COLUMN price_date TEXT;
--> statement-breakpoint
CREATE TABLE user_stocks (
  symbol TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  fetch_query TEXT NOT NULL,
  added_at INTEGER NOT NULL
);
