# Algo Platform — Paper Trading for Indian Stocks

A paper-trading algo platform for Indian (NSE) stocks with virtual capital.
It scans 162+ liquid stocks, ranks them with rule-based strategies, and
simulates buys and sells with realistic charges and risk limits — so you can
find out whether a strategy actually works **before** risking any real money.

> **Paper trading only.** No real money moves. There is no broker
> connection and no real order is ever placed. Nothing here is investment
> advice, and **no profit is guaranteed** — most retail traders and most
> algo strategies lose money after costs. That is exactly why this platform
> tests with virtual money first.

- **Private GitHub repo:** https://github.com/rohan-rathod/algo-platform
  (private — only the owner and people the owner grants access can see it)
- **Runs as:** a Muse web artifact (Space), phone-first, with a React
  client and typed server actions backed by SQLite.

---

## Quick start (using the platform)

1. Open the **Algo Platform** Space. You start on the **Algo Desk** with
   ₹1,00,000 of virtual capital (you can reset it to any amount, e.g.
   ₹1,000, in **Risk & Learn**).
2. Check the header strip: it tells you whether NSE is open
   (Mon–Fri, 9:15 AM–3:30 PM IST), **which trading day's close** the prices
   belong to, and when the data was last fetched.
3. Press **▶ Run algo now (paper)** on the Desk, or go to **All Stocks** and
   paper-buy a stock yourself.
4. Watch the result in **Holdings** (Desk) and every trade with its reason
   in the **Journal**.
5. Before trusting any strategy, run the **5-Day / 1-Month Test** and read
   the **Quant Risk** tab.

That is the whole daily routine. If auto-trading is switched on (see
below), step 3 happens by itself after market close on weekdays — you only
check the Journal the next morning.

## Why does the equity number sometimes not move? (e.g. stuck at ₹99,822)

This is expected behaviour, not a bug:

- **Prices are delayed, not live.** Data comes from a finance data feed,
  not a broker tick feed. During market hours prices can be roughly
  30 minutes old. This platform is built for **daily / swing decisions**,
  not intraday scalping.
- **On weekends and holidays the market is closed**, so every price stays
  at the last trading day's close (for example, the Thursday 24 Dec 2026
  close shown over the following weekend). Equity therefore stays frozen
  until the next trading day's data arrives.
- **₹99,822 vs the ₹1,00,000 start** simply means the paper portfolio is
  ₹178 below its starting value at that last close — simulated charges
  and/or small price moves on holdings. It updates again after the next
  market day's refresh.
- The header always shows the price date separately from the fetch time,
  so you can tell "old price, freshly fetched" from "today's price".
- Press **↻ Refresh** (top right) any time to pull the freshest delayed
  data available. Refreshing on a Sunday will not invent new prices.

## The tabs, one by one

| Tab | What it is for |
| --- | --- |
| **Algo Desk** | Home screen. Paper equity, cash, holdings value, realised P&L, win rate, equity curve, market regime, scan breadth (how many stocks are BUY / WATCH / HOLD / AVOID / SELL), the **Run algo** button, your holdings with a Sell button each, top opportunities, and top gainers/losers. |
| **🏦 Quant Risk** | Professional risk view: market regime and exposure scalar, multifactor ranking, portfolio VaR (95% / 99%) and Expected Shortfall, beta, volatility, sector concentration, stress tests, drawdown-ladder state, walk-forward validation with deflated Sharpe, a six-method portfolio-sizing horse-race (1/N, inverse-vol, ERC, HRP, min-variance, vol-target), the professional roadmap with phase status and kill criteria, position-sizing and India cost-stack calculators, and the trial ledger count. |
| **⏱ 5-Day / 1-Month Test** | Honest walk-forward replay: "If this platform had existed for the last 5 trading days / last ~1 month (22 trading days), would it have made money?" Starts in cash, decides each day using only data available at that close (no lookahead), includes charges and slippage, and liquidates at the final close so the profit/loss is booked. Read-only — your paper portfolio is untouched. |
| **🇮🇳 Alt-Data Index** | Bharat Demand Index experiment: alternative-data style demand scoring by sector, with an option to paper-test a signal. Experimental — treat as a hypothesis, not a proven edge. |
| **All Stocks** | The full scanned universe (162 liquid NSE large/mid caps across 11 sectors) with price, change, signal and score. Filter by name, sector or signal; sort the list; open any stock for its chart (with moving averages), 52-week range, market cap and signal reasons. **Search and add any other NSE/BSE listing** by symbol or company name (e.g. `DMART`, `PAYTM`, `Mahindra`, `Zomato`). This is also where manual **Paper Buy / Paper Sell** lives. |
| **Hypothesis Lab** | Tests legal market-inefficiency hypotheses (momentum, mean reversion, post-jump drift, volatility breakout, turn-of-month) across the full universe, with costs, slippage and out-of-sample checks. |
| **Backtest** | Backtests one strategy on one stock over its stored daily history, with charges and slippage, versus buy-and-hold. |
| **Journal** | Every paper trade (symbol, side, quantity, price, charges, P&L, and the reason it happened) plus the algo log of every run and decision. If you ever wonder "why did it buy/sell that?", the answer is here. |
| **Risk & Learn** | All settings: strategy choice, auto-run toggle, kill switch, stop-loss / take-profit / position-size / max-positions / daily-loss limits, virtual-capital reset, and the honest playbook (including the pre-real-money checklist). |

## When does it buy and sell? (automatic vs manual)

Both are available:

### 1. Automatic — "Run algo now" button
Pressing **▶ Run algo now (paper)** on the Desk runs the selected strategy
once, immediately, over the full universe:

1. **Exits first:** any holding that hits the stop-loss, take-profit, or a
   strategy sell signal is sold.
2. **Then entries:** the strongest buy signals are bought, top-ranked
   first, subject to every risk limit below. If nothing qualifies, it buys
   nothing — cash sitting idle is also a decision, and the log says so.

### 2. Automatic — scheduled after-close run (OFF by default)
- **Auto-trading is OFF by default.** Nothing trades by itself until you
  switch on **"Auto-run after close"** in **Risk & Learn**.
- A schedule runs on **weekdays at ~3:45 PM IST** (after the 3:30 PM
  close): it refreshes all quotes first, then — only if auto-run is ON —
  runs the algo in paper mode. If auto-run is OFF, it only refreshes data
  and logs that no trades were placed.
- There is no intraday auto-trading. Decisions are made once a day, after
  the close, which matches the delayed daily data.

### 3. Manual — you decide
- **All Stocks → open a stock → enter quantity → Paper Buy / Paper Sell.**
- **Algo Desk → Holdings → Sell** sells your whole position in that stock.
- Manual fills happen at the latest available quote (the header shows
  which close that is) with simulated charges. Manual trades still work
  even when the kill switch is on.

## Buy / sell rules (defaults — all adjustable in Risk & Learn)

**Entry (algo buys only if all of these pass):**
- The selected strategy gives a buy signal (see strategies below), and
  the stock ranks among the strongest signals in the scan.
- Liquidity filter: price at least ₹20 and average traded value at least
  ~₹2 crore/day — penny/illiquid names are skipped because spreads and
  charges eat any edge there.
- Pre-trade checks: quote is not stale, order size stays within ~1% of
  average daily traded value (participation cap), and sector cap (below)
  is respected.
- Market-regime and drawdown scalers may shrink position size (see risk
  limits) or block new buys entirely.

**Exit (algo sells when any of these triggers):**
- **Stop-loss: −5%** from entry price (default).
- **Take-profit: +12%** from entry price (default).
- Strategy sell signal (e.g. Combo score falls to ≤ −10, trend flips
  down, RSI rises above 65, momentum turns negative, or a Multifactor
  holding's rank decays past 75).

**Costs on every simulated trade (itemised cost engine):** the full NSE
delivery stack — STT 0.1% buy + 0.1% sell, stamp duty 0.015% on buys,
exchange charge 0.00307%/side, SEBI fee 0.0001%/side, GST 18% on those
fees, and a flat DP charge of ₹15.34 per scrip on sells (brokerage assumed
₹0; other brokers differ) — plus implicit slippage: a half-spread tier
(2/5/15 bp by the stock's liquidity) and square-root market impact
(0.5 × daily volatility × √(order ÷ average daily traded value)).
Round trip ≈ 22.2 bp + DP, so small positions and frequent small sells are
punished exactly as they are in reality. Circuit-locked days are treated as
no-fills: a stop-loss does not magically execute through a lower circuit.
Rates are Dec-2026 secondary sources citing Zerodha/NSE circulars — verify
against official circulars before any live use. Small capital feels this
hard: at ₹1,000 only 1-share lots of cheap stocks are affordable, so
results differ completely from ₹1,00,000. Turnover is a budget: turning
over 100% of the book monthly costs ~2.7%/year in statutory charges alone.

## Strategies

| Strategy | Rule in plain words |
| --- | --- |
| **Combo Score** (default) | Trend + RSI + momentum + MACD blended into a −100…+100 score. Buys at ≥ +35, exits at ≤ −10. |
| **Trend Following** | Buys when the 20-day average is above the 50-day and price is above both. Exits when the trend flips down. |
| **RSI Mean Reversion** | Buys oversold dips (RSI < 35), sells when RSI > 65. Fights the trend on purpose — risky in crashes. |
| **Momentum** | Buys stocks up >5% in 20 days and above their 20-day average. Exits when momentum turns negative. |
| **Multifactor (Pro)** | Factor ranking across the whole universe: volatility-adjusted 6/12-month momentum + low-volatility + trend, z-scored. Buys only top-30 ranks, exits if rank decays past 75 (the buffer cuts churn). Quality/value factors need point-in-time fundamentals this feed does not have — shown as unavailable, never faked. Rebalances at most every ~20 trading days. |

Indicators (SMA20/50, RSI14, 20-day momentum, MACD) are computed
deterministically from stored daily price history.

## Risk limits (defaults)

- **Max 5 open positions** at a time.
- **~20% of equity per position** (hard cap 25%).
- **Max 2 positions per sector** — no single-sector pile-up.
- **Stop-loss −5% / take-profit +12%** per holding.
- **Daily loss limit 3%** — once hit, no new buys that day.
- **Market-regime scaler:** breadth (share of stocks above their 200-day
  average) and volatility set an exposure scalar of 1× / 0.7× / 0.4× on
  new position sizes.
- **Drawdown ladder:** as equity falls −5% / −10% / −15% from its peak,
  new-position risk is progressively cut, down to no new buys.
- **Kill switch** (Risk & Learn): instantly blocks all algo runs. Manual
  paper trades still work.
- **Trial ledger:** every backtest, lab run and validation is logged —
  winners and losers — so overfitting cannot hide. The deflated Sharpe in
  Quant Risk is corrected for the total number of trials; the bar used is
  DSR ≥ 0.95 and still profitable at 2× costs.

## Honest results so far (charges included, ₹1,00,000, Combo strategy)

- **Last 5 trading days (18–24 Dec 2026): −₹408 (−0.41%).** The average
  scanned stock fell −1.93%, so the algo lost less than the market — but
  it still lost. At ₹1,000 capital: −₹12 (−1.16%).
- **Last 1 month (25 Nov–24 Dec 2026): +₹1,748 (+1.75%)** after ₹460 of
  costs; average scanned stock −1.54%; max drawdown 3.19%. Only 7 closed
  trades, 3 winners — one Angel One take-profit (+₹2,789) carried the
  month. At ₹1,000: −₹34 (−3.44%).
- **Walk-forward validation (4 × 22-day folds):** Combo +0.18% with a low
  proof score; **Multifactor −4.64%** — the "pro" strategy is currently
  the worst performer and is not trusted with anything.

Read these the honest way: one good month is **not proof**, a strategy
that only wins because of one trade is fragile, and picking the best
strategy after seeing results is hindsight. Known test limits: fills are
assumed at the close price, and the scan list is today's liquid universe
(mild survivorship bias). The plan is a **3–6 month paper test** with
consistent results before real money is even discussed.

## Before any real money — the SEBI gate

Real-money algo trading in India is regulated. This platform deliberately
stops at paper trading. Before real capital, all of these must hold:

1. **Proof first:** 3–6 months of consistent, profitable paper results
   (not one lucky month), surviving 2×-cost stress and the deflated-Sharpe
   bar.
2. **Your own SEBI-registered broker account**, in your own name. Trading
   someone else's account, insider tips, front-running, pump-and-dump and
   spoofing are illegal under SEBI rules. Using public data and your own
   strategies is legal; selling guaranteed-profit tips is a scam.
3. **Broker/exchange algo rules:** retail algo orders routed through a
   broker API fall under SEBI/exchange algo-trading frameworks (strategy
   registration/approval and order-tagging requirements apply depending on
   order rate and setup). Check the current SEBI circular and your
   broker's algo policy before connecting anything — rules change.
4. **Only money you can afford to lose entirely**, start at ~1/10th of the
   tested size, never borrow to trade, and keep the kill switch and daily
   loss limit on.
5. A real-time data feed and broker API would be needed for anything
   intraday; this platform's delayed daily data is swing-trading only.

Until every gate passes: **paper only.**

## Setup / running the code

This is a Muse web artifact (TypeScript Space), not a standalone website:

- `client/` — React client (`client/src/App.tsx`), Tailwind theme in
  `client/src/theme.css`
- `server/src/actions.ts` — all server actions (dashboard, refresh, algo
  engine, backtests, quant analytics)
- `server/src/schema.ts` + `drizzle/` — Drizzle ORM schema and SQLite
  migrations (settings, holdings, trades, quote cache, user-added stocks,
  algo logs, equity snapshots, trial ledger)
- `space.json` — artifact metadata; `DATA-PLAN.md` — data sources, design
  decisions and dated results log

Market data comes from Muse's managed finance channel inside server
actions (delayed/cached quotes with daily history, market cap and 52-week
range). Quotes are cached per symbol; the dashboard refreshes stale quotes
on open, **↻ Refresh** forces a pull, and the weekday ~3:45 PM IST
schedule refreshes everything after close.

Local checks inside the Muse runtime:

```bash
bun run typecheck   # tsc --noEmit for client and server
```

Note: `@hatch/space-sdk` in `package.json` is a local runtime dependency,
so a plain `bun install` outside the Muse runtime will not resolve it, and
the app cannot run standalone without that runtime (actions, database and
the finance channel are provided by it). The paper portfolio database
(`app.db`) is intentionally **not** in this repo.

## FAQ

**Is this real-time?** No. Delayed feed, daily decisions after close.
Unsuitable for intraday/scalping.

**Why is my equity frozen / showing an old number?** Market closed
(weekend/holiday) — prices are the last trading day's close. See the
header's price date. It moves again after the next trading day.

**Where is the Buy/Sell button?** Manual: **All Stocks → open stock →
Paper Buy / Paper Sell**, and **Sell** next to each holding on the Desk.
Automatic: **Run algo now** on the Desk, or the after-close schedule if
you switch auto-run ON in Risk & Learn (it is OFF by default).

**Can it trade while I sleep?** Only in paper mode, only once per weekday
after close (~3:45 PM IST), and only if you turned auto-run on. Check the
Journal next morning.

**Which strategy should I use?** None is proven yet. Combo is the default
and the least-bad in tests so far; Multifactor is experimental and
currently losing in validation. Compare them in the 5-Day / 1-Month Test —
but remember the comparison itself is hindsight.

**When do we go real-money?** Only after the SEBI gate above passes in
full. Paper profit first, consistently, for months.

## Daily paper P&L record (30-day record)

This is a running 30-trading-day paper record, updated after NSE close on
each trading day. It started on 2026-12-24; 2027-01-01 is day 6 of 30
(25–27 Dec were a holiday/weekend, so no rows). Once 30 trading days are
recorded, this table keeps the latest 30 trading days. Six days is far too
short to judge the strategy — the plan remains a 3–6 month paper test
before real money is even discussed.

Paper trading only — virtual capital, no real money, no broker connected,
no profit guarantee. Prices are real NSE closing prices from a delayed
feed, fetched after market close on the date shown; simulated charges are
included. The ₹1,00,000 row is the actual paper portfolio. The ₹10,000 row
is the same portfolio scaled pro-rata (1/10) for comparison; a real
₹10,000 whole-share portfolio would differ because some shares cost more
than a 20% position budget. "Invested" is the cost of open holdings;
the rest is cash. Cumulative P&L is measured from the ₹1,00,000 /
₹10,000 starting capital.

| Date (close) | Capital | Invested | Current value | P&L | P&L % | Cumulative P&L |
|---|---:|---:|---:|---:|---:|---:|
| 2026-12-24 | ₹10,000 | ₹6,506.83 | ₹9,917.37 | -₹82.63 | -0.83% | -₹82.63 |
| 2026-12-24 | ₹1,00,000 | ₹65,068.31 | ₹99,173.67 | -₹826.33 | -0.83% | -₹826.33 |
| 2026-12-28 | ₹10,000 | ₹6,506.83 | ₹9,957.19 | -₹42.81 | -0.43% | -₹42.81 |
| 2026-12-28 | ₹1,00,000 | ₹65,068.31 | ₹99,571.86 | -₹428.14 | -0.43% | -₹428.14 |
| 2026-12-29 | ₹10,000 | ₹6,506.83 | ₹9,905.09 | -₹94.91 | -0.95% | -₹94.91 |
| 2026-12-29 | ₹1,00,000 | ₹65,068.31 | ₹99,050.91 | -₹949.09 | -0.95% | -₹949.09 |
| 2026-12-30 | ₹10,000 | ₹6,506.83 | ₹9,647.14 | -₹352.86 | -3.53% | -₹352.86 |
| 2026-12-30 | ₹1,00,000 | ₹65,068.31 | ₹96,471.43 | -₹3,528.57 | -3.53% | -₹3,528.57 |
| 2026-12-31 | ₹10,000 | ₹6,506.83 | ₹9,790.63 | -₹209.37 | -2.09% | -₹209.37 |
| 2026-12-31 | ₹1,00,000 | ₹65,068.31 | ₹97,906.31 | -₹2,093.69 | -2.09% | -₹2,093.69 |
| 2027-01-01 | ₹10,000 | ₹6,506.83 | ₹9,657.91 | -₹342.09 | -3.42% | -₹342.09 |
| 2027-01-01 | ₹1,00,000 | ₹65,068.31 | ₹96,579.07 | -₹3,420.93 | -3.42% | -₹3,420.93 |

Holdings on 2027-01-01 (paper): HAL 2 @ ₹5,380.50, Swiggy 67 @ ₹188.13,
Fortis 15 @ ₹913.20, BHEL 30 @ ₹430.00, BSE 3 @ ₹4,170.00.
Cash ₹34,105.36. Auto-trading OFF — no new paper trades on 2027-01-01;
the day's change (-₹1,327.24) came from price movement on existing
holdings, mainly Swiggy, BHEL and HAL, partly offset by BSE and Fortis.

Correction note (2026-12-29): an earlier same-day update at ~15:39 IST
used delayed pre-final prices and showed ₹98,845.48 (-₹1,154.52). The
29 Dec row above was corrected the same day to the final closing prices
(₹99,050.91, -₹949.09). Earlier days' rows are unchanged. Past paper results do not guarantee future returns.

## Disclaimer

Educational paper-trading project. Nothing here is investment advice or a
promise of profit. Past backtest and paper results do not guarantee
future returns. Investments in securities markets are subject to market
risks; read all related documents carefully.
