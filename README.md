# Algo Platform — Paper Trading for Indian Stocks

A paper-trading algo platform for NSE stocks with virtual capital. **No real
money, no broker connection, no real orders.** Built to test whether a
strategy actually works before any real capital is risked.

## What it does

- Scans 162 liquid NSE large/mid-cap stocks across 11 sectors, plus
  search-and-add for any other NSE/BSE listing
- Strategy signals (combo / momentum / trend / RSI mean-reversion) computed
  from daily price history: SMA20/50, RSI14, 20-day momentum, MACD
- Paper portfolio with simulated charges, stop-loss, take-profit,
  position sizing, sector cap (max 2 positions/sector), daily loss limit
  and a kill switch
- Walk-forward backtests (last 5 trading days / last 1 month) with no
  lookahead: each day's decision uses only data available up to that close,
  charges and slippage included
- Bharat Demand Index experiment: alternative-data style demand scoring

## Honest results so far

- Last 5 trading days (18–24 Dec 2026): −0.41% on ₹1,00,000 after charges
  (average scanned stock: −1.93%)
- Last 1 month (25 Nov–24 Dec 2026): +1.75% on ₹1,00,000 after charges
  (average scanned stock: −1.54%, max drawdown 3.19%)

One month is not proof. The plan is a 3-month paper test before considering
any real capital.

## Stack

- TypeScript, React client (`client/`), server actions (`server/src/actions.ts`)
- Drizzle ORM + SQLite (`server/src/schema.ts`, migrations in `drizzle/`)
- Market data via Muse's managed finance channel (delayed/cached quotes,
  not a live tick feed — suited to daily/swing strategies, not intraday)

This runs as a Muse web artifact (Space); `@hatch/space-sdk` in
`package.json` is a local runtime dependency, so a plain `bun install`
outside that runtime will not resolve it.

## Disclaimer

Educational paper-trading project. Nothing here is investment advice, and
past backtest results do not guarantee future returns.
