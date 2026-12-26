# Data Plan

## Context provenance
- `Forgot my cafe buisness as of now can you able to create algo platform for me so we can create our money and grow together` (verbatim request; cafe paused, algo platform is the new focus)
- `With 1000 rs can you please analys the market and trade for me and make a money out of it` (prior user statement; assistant declined real-money trading and offered paper trading — this artifact is paper-only, virtual capital, no broker, no real orders)
- Space description set by parent: `Paper trading algo platform for Indian stocks with virtual capital, strategy signals, backtest and risk controls. No real money trading.` (scope boundary honoured throughout UI copy)
- Refresh trigger from parent: `cron: daily on Indian market weekdays after market close` (install weekday ~15:45 IST schedule calling refresh+algo action)

## Tested sources
### ctx.tool.finance_ticker (managed finance channel)
**Used by**: refreshMarket, getDashboard (stale-cache refresh), getStockDetail, runBacktest, runAlgo / scheduled refreshAndRunAlgo
**Test command**: wrote /tmp/probe-finance.ts and /tmp/probe2.ts, ran `bun /opt/muse/assets/spaces/ts-runtime/dist/probe-ctx.js < /tmp/probe-finance.ts`
**Sample output**: RELIANCE.NS exact, Reliance Industries Limited, price 1228.8 INR, change_percent -0.502, as_of 2026-12-26T19:52:43Z, history interval 1d: 255 points (first 2025-12-15 close 1557, last 2026-12-24 close 1228.8) when since=2025-01-01; default window 61 points. TCS.NS 2474.9, INFY.NS 1083.5, HDFCBANK.NS 859.8, SBIN.NS 1092, ITC.NS 296.5, ETERNAL.NS 407.15, ADANIENT.NS 2286.8, BHARTIARTL.NS 1940, LT.NS 4220, MARUTI.NS 13231, SUNPHARMA.NS 2130.5, TITAN.NS 4776, AXISBANK.NS 1393.3 — all matched=exact, INR.
**Processing**: One call per symbol via Promise.all (multi-ticker rejected). Watchlist of 12 verified NSE symbols only. Reject TATAMOTORS.NS and ZOMATO.NS (matched=none in probe) and ^NSEI (rejected format) / NIFTY (resolves to US ETF NFTY — misleading, excluded). Store quote + daily OHLCV history JSON in quote_cache keyed by symbol with as_of; readers serve cache, refresh when stale (>30 min in market hours, >12h otherwise) or on demand / schedule. Indicators (SMA20/50, RSI14, 20d momentum, MACD) computed deterministically server-side from stored closes — never from summary text (display-only). Null price/history degrades to honest unavailable state, never invented.

## Long-term data behavior
- **Refresh policy**: Fetch-on-open if cache stale; manual Refresh button; scheduled weekday 15:45 Asia/Kolkata cron (Mon-Fri) refreshes quotes then runs enabled algo strategies in paper mode. Market open/closed derived from Asia/Kolkata clock Mon-Fri 09:15-15:30, labelled as session estimate; quote as_of always shown.
- **Growth**: trades, algo_logs, equity_snapshots append-only; quote_cache one row per symbol overwritten; backtests computed on demand from history (last run shown, not hoarded).
- **Ordering**: watchlist by signal score desc option / fixed curated order default; trades and logs newest first; equity curve chronological.
- **Time semantics**: Quote as_of is provider instant rendered IST; trade/log timestamps are creation instants rendered viewer-local (IST for user); daily bars are exchange dates (YYYY-MM-DD) unshifted.

## Rejected approaches
- **Tried**: ^NSEI index and NIFTY symbol via finance_ticker
  **Why rejected**: ^NSEI rejected by tool; NIFTY resolves to a US-listed ETF in USD — would mislabel the index. No index tile rather than a wrong one; breadth shown from watchlist itself.
- **Tried**: Real broker integration / real orders
  **Why rejected**: Explicitly out of scope (parent description + assistant's prior refusal). Paper fills at latest quote with simulated charges, clearly labelled; go-live is an educational checklist only.
- **Tried**: Simulated/random price movement for a lively feel
  **Why rejected**: Banned simulated live data; only real provider quotes with as_of.

## Update 2026-12-27 — full universe + search-any-stock + price-date fix
- User request: `Ok fix karo but humme sab stock dikhna chaiye sirf 12 hi kyu paper trading mai sab stock honne chaiye joh stock sahi lage usme hi hum trade karke profit book karenge just think like buisness man and finance expert`
- Bug fixed: header showed feed `as_of` (crawl/fetch time, e.g. 27 Dec 1:34 AM) as "quotes as of". Now `priceDate` = last daily bar date (24 Dec 2026 close) is labelled as the price's trading day, with fetch time shown separately.
- Probes (probe-ctx, 2026-12-27): 102 candidate symbols fetched in parallel in 1.8s; second batch of 97 with 400-day history in 1.7s. Nearly all `matched=exact`, INR, 254-255 bars, last bar 2026-12-24. Rejected: TATAMOTORS.NS/LTIM.NS/INDUSIND.NS/MACROTECH.NS/ICICIPRULI.NS (matched=none; TMPV.NS and INDUSINDBK.NS are the live symbols), M&M.NS (tool rejects `&` in ticker; name token "Mahindra" resolves best -> M&M.NS, stored as fetchQuery), BALKRISHNA (implausible price/mcap). Name search is single-token only ("Tata Motors" errors); "DMart"/"Infosys" resolve best to DMART.NS/INFY.NS; "Zomato" none (alias -> ETERNAL.NS). Market cap + 52w high/low are structured fields and now stored/shown.
- Universe: 162 liquid NSE large/mid caps across 11 sectors by default + user search-and-add for any other NSE/BSE listing (aliases ZOMATO->ETERNAL, TATAMOTORS->TMPV, HDFC->HDFCBANK etc.; non-INR/non-.NS/.BO resolutions rejected). Algo scans all, buys top-ranked only, skips price<₹20 or avg traded value<₹2cr/day, max 2 positions/sector. Refresh is chunked (40 parallel) and stale-only on dashboard open.

## Update 2026-12-27 — last-5-trading-days walk-forward test
- User request: `Can you test previous last 5 days with using our developed algo platform and generate and share with me tha we able to make some profit from last 5 days`
- Method (runFiveDayTest action, read-only, paper portfolio untouched): start in cash at the close before the window; at each close decide using only bars up to that close (no lookahead); full-universe scan with the selected strategy + existing risk rules (liquidity/penny filter as of that date, sector cap 2, position sizing, SL/TP, daily-loss guard); fills at that close (same convention as after-close desk runs); charges 0.12% + slippage 0.05% per side; liquidate at final close so result is booked. Benchmark = average/median scanned stock over same window. All-4-strategy comparison shown with hindsight warning.
- First result (verified via action invoke 2026-12-27, combo strategy, ₹1,00,000): window 18–24 Dec 2026 (start 17 Dec close), bought Policybazaar/Fortis/Torrent Pharma/Naukri/IndusInd, booked −₹408 (−0.41%) after ₹317 costs; average scanned stock −1.93%, median −1.75%, only 19.75% of stocks rose — algo lost less than the average stock but did not profit. At ₹1,000 capital: −₹12 (−1.16%). RSI strategy −3.48%, momentum −0.89% on ₹1L.

## Update 2026-12-27 — last-1-month walk-forward test
- User request: `Can you please check the if we build this platform 1 month ago till now how we make the profit can you calculate that honestly mujhe sirf yeh janna hai ki hum iss app se last ek mahine se kuch profit kar pate ki nahi`
- Change: runFiveDayTest generalised with `days` param (5 or 22 ≈ 1 month; UI toggle in the renamed "5-Day / 1-Month Test" tab, defaults to 1 month). Same no-lookahead walk-forward engine, plus max drawdown, best/worst day, equity curve. Survivorship-bias caveat added to copy (scan list is today's universe).
- Result (verified via action invoke 2026-12-27, combo, ₹1,00,000): 25 Nov–24 Dec 2026 (start 23 Nov close), booked +₹1,748 (+1.75%) after ₹460 costs; average scanned stock −1.54%, median −2.10%, 38% rose; max drawdown 3.19%, peak ₹1,05,101 on 11 Dec then gave back ~₹3,350; 7 closed trades, 3 winners — Angel One take-profit +₹2,789 carried the month. Momentum +2.69%, trend +1.56%, RSI −0.75% (hindsight comparison only). At ₹1,000: −₹34 (−3.44%) — tiny capital forces 1-share lots of cheap stocks only, different picks, lost. 5-day regression unchanged (−₹408).

## Update 2026-12-27 — GitHub push attempt
- User request: push the platform to his GitHub (rohan-rathod) as a private repo; "Ok proceed".
- GitHub OAuth connected as rohan-rathod (verified via get_me). create_repository failed: `403 Resource not accessible by integration` — the Muse GitHub App cannot create repositories. No repo was created and nothing was pushed.
- Prepared for push: README.md + .gitignore added; snapshot = 25 UTF-8 source files (~199 KB), secret scan clean. Excluded: app.db (paper portfolio data), node_modules, audits, build output, icon.webp (binary).
- Next step: user creates an empty private repo named `algo-platform` on github.com and grants the Muse app access to it (All repositories, or select it), then the snapshot push can run.

## Update 2026-12-27 — GitHub push completed
- User created empty private repo `rohan-rathod/algo-platform` and granted Muse app access (verified: explicit `409 Git Repository is empty`, not 404).
- Pushed prepared 25-file UTF-8 snapshot (~200 KB, secret scan clean; excluded app.db, node_modules, audits, build output, icon.webp) to `main` via github push-files.
- Verified on GitHub: head commit `5ea28e8ed2d736b937f6021aeddefe78d60c4109` ("Algo Platform: paper trading algo for Indian stocks (initial snapshot)") on top of provider-generated "Initial commit" `47fb9f68041d8e97839eb4097af84a46a5057e88`; root/client/src/server/src/drizzle listings match the 25 files; README.md is the project's own. Sync record saved adjacent to source dir.

## Update 2026-12-27 — professional quant upgrade (deep-research based)
- User request: make the app earn daily, add features, analyse notes/articles, precise professional algo like BlackRock developer; paper first, real money only after profit.
- Research: professional-algo-platform deep research (report read 27 Dec 2026; index-only evidence, hedges carried into UI copy). Sources embedded in Quant tab: NSE MQVLv https://nsearchives.nseindia.com/web/sites/default/files/2025-02/ind_prs06022025.pdf ; SEBI circular https://www.sebi.gov.in/sebi_data/attachdocs/feb-2025/1738665456458.pdf ; Aladdin https://www.blackrock.com/aladdin/benefits/risk-managers ; DSR https://www.corr.ai/docs/methodology/deflated-sharpe-ratio ; IIMA https://faculty.iima.ac.in/iffm/Indian-Fama-French-Momentum/
- Built: multifactor strategy (vol-adjusted 6/12m momentum + low-vol + trend z-scores, top-30 entry / rank-75 exit buffer; quality/value unavailable without point-in-time fundamentals — not faked), regime risk scaler (breadth/200DMA/vol -> 1/0.7/0.4) + drawdown ladder (-5/-10/-15%) applied to algo sizing, pre-trade rejection checks (stale quote, 1% ADV participation cap, sector cap), Quant Risk tab (VaR95/99, ES, beta, correlation, sector exposure, 6 stress tests), walk-forward validation 4x22d folds + 2x-cost stress + deflated Sharpe, trial ledger table logging every backtest/lab/validation, position-sizing (fixed-fractional + quarter-Kelly ceiling) and India delivery cost-stack calculators, SEBI go-live gate. No daily-profit claim anywhere; paper only.

## Update 2026-12-27 — README user guide
- User request: put all usage detail in the README so anyone can understand how to use the platform; English only.
- README rewritten as a full user guide: paper-only/no-guarantee, delayed data and weekend-frozen equity (₹99,822 example), all 9 tabs, Run Algo vs manual buy/sell, auto-trading OFF by default + weekday ~15:45 IST refresh, entry/exit rules (stop-loss -5%, take-profit +12%), risk limits, strategies, honest backtest/validation results, private GitHub repo, setup/run limits, SEBI go-live gate, FAQ.
- README update pushed to rohan-rathod/algo-platform main (see sync record adjacent to source dir).

## Update 2026-12-27 — latest code snapshot pushed to GitHub
- User asked whether the latest code was pushed; full latest snapshot (26 UTF-8 source files incl. Quant Risk upgrade and drizzle/0005_trial_ledger.sql; excluded app.db, node_modules, dist, audits, build output, icon.webp) pushed to rohan-rathod/algo-platform main on top of README commit 078b19f. Commit SHA recorded in the adjacent muse-github snapshot sync record.

## Update 2026-12-27 — roadmap Phase 0 + Phase 2 (overnight development, paper only)
- User: `Ok proceed but mess mat karna professional rakhna hai`; overnight development authorised, push latest to private repo and verify commit.
- Research: algo-next-research-20261226-2137 report (index-only evidence, hedges carried into UI). Order honoured: cost/slippage engine first, sizing second; quality/value + PEAD blocked on point-in-time fundamentals (not faked), BL next, regime/HMM last vs vol-target benchmark.
- Phase 0 built: itemised delivery cost engine (STT 0.1%/side, stamp 0.015% buy, exchange 0.00307%, SEBI 0.0001%, GST 18% on fees, DP ₹15.34/sell; Dec-2026 secondary sources citing Zerodha/NSE circulars — re-verify live) + half-spread tiers 2/5/15bp + square-root impact 0.5·σ·√(Q/ADV), applied to paper fills, backtest, hypothesis lab, walk-forward/validation; circuit-lock no-fill proxy (high=low=close, ≥4.8% move); turnover + cost-drag (bp) + no-fill count reported in 5-day/1-month test. Sources: https://www.saral.money/blog/india-brokerage-charges-backtest/ ; https://varyn.in/learn/trading-charges-in-india/ ; https://hftradingbook.com/costs/implicit-costs ; https://www.quantsandbox.dev/guide/microstructure/price-impact ; https://moneydesks.com/learn/indian-stock-market/trading-rules
- Phase 2 built: runSizingRace — identical multifactor top-20 (max 3/sector), 5×20d rebalances, trailing-120d weights, 15% cap, no-trade band (₹500/0.5%), methods 1/N, inverse-vol, ERC, HRP, min-variance (covariance shrunk 30% to diagonal), inverse-vol+12% vol target; trial-ledger logged. Sources: https://papers.ssrn.com/sol3/papers.cfm?abstract_id=1376199 ; http://www.thierry-roncalli.com/download/erc.pdf ; https://www.quantt.co.uk/resources/hierarchical-risk-parity-hrp ; http://iwpfinance.com/concepts/diversification-portfolio/ledoit-wolf-shrinkage ; https://amoreira2.github.io/alan-moreira.github.io/VolPortfolios_published.pdf
- Blocked phases documented in Quant tab with conflicting evidence: quality/value (https://archives.nseindia.com/content/indices/Method_NIFTY200_Quality30.pdf ; https://zenodo.org/records/15280849/files/37.pdf?download=1 ; https://businessperspectives.org/publishing-policies2?controller=pdfview&task=download&item_id=23269) and PEAD (https://blog.cetaresearch.com/pead-india/ vendor non-peer-reviewed +2.93% T+63 vs Gupta & Dhusia 2021 peer-reviewed efficiency finding).
- Verified via action invokes 2026-12-27: sizing race 31 Jul–24 Dec 2026, HRP +13.07% net (cap-concentration warning shown), 1/N +2.21%, vol-target +5.46% with lowest drawdown −9.64%, EW universe −3.19%; 1-month walk-forward regression +1.74% (was +1.75% under flat costs), costs ₹470, turnover 270.74%, drag 46.96bp.
