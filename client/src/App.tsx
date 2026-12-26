import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import {
  ResponsiveContainer, AreaChart, Area, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from "recharts";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();

type Dash = ApiResponse<typeof api, "getDashboard">;
type Quote = Dash["quotes"][number];
type Tab = "desk" | "quant" | "fiveday" | "alt" | "signals" | "lab" | "backtest" | "journal" | "risk";

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const inr2 = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (n: number | null | undefined) => (n == null ? "—" : `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`);
const cls = (n: number | null | undefined) => (n == null ? "text-[var(--dim)]" : n >= 0 ? "text-[var(--up)]" : "text-[var(--down)]");
// "2026-12-24" -> "24 Dec 2026" (the trading day a price belongs to)
const fmtPriceDate = (iso: string | null | undefined) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
const fmtFetched = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) + " IST" : "—";
const mcapFmt = (n: number | null | undefined) => {
  if (n == null) return "—";
  if (n >= 1e12) return `₹${(n / 1e12).toFixed(2)} lakh cr`;
  if (n >= 1e7) return `₹${Math.round(n / 1e7).toLocaleString("en-IN")} cr`;
  return inr(n);
};

function signalStyle(signal: string): string {
  if (signal === "BUY") return "bg-[var(--up)] text-black";
  if (signal === "WATCH") return "bg-[var(--warn)] text-black";
  if (signal === "SELL") return "bg-[var(--down)] text-white";
  if (signal === "AVOID") return "bg-[var(--down)]/25 text-[var(--down)]";
  return "bg-[var(--surface2)] text-[var(--dim)]";
}

function Spark({ data, up }: { data: number[]; up: boolean }) {
  if (data.length < 2) return <span className="text-xs text-[var(--dim)]">no data</span>;
  const min = Math.min(...data), max = Math.max(...data), range = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 72},${22 - ((v - min) / range) * 20}`).join(" ");
  return (
    <svg width="72" height="24" aria-hidden="true" className="shrink-0">
      <polyline points={pts} fill="none" strokeWidth="1.8" stroke={up ? "var(--up)" : "var(--down)"} />
    </svg>
  );
}

const STRATEGIES = [
  { id: "combo", name: "Combo Score", desc: "Trend + RSI + momentum + MACD blended into a −100…+100 score. Buys ≥ +35, exits ≤ −10." },
  { id: "trend", name: "Trend Following", desc: "Buys when 20-day average is above 50-day and price is above both. Exits when trend flips down." },
  { id: "rsi", name: "RSI Mean Reversion", desc: "Buys oversold dips (RSI < 35), sells when RSI > 65. Fights the trend on purpose — risky in crashes." },
  { id: "momentum", name: "Momentum", desc: "Buys stocks up >5% in 20 days and above their 20-day average. Exits when momentum turns negative." },
  { id: "multifactor", name: "Multifactor (Pro)", desc: "BlackRock/NSE-style factor ranking: vol-adjusted 6/12-month momentum + low-volatility + trend, z-scored across the whole universe. Buys only top-30 ranks, exits if rank decays past 75 (buffer cuts churn). Quality/value factors need fundamentals our feed lacks — shown unavailable, never faked." },
] as const;

export function App() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("desk");
  const [selected, setSelected] = useState<string>("RELIANCE.NS");
  const [notice, setNotice] = useState("");

  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => api.getDashboard({}) });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["dashboard"] });
  const onErr = (e: unknown) => setNotice(e instanceof Error ? e.message : "Something failed. Try again.");

  const refresh = useMutation({ mutationFn: () => api.refreshMarket({}), onSuccess: (r) => { setNotice(r.message); invalidate(); }, onError: onErr });
  const runAlgo = useMutation({ mutationFn: () => api.runAlgo({}), onSuccess: (r) => { setNotice(r.actions.join(" ")); invalidate(); }, onError: onErr });

  const d = dash.data;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto max-w-5xl px-4 pb-28 pt-3">
        {/* Status strip */}
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="rounded bg-[var(--warn)] px-2 py-1 font-bold text-black">PAPER TRADING · VIRTUAL MONEY</span>
          <span className="rounded border border-[var(--border)] px-2 py-1">
            NSE {d ? (d.marketOpen ? "● OPEN (9:15–15:30 IST)" : "○ CLOSED") : "…"}
          </span>
          {d?.priceDate && (
            <span className="text-[var(--dim)]">
              prices: <strong className="text-[var(--text)]">{fmtPriceDate(d.priceDate)} close</strong>
              {d.marketOpen ? " (live session, delayed feed)" : " (last trading day)"}
              {d.fetchedAt && <> · data fetched {fmtFetched(d.fetchedAt)}</>}
            </span>
          )}
          <button type="button" aria-label="Refresh market data" disabled={refresh.isPending}
            onClick={() => refresh.mutate()}
            className="ml-auto rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-semibold disabled:opacity-50">
            {refresh.isPending ? "Refreshing…" : "↻ Refresh"}
          </button>
        </div>

        {dash.isPending && <p className="py-16 text-center font-mono text-sm text-[var(--dim)]">Scanning the full NSE stock universe… first load can take a few seconds.</p>}
        {dash.error && (
          <div className="mt-6 rounded-[var(--radius)] border border-[var(--down)] p-4">
            <p className="font-semibold">Could not load the desk.</p>
            <p className="text-sm text-[var(--dim)]">{dash.error instanceof Error ? dash.error.message : "Unknown error"}</p>
            <button type="button" onClick={() => dash.refetch()} className="mt-3 rounded bg-[var(--accent)] px-4 py-2 font-semibold text-[var(--on-accent)]">Retry</button>
          </div>
        )}

        {d && (
          <>
            {/* Hero: equity */}
            <section aria-label="Paper portfolio value" className="mt-4 border-y-2 border-[var(--text)] py-4">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--dim)]">Paper equity · started {inr(d.settings.initialCapital)} virtual</p>
              <p className="mt-0.5 text-xs text-[var(--dim)]">{inr(d.settings.initialCapital)} is just the simulation setting so position sizing behaves realistically — reset to ₹1,000 (or any amount) anytime in Risk &amp; Learn to feel how charges hit a tiny account.</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className="font-mono text-4xl font-bold sm:text-5xl">{inr(d.equity)}</span>
                <span className={`font-mono text-lg font-semibold ${cls(d.totalPnl)}`}>{d.totalPnl >= 0 ? "+" : "−"}{inr(Math.abs(d.totalPnl)).slice(0)} ({pct(d.totalPnlPct)})</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 font-mono text-sm sm:grid-cols-4">
                <div><p className="text-xs text-[var(--dim)]">CASH</p><p className="font-semibold">{inr(d.settings.cash)}</p></div>
                <div><p className="text-xs text-[var(--dim)]">IN STOCKS</p><p className="font-semibold">{inr(d.holdingsValue)}</p></div>
                <div><p className="text-xs text-[var(--dim)]">REALISED P&L</p><p className={`font-semibold ${cls(d.realizedPnl)}`}>{inr(d.realizedPnl)}</p></div>
                <div><p className="text-xs text-[var(--dim)]">WIN RATE</p><p className="font-semibold">{d.closedTrades ? `${d.winRate.toFixed(0)}% (${d.closedTrades} closed)` : "no closed trades"}</p></div>
              </div>
              {d.equityCurve.length >= 2 ? (
                <div className="mt-3 h-36" aria-label="Equity curve chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={d.equityCurve.map((p) => ({ t: new Date(p.t).toLocaleDateString("en-IN", { day: "numeric", month: "short" }), equity: p.equity }))}>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                      <XAxis dataKey="t" tick={{ fontSize: 11, fill: "var(--dim)" }} />
                      <YAxis domain={[(dataMin: number) => Math.floor(dataMin * 0.995), (dataMax: number) => Math.ceil(dataMax * 1.005)]} tickCount={4} allowDecimals={false} tick={{ fontSize: 11, fill: "var(--dim)" }} tickFormatter={(v: number) => `₹${(v / 1000).toFixed(1)}k`} width={60} />
                      <Tooltip formatter={(v) => [inr(Number(v)), "Equity"]} />
                      <Area type="monotone" dataKey="equity" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.18} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="mt-3 text-sm text-[var(--dim)]">Equity curve will draw itself as snapshots build up — every refresh, trade and algo run adds a point.</p>
              )}
              <p className="mt-2 font-mono text-xs text-[var(--dim)]">
                Regime: <strong className="text-[var(--text)]">{d.regime.label}</strong> · risk scalar {d.regime.exposureScalar}× · breadth {d.regime.breadthPct ?? "—"}% above 200DMA · vol {d.regime.vol20AnnPct ?? "—"}%<br />
                Scanning <strong className="text-[var(--text)]">{d.universeCount} stocks</strong> · breadth: <span className="text-[var(--up)]">{d.breadth.buy} BUY</span> · {d.breadth.watch} WATCH · {d.breadth.hold} HOLD · {d.breadth.avoid} AVOID · <span className="text-[var(--down)]">{d.breadth.sell} SELL</span>
              </p>
            </section>

            {notice && <p role="status" className="mt-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-3 text-sm">{notice}</p>}

            {/* Tabs */}
            <nav aria-label="Sections" className="sticky top-0 z-10 -mx-4 mt-4 flex flex-wrap gap-1 bg-[var(--bg)] px-4 py-2">
              {([["desk", "Algo Desk"], ["quant", "🏦 Quant Risk"], ["fiveday", "⏱ 5-Day / 1-Month Test"], ["alt", "🇮🇳 Alt-Data Index"], ["signals", "All Stocks"], ["lab", "Hypothesis Lab"], ["backtest", "Backtest"], ["journal", "Journal"], ["risk", "Risk & Learn"]] as [Tab, string][]).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}
                  className={`shrink-0 rounded-full px-4 py-2 font-mono text-sm font-semibold ${tab === id ? "bg-[var(--text)] text-[var(--bg)]" : "border border-[var(--border)] bg-[var(--surface)]"}`}>
                  {label}
                </button>
              ))}
            </nav>

            {tab === "quant" && <Quant d={d} onErr={onErr} />}
            {tab === "desk" && <Desk d={d} runAlgo={runAlgo} setNotice={setNotice} invalidate={invalidate} onErr={onErr} goSignals={() => setTab("signals")} />}
            {tab === "fiveday" && <FiveDayTest />}
            {tab === "alt" && <AltData setNotice={setNotice} invalidate={invalidate} onErr={onErr} />}
            {tab === "signals" && <Signals d={d} selected={selected} setSelected={setSelected} setNotice={setNotice} invalidate={invalidate} onErr={onErr} />}
            {tab === "lab" && <Lab onErr={onErr} />}
            {tab === "backtest" && <Backtest d={d} onErr={onErr} />}
            {tab === "journal" && <Journal d={d} />}
            {tab === "risk" && <Risk d={d} setNotice={setNotice} invalidate={invalidate} onErr={onErr} />}

            <footer className="mt-10 border-t border-[var(--border)] pt-4 text-xs leading-relaxed text-[var(--dim)]">
              <p><strong className="text-[var(--text)]">Honest note:</strong> this is a paper-trading simulator. No real money moves, no broker is connected, and nothing here is investment advice or a promise of profit. Most retail traders and most algo strategies lose money after costs — that is exactly why we test with virtual money first. Prices come from Muse's finance data feed (delayed, not a broker tick feed); the header always shows which trading day's close you are looking at and when the data was fetched. Investments in securities markets are subject to market risks.</p>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}

function Desk({ d, runAlgo, setNotice, invalidate, onErr, goSignals }: {
  d: Dash; runAlgo: ReturnType<typeof useMutation<{ actions: string[] }, unknown, void>>;
  setNotice: (s: string) => void; invalidate: () => void; onErr: (e: unknown) => void; goSignals: () => void;
}) {
  const sellAll = useMutation({
    mutationFn: (h: Dash["holdings"][number]) => api.placePaperOrder({ symbol: h.symbol, side: "SELL", qty: h.qty }),
    onSuccess: (r) => { setNotice(r.message); invalidate(); }, onError: onErr,
  });
  const strat = STRATEGIES.find((s) => s.id === d.settings.strategy);
  const topBuys = [...d.quotes].filter((q) => q.price != null).sort((a, b) => b.score - a.score).slice(0, 6);
  const gainers = [...d.quotes].filter((q) => q.changePct != null).sort((a, b) => (b.changePct ?? 0) - (a.changePct ?? 0)).slice(0, 5);
  const losers = [...d.quotes].filter((q) => q.changePct != null).sort((a, b) => (a.changePct ?? 0) - (b.changePct ?? 0)).slice(0, 5);
  return (
    <div className="mt-2 space-y-6">
      <section aria-label="Algo control" className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-mono text-lg font-bold">🤖 Algo: {strat?.name ?? d.settings.strategy}</h2>
          <span className={`rounded px-2 py-0.5 font-mono text-xs font-bold ${d.settings.killSwitch ? "bg-[var(--down)] text-white" : d.settings.algoEnabled ? "bg-[var(--up)] text-black" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
            {d.settings.killSwitch ? "KILL SWITCH ON" : d.settings.algoEnabled ? "AUTO: ON (weekdays after close)" : "AUTO: OFF"}
          </span>
        </div>
        <p className="mt-1 text-sm text-[var(--dim)]">{strat?.desc}</p>
        <p className="mt-2 font-mono text-xs text-[var(--dim)]">
          Rules: max {d.settings.maxPositions} positions · {Math.min(d.settings.positionSizePct, d.settings.maxPositionPct)}% of equity each · stop-loss {d.settings.stopLossPct}% · take-profit {d.settings.takeProfitPct}% · daily loss limit {d.settings.dailyLossLimitPct}%
        </p>
        <button type="button" disabled={runAlgo.isPending || d.settings.killSwitch} onClick={() => runAlgo.mutate()}
          className="mt-3 w-full rounded bg-[var(--accent)] px-4 py-3 font-mono text-base font-bold text-[var(--on-accent)] disabled:opacity-50 sm:w-auto">
          {runAlgo.isPending ? "Algo is scanning the full universe…" : "▶ Run algo now (paper)"}
        </button>
        {d.settings.killSwitch && <p className="mt-2 text-sm text-[var(--down)]">Kill switch is on — turn it off in Risk &amp; Learn to run the algo.</p>}
        {d.logs[0] && <p className="mt-3 border-t border-[var(--border)] pt-3 text-sm"><span className="font-mono text-xs text-[var(--dim)]">LAST LOG · {new Date(d.logs[0].createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span><br />{d.logs[0].message}</p>}
      </section>

      <section aria-label="Holdings">
        <h2 className="font-mono text-lg font-bold">Holdings ({d.holdings.length})</h2>
        {d.holdings.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--dim)]">Nothing held yet. Run the algo, or pick any stock yourself in <button type="button" onClick={goSignals} className="font-semibold text-[var(--accent)] underline">All Stocks</button>. Cash sitting idle is fine — forcing trades is how accounts die.</p>
        ) : (
          <ul className="mt-2 divide-y divide-[var(--border)] rounded-[var(--radius)] bg-[var(--surface)]">
            {d.holdings.map((h) => (
              <li key={h.symbol} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-mono font-bold">{h.label} <span className="text-xs font-normal text-[var(--dim)]">× {h.qty} · {h.source}</span></p>
                  <p className="font-mono text-xs text-[var(--dim)]">avg {inr2(h.avgPrice)} → {h.price != null ? inr2(h.price) : "—"}</p>
                </div>
                <div className="text-right font-mono">
                  <p className="font-semibold">{inr(h.value)}</p>
                  <p className={`text-xs ${cls(h.pnl)}`}>{h.pnl >= 0 ? "+" : "−"}{inr(Math.abs(h.pnl))} ({pct(h.pnlPct)})</p>
                </div>
                <button type="button" aria-label={`Sell all ${h.label}`} disabled={sellAll.isPending} onClick={() => sellAll.mutate(h)}
                  className="rounded border border-[var(--down)] px-3 py-2 font-mono text-sm font-bold text-[var(--down)] disabled:opacity-50">Sell</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Top signals">
        <h2 className="font-mono text-lg font-bold">🎯 Top opportunities — strongest of {d.universeCount} scanned</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">Businessman rule: scan everything, trade only the best-ranked. The algo buys from this end of the list (liquid names only, max 2 per sector) — never chase the bottom.</p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {topBuys.map((q) => (
            <button key={q.symbol} type="button" onClick={goSignals} aria-label={`View ${q.label} signal`}
              className="rounded-[var(--radius)] bg-[var(--surface)] p-4 text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold">{q.label}</span>
                <span className={`rounded px-2 py-0.5 font-mono text-xs font-bold ${signalStyle(q.signal)}`}>{q.signal} {q.score > 0 ? "+" : ""}{q.score}</span>
              </div>
              <p className="mt-1 font-mono text-sm">{q.price != null ? inr2(q.price) : "—"} <span className={cls(q.changePct)}>{pct(q.changePct)}</span></p>
              <p className="mt-1 text-xs text-[var(--dim)]">{q.sector} · {mcapFmt(q.marketCap)} · {q.reasons[0] ?? ""}</p>
            </button>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {([["▲ Top gainers (last close)", gainers], ["▼ Top losers (last close)", losers]] as const).map(([title, list]) => (
            <div key={title} className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
              <h3 className="font-mono text-sm font-bold">{title}</h3>
              <ul className="mt-2 space-y-1 font-mono text-sm">
                {list.map((q) => (
                  <li key={q.symbol} className="flex items-baseline gap-2">
                    <span className="font-semibold">{q.label}</span>
                    <span className="text-xs text-[var(--dim)]">{q.sector}</span>
                    <span className={`ml-auto font-bold ${cls(q.changePct)}`}>{pct(q.changePct)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function FiveDayTest() {
  const [capital, setCapital] = useState(100000);
  const [days, setDays] = useState(22);
  const test = useQuery({ queryKey: ["fiveday", capital, days], queryFn: () => api.runFiveDayTest({ capital, days }) });
  const r = test.data;
  const stratName = STRATEGIES.find((s) => s.id === r?.strategy)?.name ?? r?.strategy ?? "";
  const periodLabel = days === 5 ? "5 trading days" : "1 month (22 trading days)";
  return (
    <div className="mt-2 space-y-5">
      <section aria-label="Walk-forward profit test" className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-mono text-lg font-bold">Last {periodLabel} — could the algo have made profit?</h2>
          <span className="rounded bg-[var(--warn)] px-2 py-0.5 font-mono text-xs font-bold text-black">NO HINDSIGHT</span>
        </div>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Walk-forward replay, as if this platform had been built at the start of the window and run every day after
          close: start in cash, then at each close the algo decides using only data available up to that moment —
          exactly as it would have run live. It scans the full universe, buys only top-ranked liquid signals within
          your risk rules, pays charges + slippage, and liquidates at the final close so the result is booked, not
          floating. Your paper portfolio is not touched.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Test period">
          <span className="font-mono text-xs text-[var(--dim)]">PERIOD</span>
          {([[5, "Last 5 days"], [22, "Last 1 month"]] as [number, string][]).map(([d, label]) => (
            <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)}
              className={`rounded-full px-4 py-2 font-mono text-sm font-bold ${days === d ? "bg-[var(--text)] text-[var(--bg)]" : "border border-[var(--border)]"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Test capital">
          <span className="font-mono text-xs text-[var(--dim)]">CAPITAL</span>
          {[1000, 10000, 100000].map((c) => (
            <button key={c} type="button" aria-pressed={capital === c} onClick={() => setCapital(c)}
              className={`rounded-full px-4 py-2 font-mono text-sm font-bold ${capital === c ? "bg-[var(--text)] text-[var(--bg)]" : "border border-[var(--border)]"}`}>
              {inr(c)}
            </button>
          ))}
          <button type="button" disabled={test.isFetching} onClick={() => test.refetch()}
            className="rounded border border-[var(--border)] px-4 py-2 font-mono text-sm font-semibold disabled:opacity-50">
            {test.isFetching ? "Replaying…" : "↻ Re-run"}
          </button>
        </div>
        {test.isPending && <p className="py-8 text-center font-mono text-sm text-[var(--dim)]">Replaying the last {periodLabel} across the full universe, day by day…</p>}
        {test.error && <p role="alert" className="mt-3 text-sm text-[var(--down)]">{test.error instanceof Error ? test.error.message : "Test failed. Try again."}</p>}
        {r && !r.ok && <p className="mt-3 text-sm text-[var(--down)]">{r.message}</p>}
        {r?.ok && (
          <>
            <p className="mt-4 font-mono text-xs uppercase tracking-widest text-[var(--dim)]">
              {stratName} · {fmtPriceDate(r.windowDates[0])} → {fmtPriceDate(r.endDate)} · started {inr(r.capital)} cash at {fmtPriceDate(r.startDate)} close · {r.stocksScanned} stocks scanned
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className={`font-mono text-4xl font-bold sm:text-5xl ${cls(r.pnl)}`}>
                {r.pnl >= 0 ? "+" : "−"}{inr(Math.abs(r.pnl))}
              </span>
              <span className={`font-mono text-lg font-semibold ${cls(r.pnl)}`}>({pct(r.pnlPct)}) booked</span>
              <span className="font-mono text-sm text-[var(--dim)]">final {inr(r.finalEquity)} · costs {inr(r.totalCharges)}</span>
            </div>
            <p className="mt-3 text-base font-semibold leading-relaxed">{r.verdict}</p>
            {r.daily.length > 1 && (() => {
              const pts = [r.capital, ...r.daily.map((x) => x.equity)];
              const min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1;
              const line = pts.map((v, i) => `${(i / (pts.length - 1)) * 100},${36 - ((v - min) / span) * 32}`).join(" ");
              return (
                <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="mt-3 h-24 w-full" role="img"
                  aria-label={`Equity curve over the last ${periodLabel}: started ${inr(r.capital)}, ended ${inr(r.finalEquity)}`}>
                  <polyline points={line} fill="none" strokeWidth="1.6" vectorEffect="non-scaling-stroke"
                    className={r.pnl >= 0 ? "stroke-[var(--up)]" : "stroke-[var(--down)]"} />
                </svg>
              );
            })()}
            <div className="mt-3 grid grid-cols-2 gap-3 font-mono text-sm sm:grid-cols-4">
              <div><p className="text-xs text-[var(--dim)]">AVG STOCK (SAME PERIOD)</p><p className={`font-semibold ${cls(r.universeAvgPct)}`}>{pct(r.universeAvgPct)}</p></div>
              <div><p className="text-xs text-[var(--dim)]">MEDIAN STOCK</p><p className={`font-semibold ${cls(r.universeMedianPct)}`}>{pct(r.universeMedianPct)}</p></div>
              <div><p className="text-xs text-[var(--dim)]">STOCKS THAT ROSE</p><p className="font-semibold">{r.universeUpPct.toFixed(0)}%</p></div>
              <div><p className="text-xs text-[var(--dim)]">CLOSED TRADES</p><p className="font-semibold">{r.closedTrades} ({r.wins} winners)</p></div>
              <div><p className="text-xs text-[var(--dim)]">MAX DRAWDOWN (WORST DIP)</p><p className="font-semibold text-[var(--down)]">−{r.maxDrawdownPct.toFixed(2)}%</p></div>
              <div><p className="text-xs text-[var(--dim)]">BEST DAY</p><p className={`font-semibold ${cls(r.bestDay.pnl)}`}>{r.bestDay.pnl >= 0 ? "+" : "−"}{inr(Math.abs(r.bestDay.pnl))} <span className="text-xs text-[var(--dim)]">{fmtPriceDate(r.bestDay.date)}</span></p></div>
              <div><p className="text-xs text-[var(--dim)]">WORST DAY</p><p className={`font-semibold ${cls(r.worstDay.pnl)}`}>{r.worstDay.pnl >= 0 ? "+" : "−"}{inr(Math.abs(r.worstDay.pnl))} <span className="text-xs text-[var(--dim)]">{fmtPriceDate(r.worstDay.date)}</span></p></div>
              <div><p className="text-xs text-[var(--dim)]">TOTAL COSTS PAID</p><p className="font-semibold">{inr(r.totalCharges)}</p></div>
              <div><p className="text-xs text-[var(--dim)]">TURNOVER / COST DRAG</p><p className="font-semibold">{r.turnoverPct}% · {r.costDragBps}bp</p></div>
              <div><p className="text-xs text-[var(--dim)]">CIRCUIT NO-FILLS</p><p className="font-semibold">{r.noFills}</p></div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">{r.message}</p>
          </>
        )}
      </section>

      {r?.ok && (
        <>
          <section aria-label="Day by day equity" className="overflow-hidden rounded-[var(--radius)] bg-[var(--surface)]">
            <h3 className="p-3 font-mono font-bold">Day by day</h3>
            <ul className="divide-y divide-[var(--border)]">
              {r.daily.map((day) => (
                <li key={day.date} className="p-3">
                  <div className="flex flex-wrap items-baseline gap-x-3 font-mono">
                    <span className="font-bold">{fmtPriceDate(day.date)}</span>
                    <span>{inr(day.equity)}</span>
                    <span className={`font-bold ${cls(day.dayPnl)}`}>{day.dayPnl >= 0 ? "+" : "−"}{inr(Math.abs(day.dayPnl))}</span>
                    <span className="ml-auto text-xs text-[var(--dim)]">{day.holdings} holding{day.holdings === 1 ? "" : "s"}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--dim)]">{day.note}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-label="Test trades" className="overflow-hidden rounded-[var(--radius)] bg-[var(--surface)]">
            <h3 className="p-3 font-mono font-bold">Every trade the algo would have taken ({r.trades.length})</h3>
            {r.trades.length === 0 ? (
              <p className="p-3 text-sm text-[var(--dim)]">No trades triggered — the algo stayed in cash the whole window. Not trading is also a decision.</p>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {r.trades.map((t, i) => (
                  <li key={`${t.date}-${t.symbol}-${t.side}-${i}`} className="p-3">
                    <div className="flex flex-wrap items-baseline gap-x-2 font-mono">
                      <span className={`font-bold ${t.side === "BUY" ? "text-[var(--up)]" : "text-[var(--down)]"}`}>{t.side}</span>
                      <span className="font-bold">{t.label} × {t.qty}</span>
                      <span>@ {inr2(t.price)}</span>
                      <span className="text-xs text-[var(--dim)]">{fmtPriceDate(t.date)} · {t.sector}</span>
                      {t.pnl != null && <span className={`ml-auto font-bold ${cls(t.pnl)}`}>{t.pnl >= 0 ? "+" : "−"}{inr(Math.abs(t.pnl))}</span>}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--dim)]">charges {inr2(t.charges)} · {t.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="All strategies comparison" className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
            <h3 className="font-mono font-bold">Same {periodLabel}, all four strategies</h3>
            <p className="mt-1 text-xs text-[var(--dim)]">For reference only. Picking whichever strategy won <em>after</em> seeing this period is hindsight — that is how backtests lie. The headline above uses your selected strategy ({stratName}).</p>
            <ul className="mt-2 divide-y divide-[var(--border)] font-mono text-sm">
              {r.strategyComparison.map((sc) => (
                <li key={sc.strategy} className="flex flex-wrap items-baseline gap-x-3 py-2">
                  <span className="font-bold">{STRATEGIES.find((s) => s.id === sc.strategy)?.name ?? sc.strategy}</span>
                  {sc.strategy === r.strategy && <span className="rounded bg-[var(--surface2)] px-1.5 py-0.5 text-[10px] font-bold">SELECTED</span>}
                  <span className="text-xs text-[var(--dim)]">{sc.trades} trades</span>
                  <span className={`ml-auto font-bold ${cls(sc.pnl)}`}>{sc.pnl >= 0 ? "+" : "−"}{inr(Math.abs(sc.pnl))} ({pct(sc.pnlPct)})</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-[var(--radius)] border border-[var(--border)] p-4 text-sm leading-relaxed">
            <h3 className="font-mono font-bold">How to read this honestly</h3>
            <ul className="mt-1 list-inside list-disc text-[var(--dim)]">
              <li>Profit or loss, even 1 month is too short to prove an edge — judge over 3+ months of paper trading and 100+ trades.</li>
              <li>Fills are assumed at the close price the signal was computed on (same as this desk&apos;s after-close runs). Real fills would slip a little more, and real taxes would take a further bite.</li>
              <li>The scan list is today&apos;s liquid universe. A stock that crashed out of it during the window would be missing — a mild survivorship bias that flatters results slightly.</li>
              <li>Beating the average stock in a falling market still loses money. Capital protection and profit are different jobs.</li>
              <li>Change the strategy or risk limits in Risk &amp; Learn and re-run — but remember, tuning on this same window is overfitting.</li>
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function Signals({ d, selected, setSelected, setNotice, invalidate, onErr }: {
  d: Dash; selected: string; setSelected: (s: string) => void;
  setNotice: (s: string) => void; invalidate: () => void; onErr: (e: unknown) => void;
}) {
  const [qty, setQty] = useState("10");
  const [filter, setFilter] = useState("");
  const [sector, setSector] = useState("All sectors");
  const [signal, setSignal] = useState("All signals");
  const [sort, setSort] = useState<"score" | "gainers" | "losers" | "momentum" | "mcap" | "name">("score");
  const [addQuery, setAddQuery] = useState("");
  const [addError, setAddError] = useState("");

  const sectors = useMemo(() => ["All sectors", ...Array.from(new Set(d.quotes.map((q) => q.sector)))], [d.quotes]);
  const quotes = useMemo(() => {
    const f = filter.trim().toLowerCase();
    const list = d.quotes.filter((q) =>
      (sector === "All sectors" || q.sector === sector) &&
      (signal === "All signals" || q.signal === signal) &&
      (!f || q.label.toLowerCase().includes(f) || q.name.toLowerCase().includes(f) || q.symbol.toLowerCase().includes(f)));
    const by = {
      score: (a: Quote, b: Quote) => b.score - a.score,
      gainers: (a: Quote, b: Quote) => (b.changePct ?? -999) - (a.changePct ?? -999),
      losers: (a: Quote, b: Quote) => (a.changePct ?? 999) - (b.changePct ?? 999),
      momentum: (a: Quote, b: Quote) => (b.momentum20 ?? -999) - (a.momentum20 ?? -999),
      mcap: (a: Quote, b: Quote) => (b.marketCap ?? 0) - (a.marketCap ?? 0),
      name: (a: Quote, b: Quote) => a.label.localeCompare(b.label),
    }[sort];
    return [...list].sort(by);
  }, [d.quotes, filter, sector, signal, sort]);

  const stock = useQuery({ queryKey: ["stock", selected], queryFn: () => api.getStock({ symbol: selected }) });
  const order = useMutation({
    mutationFn: (side: "BUY" | "SELL") => api.placePaperOrder({ symbol: selected, side, qty: Math.max(1, Math.floor(Number(qty) || 0)) }),
    onSuccess: (r) => { setNotice(r.message); invalidate(); }, onError: onErr,
  });
  const addStock = useMutation({
    mutationFn: () => api.addStock({ query: addQuery.trim() }),
    onSuccess: (r) => {
      if (r.ok && r.symbol) { setSelected(r.symbol); setAddQuery(""); setAddError(""); setFilter(""); setSector("All sectors"); setSignal("All signals"); }
      else setAddError(r.message);
      setNotice(r.message); invalidate();
    },
    onError: onErr,
  });
  const removeStock = useMutation({
    mutationFn: (symbol: string) => api.removeStock({ symbol }),
    onSuccess: (r) => { setNotice(r.message); invalidate(); }, onError: onErr,
  });
  const submitAdd = () => {
    if (!addQuery.trim()) { setAddError("Type an NSE symbol or company name first — e.g. DMART, PAYTM, Mahindra."); return; }
    setAddError(""); addStock.mutate();
  };
  const sel = d.quotes.find((q) => q.symbol === selected);
  const qtyNum = Math.max(0, Math.floor(Number(qty) || 0));
  const rangePos = sel && sel.price != null && sel.week52High != null && sel.week52Low != null && sel.week52High > sel.week52Low
    ? Math.round(((sel.price - sel.week52Low) / (sel.week52High - sel.week52Low)) * 100) : null;

  const selectCls = "rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-2 font-mono text-sm text-[var(--text)]";
  return (
    <div className="mt-2 space-y-5">
      <section aria-label="Add any stock" className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <h2 className="font-mono text-lg font-bold">All stocks — {d.universeCount} scanned, any listing addable</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          The scan covers {d.universeCount} liquid NSE stocks across every sector. Jo stock sahi lage, usi me trade karo:
          search any other listed stock by NSE symbol or name and it joins the universe with signals, chart and paper trading.
          (NSE has ~2,000 listings; most are illiquid penny names where charges eat the edge — those we add only when you ask.)
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input {...FIELDS.addStock.query} aria-label="Search stock to add by symbol or company name" value={addQuery}
            onChange={(e) => setAddQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") submitAdd(); }}
            placeholder="e.g. DMART, PAYTM, IRCTC, Mahindra, Zomato…"
            className="min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-base text-[var(--text)]" />
          <button type="button" disabled={addStock.isPending} onClick={submitAdd}
            className="rounded bg-[var(--accent)] px-5 py-2 font-mono font-bold text-[var(--on-accent)] disabled:opacity-50">
            {addStock.isPending ? "Searching…" : "+ Add stock"}
          </button>
        </div>
        {addError && <p role="alert" className="mt-2 text-sm text-[var(--down)]">{addError}</p>}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Filter stocks by name or symbol" value={filter} onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter this list…"
          className="min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-sm text-[var(--text)]" />
        <select aria-label="Filter by sector" value={sector} onChange={(e) => setSector(e.target.value)} className={selectCls}>
          {sectors.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Filter by signal" value={signal} onChange={(e) => setSignal(e.target.value)} className={selectCls}>
          {["All signals", "BUY", "WATCH", "HOLD", "AVOID", "SELL"].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Sort stocks" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={selectCls}>
          <option value="score">Sort: signal score</option>
          <option value="gainers">Sort: top gainers</option>
          <option value="losers">Sort: top losers</option>
          <option value="momentum">Sort: 20d momentum</option>
          <option value="mcap">Sort: market cap</option>
          <option value="name">Sort: name</option>
        </select>
      </div>
      <p className="font-mono text-xs text-[var(--dim)]">
        Showing {quotes.length} of {d.universeCount} stocks · prices are the {fmtPriceDate(d.priceDate)} close{d.marketOpen ? " (session live, feed delayed)" : " (market closed)"}
      </p>

      {quotes.length === 0 ? (
        <p className="rounded-[var(--radius)] bg-[var(--surface)] p-4 text-sm text-[var(--dim)]">No stocks match these filters. Clear the filter, or add the stock with the search above.</p>
      ) : (
        <ul className="divide-y divide-[var(--border)] rounded-[var(--radius)] bg-[var(--surface)]">
          {quotes.map((q: Quote) => (
            <li key={q.symbol}>
              <button type="button" onClick={() => setSelected(q.symbol)} aria-label={`Select ${q.label}`}
                className={`flex w-full items-center gap-3 p-3 text-left ${selected === q.symbol ? "bg-[var(--surface2)]" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono font-bold">{q.label}{q.custom && <span className="ml-2 rounded bg-[var(--warn)] px-1.5 py-0.5 text-[10px] font-bold text-black">ADDED BY YOU</span>}</p>
                  <p className="truncate font-mono text-xs text-[var(--dim)]">{q.sector} · {mcapFmt(q.marketCap)} · RSI {q.rsi14?.toFixed(0) ?? "—"} · 20d {pct(q.momentum20)}</p>
                </div>
                <span className="hidden sm:block"><Spark data={q.spark} up={(q.spark.at(-1) ?? 0) >= (q.spark[0] ?? 0)} /></span>
                <div className="w-24 text-right font-mono">
                  <p className="font-semibold">{q.price != null ? inr2(q.price) : "—"}</p>
                  <p className={`text-xs ${cls(q.changePct)}`}>{pct(q.changePct)}</p>
                </div>
                <span className={`w-[76px] shrink-0 rounded px-1 py-1 text-center font-mono text-xs font-bold ${signalStyle(q.signal)}`}>{q.signal}<br />{q.score > 0 ? "+" : ""}{q.score}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {sel && (
        <section aria-label={`${sel.label} detail`} className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h3 className="font-mono text-xl font-bold">{sel.label}</h3>
            <span className="text-sm text-[var(--dim)]">{sel.name} · {sel.symbol.replace(/\.(NS|BO)$/, "")} · {sel.sector}</span>
            <span className={`rounded px-2 py-0.5 font-mono text-xs font-bold ${signalStyle(sel.signal)}`}>{sel.signal} {sel.score > 0 ? "+" : ""}{sel.score}</span>
            {sel.custom && (
              <button type="button" aria-label={`Remove ${sel.label} from added stocks`} disabled={removeStock.isPending}
                onClick={() => removeStock.mutate(sel.symbol)}
                className="ml-auto rounded border border-[var(--down)] px-3 py-1 font-mono text-xs font-bold text-[var(--down)] disabled:opacity-50">
                Remove
              </button>
            )}
          </div>
          <p className="mt-1 font-mono text-sm">
            {sel.price != null ? inr2(sel.price) : "—"} <span className={cls(sel.changePct)}>{pct(sel.changePct)}</span>
            <span className="text-[var(--dim)]"> · {fmtPriceDate(sel.priceDate)} close · mcap {mcapFmt(sel.marketCap)}
            {sel.avgTradedValueCr != null && <> · avg traded ₹{sel.avgTradedValueCr.toLocaleString("en-IN")} cr/day</>}</span>
          </p>
          {rangePos != null && sel.week52Low != null && sel.week52High != null && (
            <div className="mt-2">
              <div className="flex justify-between font-mono text-xs text-[var(--dim)]">
                <span>52w low {inr(sel.week52Low)}</span><span>{rangePos}% of range</span><span>52w high {inr(sel.week52High)}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--surface2)]" role="img" aria-label={`${sel.label} is at ${rangePos} percent of its 52 week range`}>
                <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.max(2, Math.min(100, rangePos))}%` }} />
              </div>
            </div>
          )}
          <ul className="mt-2 list-inside list-disc text-sm text-[var(--dim)]">
            {sel.reasons.map((r) => <li key={r}>{r}</li>)}
          </ul>
          {stock.isPending && <p className="py-6 text-center font-mono text-sm text-[var(--dim)]">Loading chart…</p>}
          {stock.data && stock.data.series.length > 1 && (
            <div className="mt-3 h-56" aria-label={`${sel.label} price chart with moving averages`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stock.data.series}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--dim)" }} minTickGap={40} />
                  <YAxis domain={["auto", "auto"]} tick={{ fontSize: 11, fill: "var(--dim)" }} tickFormatter={(v: number) => `₹${Math.round(v)}`} width={56} />
                  <Tooltip formatter={(v, name) => [v == null ? "—" : inr2(Number(v)), name]} />
                  <Legend />
                  <Line type="monotone" dataKey="close" name="Close" stroke="var(--text)" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="sma20" name="20-day avg" stroke="var(--accent)" dot={false} strokeWidth={1.5} />
                  <Line type="monotone" dataKey="sma50" name="50-day avg" stroke="var(--warn)" dot={false} strokeWidth={1.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-end gap-2">
            <label className="font-mono text-xs text-[var(--dim)]">
              QTY (shares)
              <input aria-label="Quantity in shares" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^0-9]/g, ""))}
                className="mt-1 block w-28 rounded border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-base text-[var(--text)]" />
            </label>
            <p className="pb-2 font-mono text-sm text-[var(--dim)]">≈ {sel.price != null ? inr(qtyNum * sel.price) : "—"} + charges</p>
            <div className="ml-auto flex gap-2">
              <button type="button" disabled={order.isPending || qtyNum < 1} onClick={() => order.mutate("BUY")}
                className="rounded bg-[var(--up)] px-5 py-2 font-mono font-bold text-black disabled:opacity-50">Paper Buy</button>
              <button type="button" disabled={order.isPending || qtyNum < 1} onClick={() => order.mutate("SELL")}
                className="rounded bg-[var(--down)] px-5 py-2 font-mono font-bold text-white disabled:opacity-50">Paper Sell</button>
            </div>
          </div>
          <p className="mt-2 text-xs text-[var(--dim)]">Fills at the {fmtPriceDate(sel.priceDate)} close shown above, with itemised delivery charges (STT, stamp, exchange, SEBI, GST, DP on sells) plus spread/impact slippage for this stock's liquidity. Real fills would differ — slippage is real.</p>
        </section>
      )}
    </div>
  );
}

function AltData({ setNotice, invalidate, onErr }: { setNotice: (s: string) => void; invalidate: () => void; onErr: (e: unknown) => void }) {
  const alt = useQuery({ queryKey: ["altdata"], queryFn: () => api.getAltData({}) });
  const scan = useMutation({
    mutationFn: () => api.runAltDataScan({}),
    onSuccess: (r) => { setNotice(r.message); alt.refetch(); invalidate(); }, onError: onErr,
  });
  const paperTest = useMutation({
    mutationFn: (symbol: string) => api.paperTestAltSignal({ symbol }),
    onSuccess: (r) => { setNotice(r.message); invalidate(); }, onError: onErr,
  });
  const d = alt.data;
  return (
    <div className="mt-2 space-y-5">
      <section className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-mono text-lg font-bold">🇮🇳 Bharat Demand Index</h2>
          <span className="rounded bg-[var(--warn)] px-2 py-0.5 font-mono text-xs font-bold text-black">EXPERIMENTAL · NOVEL</span>
        </div>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Everyone watches price charts. This watches India itself: hiring &amp; job postings, bank credit, festival footfall and local offers,
          Hinglish app-review chatter, auto bookings, weather &amp; capex — public signals combined into a sector demand score, then crossed
          with price momentum. When demand is strong but price lags, that divergence is a paper-test candidate. Legal public data only:
          search snippets of public pages, no login scraping, no personal data, no terms violations. No profit is guaranteed — most such
          experiments fail, which is why every test here is paper.
        </p>
        <button type="button" disabled={scan.isPending} onClick={() => scan.mutate()}
          className="mt-3 rounded bg-[var(--accent)] px-5 py-3 font-mono font-bold text-[var(--on-accent)] disabled:opacity-50">
          {scan.isPending ? "Scanning 6 public signals across India…" : d?.scan ? "↻ Re-scan public signals" : "▶ Run first demand scan"}
        </button>
        {alt.isPending && <p className="mt-3 font-mono text-sm text-[var(--dim)]">Loading index…</p>}
        {d?.scan && (
          <p className="mt-3 text-sm">
            <span className="font-mono text-xs text-[var(--dim)]">LAST SCAN {new Date(d.scan.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
            <br />{d.scan.summary}
          </p>
        )}
      </section>

      {d?.sectors.map((sec) => (
        <article key={sec.id} className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="font-mono font-bold">{sec.name}</h3>
            <span className="text-xs text-[var(--dim)]">{sec.proxy}</span>
            <span className="ml-auto font-mono text-2xl font-bold">
              {sec.demandIndex != null ? sec.demandIndex : "—"}<span className="text-xs font-normal text-[var(--dim)]"> /100 demand</span>
            </span>
          </div>
          {sec.demandIndex != null && (
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--surface2)]" role="img" aria-label={`${sec.name} demand index ${sec.demandIndex} of 100`}>
              <div className="h-full rounded-full" style={{ width: `${sec.demandIndex}%`, background: sec.demandIndex >= 60 ? "var(--up)" : sec.demandIndex <= 40 ? "var(--down)" : "var(--warn)" }} />
            </div>
          )}
          <p className="mt-2 font-mono text-xs text-[var(--dim)]">
            alt-data {sec.altScore != null ? `${sec.altScore > 0 ? "+" : ""}${sec.altScore}` : "not scanned"} · price score {sec.priceScore > 0 ? "+" : ""}{sec.priceScore}
          </p>
          <p className="mt-1 text-sm font-semibold">{sec.divergence}</p>
          <ul className="mt-2 divide-y divide-[var(--border)]">
            {sec.stocks.map((st) => (
              <li key={st.symbol} className="flex items-center gap-2 py-2">
                <span className="font-mono font-semibold">{st.label}</span>
                <span className="font-mono text-xs text-[var(--dim)]">{st.price != null ? inr2(st.price) : "—"} · 20d {pct(st.momentum20)}</span>
                <span className={`rounded px-2 py-0.5 font-mono text-xs font-bold ${signalStyle(st.signal)}`}>{st.signal} {st.priceScore > 0 ? "+" : ""}{st.priceScore}</span>
                <button type="button" aria-label={`Paper-test ${st.label} from alt-data`} disabled={paperTest.isPending}
                  onClick={() => paperTest.mutate(st.symbol)}
                  className="ml-auto rounded border border-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold text-[var(--accent)] disabled:opacity-50">
                  Paper-test
                </button>
              </li>
            ))}
          </ul>
        </article>
      ))}

      {d?.scan && (
        <section aria-label="Signal evidence" className="space-y-3">
          <h3 className="font-mono text-lg font-bold">Signal evidence</h3>
          {d.scan.signals.map((s) => (
            <article key={s.id} className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <h4 className="font-mono font-bold">{s.label}</h4>
                <span className={`font-mono font-bold ${cls(s.score)}`}>{s.score > 0 ? "+" : ""}{s.score}</span>
                <span className="font-mono text-xs text-[var(--dim)]">confidence {s.confidence}</span>
              </div>
              <p className="mt-1 text-sm text-[var(--dim)]">{s.evidence}</p>
              {s.sources.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs">
                  {s.sources.map((src) => (
                    <li key={src.url}><a href={src.url} target="_blank" rel="noreferrer" className="text-[var(--accent)] underline">{src.title}</a></li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

function Quant({ d, onErr }: { d: Dash; onErr: (e: unknown) => void }) {
  const q = useQuery({ queryKey: ["quant"], queryFn: () => api.getQuantAnalytics({}) });
  const [capital, setCapital] = useState(100000);
  const val = useMutation({ mutationFn: () => api.runValidation({ capital }), onError: onErr, onSuccess: () => q.refetch() });
  const race = useMutation({ mutationFn: () => api.runSizingRace({ capital: 100000 }), onError: onErr, onSuccess: () => q.refetch() });
  const r = q.data;
  const v = val.data;
  // Position sizing calculator (fixed-fractional + vol target + Kelly ceiling)
  const [entry, setEntry] = useState("1000");
  const [stop, setStop] = useState("950");
  const [riskPct, setRiskPct] = useState("1");
  const [winRate, setWinRate] = useState("45");
  const [winLoss, setWinLoss] = useState("1.8");
  const e = Number(entry) || 0, st = Number(stop) || 0, rp = Number(riskPct) || 0;
  const riskPerShare = Math.abs(e - st);
  const ffQty = e > 0 && riskPerShare > 0 ? Math.floor((d.equity * rp) / 100 / riskPerShare) : 0;
  const ffValue = ffQty * e;
  const pWin = (Number(winRate) || 0) / 100, b = Number(winLoss) || 0;
  const kelly = b > 0 ? pWin - (1 - pWin) / b : 0;
  const quarterKellyPct = Math.max(0, kelly * 25);
  // India delivery cost stack (secondary Sep-Oct 2026 schedules; verify before live)
  const [tradeValue, setTradeValue] = useState("100000");
  const tv = Number(tradeValue) || 0;
  const costs = [
    ["STT (delivery, 0.1% buy + 0.1% sell)", tv * 0.002],
    ["Stamp duty (buyer, 0.015%)", tv * 0.00015],
    ["Exchange charge (₹307/crore/side)", (tv / 1e7) * 307 * 2],
    ["SEBI fee (₹10/crore/side)", (tv / 1e7) * 10 * 2],
    ["DP charge on sell (₹15.34/scrip)", 15.34],
    ["GST 18% on (exchange+SEBI; brokerage varies)", ((tv / 1e7) * 317 * 2) * 0.18],
  ] as const;
  const totalCost = costs.reduce((s, [, x]) => s + x, 0);
  const inputCls = "mt-1 block w-full rounded border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-base text-[var(--text)]";
  return (
    <div className="mt-2 space-y-5">
      <section className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-mono text-lg font-bold">🏦 Quant Risk — Aladdin-lite, retail scale</h2>
          <span className="rounded bg-[var(--warn)] px-2 py-0.5 font-mono text-xs font-bold text-black">PAPER ONLY</span>
        </div>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Professional desks do not earn daily by prediction — they survive by risk control, factor discipline and honest validation.
          This page is that machinery on your paper portfolio: regime exposure scaler, factor ranking, VaR/stress, sizing maths,
          walk-forward validation with a trial ledger, and the SEBI gate before any real money. No profit is promised; most retail
          active trading loses money after costs, and a good paper result is weak evidence of a live edge.
        </p>
        {q.isPending && <p className="py-6 text-center font-mono text-sm text-[var(--dim)]">Computing factors, VaR and stress across {d.universeCount} stocks…</p>}
        {q.error && <p role="alert" className="mt-2 text-sm text-[var(--down)]">{q.error instanceof Error ? q.error.message : "Quant analytics failed."}</p>}
        {r && (
          <>
            <div className="mt-3 grid grid-cols-2 gap-3 font-mono text-sm sm:grid-cols-4">
              <div><p className="text-xs text-[var(--dim)]">REGIME</p><p className="font-bold">{r.regime.label}</p></div>
              <div><p className="text-xs text-[var(--dim)]">RISK SCALAR (REGIME × DRAWDOWN)</p><p className="font-bold">{r.portfolio.riskScalar.toFixed(2)}×</p></div>
              <div><p className="text-xs text-[var(--dim)]">BREADTH &gt;200DMA</p><p className="font-bold">{r.regime.breadthPct ?? "—"}%</p></div>
              <div><p className="text-xs text-[var(--dim)]">UNIVERSE VOL (20D, ANN.)</p><p className="font-bold">{r.regime.vol20AnnPct ?? "—"}%</p></div>
            </div>
            <p className="mt-2 text-xs text-[var(--dim)]">{r.regime.note} {r.portfolio.drawdownNote}</p>
          </>
        )}
      </section>

      {r && (
        <>
          <section aria-label="Portfolio risk" className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
            <h3 className="font-mono font-bold">Portfolio risk ({r.portfolio.positions} positions · cash {r.portfolio.cashPct}%)</h3>
            <div className="mt-3 grid grid-cols-2 gap-3 font-mono text-sm sm:grid-cols-4">
              <div><p className="text-xs text-[var(--dim)]">VaR 95% (1-DAY)</p><p className="text-lg font-bold text-[var(--down)]">{inr(r.portfolio.var95_1d)}</p></div>
              <div><p className="text-xs text-[var(--dim)]">VaR 99% (1-DAY)</p><p className="text-lg font-bold text-[var(--down)]">{inr(r.portfolio.var99_1d)}</p></div>
              <div><p className="text-xs text-[var(--dim)]">EXPECTED SHORTFALL 95%</p><p className="text-lg font-bold text-[var(--down)]">{inr(r.portfolio.es95_1d)}</p></div>
              <div><p className="text-xs text-[var(--dim)]">VaR 95% (10-DAY)</p><p className="text-lg font-bold text-[var(--down)]">{inr(r.portfolio.var95_10d)}</p></div>
              <div><p className="text-xs text-[var(--dim)]">PORTFOLIO VOL (ANN.)</p><p className="font-bold">{r.portfolio.volAnnPct}%</p></div>
              <div><p className="text-xs text-[var(--dim)]">BETA VS UNIVERSE</p><p className="font-bold">{r.portfolio.beta}</p></div>
              <div><p className="text-xs text-[var(--dim)]">AVG CORRELATION</p><p className="font-bold">{r.portfolio.avgCorrelation ?? "— (need 2+ holdings)"}</p></div>
              <div><p className="text-xs text-[var(--dim)]">DRAWDOWN FROM PEAK</p><p className="font-bold text-[var(--down)]">−{r.portfolio.drawdownPct}%</p></div>
            </div>
            <p className="mt-2 text-xs text-[var(--dim)]">{r.portfolio.note}</p>
            {r.portfolio.sectorExposure.length > 0 && (
              <div className="mt-3">
                <h4 className="font-mono text-sm font-bold">Sector exposure (cap ~25–30% of equity)</h4>
                <ul className="mt-1 space-y-1 font-mono text-sm">
                  {r.portfolio.sectorExposure.map((s) => (
                    <li key={s.sector} className="flex items-baseline gap-2">
                      <span>{s.sector}</span>
                      <span className={`ml-auto font-bold ${s.pct > 30 ? "text-[var(--down)]" : ""}`}>{s.pct}% · {inr(s.value)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <h4 className="mt-4 font-mono text-sm font-bold">Stress tests (what breaks us?)</h4>
            <ul className="mt-1 divide-y divide-[var(--border)]">
              {r.portfolio.stress.map((s) => (
                <li key={s.name} className="py-2">
                  <div className="flex flex-wrap items-baseline gap-x-3 font-mono text-sm">
                    <span className="font-semibold">{s.name}</span>
                    <span className={`ml-auto font-bold ${cls(s.pnl)}`}>{s.pnl >= 0 ? "+" : "−"}{inr(Math.abs(s.pnl))}</span>
                  </div>
                  <p className="text-xs text-[var(--dim)]">{s.note}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-label="Factor ranking" className="overflow-hidden rounded-[var(--radius)] bg-[var(--surface)]">
            <div className="p-4 pb-2">
              <h3 className="font-mono font-bold">Multifactor ranking — top 30 of {r.factorUniverse}</h3>
              <p className="mt-1 text-sm text-[var(--dim)]">
                NSE-style definitions: momentum = 6/12-month return adjusted for volatility; low-vol = 1-year SD of daily log returns;
                trend = distance above 200DMA. Equal-weight winsorised z-scores. The Multifactor (Pro) strategy buys only from this
                top-30 and exits past rank 75. <strong>Quality (ROE, debt/equity, EPS stability) and value (E/P, B/P, S/P, yield) are
                unavailable</strong> — our feed has no point-in-time fundamentals, and inventing them would embed lookahead. Factor
                histories before index launch are back-calculated; every factor has long droughts (value ~2010–20, momentum crash Mar 2020). Note: NSE factor indices hold 30–50 names; our 5-position concentrated version is far noisier — validation below may (and currently does) fail it. That failure is information, not a bug.
              </p>
            </div>
            <ul className="divide-y divide-[var(--border)]">
              {r.factors.map((f) => (
                <li key={f.symbol} className="flex items-center gap-3 p-3">
                  <span className="w-8 shrink-0 text-center font-mono font-bold">#{f.rank}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono font-bold">{f.label} <span className="text-xs font-normal text-[var(--dim)]">{f.sector}</span></p>
                    <p className="font-mono text-xs text-[var(--dim)]">mom z {f.momentumZ} · low-vol z {f.lowVolZ} · trend z {f.trendZ} · 6m {pct(f.mom6Pct)} · vol {f.volAnnPct ?? "—"}%</p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="font-semibold">{f.price != null ? inr2(f.price) : "—"}</p>
                    <p className={`text-xs font-bold ${cls(f.composite)}`}>composite {f.composite}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <section aria-label="Walk-forward validation" className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <h3 className="font-mono font-bold">Walk-forward validation + deflated Sharpe</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Four consecutive 22-day out-of-sample folds of your selected strategy ({d.settings.strategy}), each starting in cash,
          no lookahead, costs included — plus a 2×-cost stress. Every backtest, lab run and validation is written to the trial
          ledger ({r ? r.trials.count : "…"} trials so far); deflated Sharpe corrects for that count, so cherry-picking the best
          run stops working. Bar: DSR ≥ 0.95 and still profitable at 2× costs.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Validation capital">
          {[1000, 10000, 100000].map((c) => (
            <button key={c} type="button" aria-pressed={capital === c} onClick={() => setCapital(c)}
              className={`rounded-full px-4 py-2 font-mono text-sm font-bold ${capital === c ? "bg-[var(--text)] text-[var(--bg)]" : "border border-[var(--border)]"}`}>{inr(c)}</button>
          ))}
          <button type="button" disabled={val.isPending} onClick={() => val.mutate()}
            className="rounded bg-[var(--accent)] px-5 py-2 font-mono font-bold text-[var(--on-accent)] disabled:opacity-50">
            {val.isPending ? "Running 4 folds ×2 (cost stress)…" : "▶ Run validation"}
          </button>
        </div>
        {v && !v.ok && <p className="mt-2 text-sm text-[var(--down)]">{v.message}</p>}
        {v?.ok && (
          <>
            <div className="mt-3 grid grid-cols-2 gap-3 font-mono text-sm sm:grid-cols-4">
              <div><p className="text-xs text-[var(--dim)]">STITCHED OOS (≈4 MONTHS)</p><p className={`text-lg font-bold ${cls(v.stitchedPnlPct)}`}>{pct(v.stitchedPnlPct)}</p></div>
              <div><p className="text-xs text-[var(--dim)]">AT 2× COSTS</p><p className={`text-lg font-bold ${cls(v.costStressPnlPct)}`}>{pct(v.costStressPnlPct)}</p></div>
              <div><p className="text-xs text-[var(--dim)]">SHARPE (ANN.)</p><p className="text-lg font-bold">{v.sharpeAnn}</p></div>
              <div><p className="text-xs text-[var(--dim)]">DEFLATED SHARPE ({v.trialCount} TRIALS)</p><p className={`text-lg font-bold ${v.deflatedSharpe >= 0.95 ? "text-[var(--up)]" : "text-[var(--warn)]"}`}>{v.deflatedSharpe.toFixed(2)}</p></div>
            </div>
            <ul className="mt-3 divide-y divide-[var(--border)] font-mono text-sm">
              {v.folds.map((f) => (
                <li key={f.from} className="flex flex-wrap items-baseline gap-x-3 py-2">
                  <span>{fmtPriceDate(f.from)} → {fmtPriceDate(f.to)}</span>
                  <span className="text-xs text-[var(--dim)]">{f.trades} trades · max DD −{f.maxDrawdownPct}%</span>
                  <span className={`ml-auto font-bold ${cls(f.pnl)}`}>{f.pnl >= 0 ? "+" : "−"}{inr(Math.abs(f.pnl))} ({pct(f.pnlPct)})</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm font-semibold">{v.verdict}</p>
            <p className="mt-1 text-xs text-[var(--dim)]">{v.message}</p>
          </>
        )}
        {r && r.trials.recent.length > 0 && (
          <div className="mt-4">
            <h4 className="font-mono text-sm font-bold">Trial ledger (recent — winners and losers, all logged)</h4>
            <ul className="mt-1 space-y-1 font-mono text-xs text-[var(--dim)]">
              {r.trials.recent.map((t, i) => (
                <li key={i}>{new Date(t.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {t.kind} · {t.detail}{t.resultPct != null ? ` · ${pct(t.resultPct)}` : ""}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-label="Sizing horse race" className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <h3 className="font-mono font-bold">Portfolio sizing horse-race — same stocks, six weightings</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Selection is only half the job; sizing decides survival. This races 1/N, inverse-vol, equal risk contribution,
          hierarchical risk parity, minimum-variance (shrunk covariance) and inverse-vol with a 12% volatility target on the
          identical multifactor top-20 book, rebalanced every 20 trading days over ~5 months, every trade charged the itemised
          delivery cost engine. Sample mean returns are never fed to an optimizer — that is the classic estimation-error trap.
        </p>
        <button type="button" disabled={race.isPending} onClick={() => race.mutate()}
          className="mt-3 rounded bg-[var(--accent)] px-5 py-2 font-mono font-bold text-[var(--on-accent)] disabled:opacity-50">
          {race.isPending ? "Racing six sizing methods…" : "▶ Run sizing race"}
        </button>
        {race.data && !race.data.ok && <p className="mt-2 text-sm text-[var(--down)]">{race.data.message}</p>}
        {race.data?.ok && (
          <>
            <p className="mt-3 text-xs text-[var(--dim)]">{race.data.message}</p>
            <ul className="mt-3 divide-y divide-[var(--border)]">
              {[...race.data.methods].sort((a, b) => b.netReturnPct - a.netReturnPct).map((m) => (
                <li key={m.id} className="py-3">
                  <div className="flex flex-wrap items-baseline gap-x-3 font-mono text-sm">
                    <span className="font-bold">{m.name}</span>
                    <span className={`ml-auto text-lg font-bold ${cls(m.netReturnPct)}`}>{pct(m.netReturnPct)}</span>
                  </div>
                  <p className="font-mono text-xs text-[var(--dim)]">
                    vol {m.volAnnPct}%/yr · max DD −{m.maxDrawdownPct}% · turnover {m.turnoverPct}% of capital · cost drag {m.costDragBps}bp · avg largest weight {m.avgMaxWeightPct}%
                  </p>
                  <p className="mt-1 text-xs text-[var(--dim)]">{m.note}</p>
                  <p className="mt-1 font-mono text-xs">
                    Today: predicted vol {m.todayPredVolPct}%/yr{m.todayCashPct > 0 ? ` · cash ${m.todayCashPct}%` : ""} · top weights{" "}
                    {m.todayTop.map((t) => `${t.label} ${t.weightPct}%`).join(", ")}
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm font-semibold">{race.data.verdict}</p>
          </>
        )}
      </section>

      <section aria-label="Professional roadmap" className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <h3 className="font-mono font-bold">Professional roadmap — status, no shortcuts</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Built in research order, one phase at a time, each with a kill criterion. Anything needing data we do not legally
          have is marked blocked — never faked. Evidence below is from search-index excerpts read 27 Dec 2026, not live-verified;
          magnitudes are hypotheses to test point-in-time, net of Indian costs, not expected returns.
        </p>
        <ul className="mt-3 space-y-3 text-sm">
          <li>
            <span className="rounded bg-[var(--up)] px-2 py-0.5 font-mono text-xs font-bold text-black">DONE</span>{" "}
            <strong>Phase 0 — Cost &amp; slippage engine.</strong> Every paper fill, backtest and walk-forward now charges the
            itemised delivery stack (STT 0.1% each side, stamp 0.015% buy, exchange 0.00307%, SEBI 0.0001%, GST 18% on fees,
            DP ₹15.34/scrip on sells; round trip ≈22.2bp + DP) plus half-spread tiers and square-root market impact
            (0.5·σ·√(Q/ADV)). Circuit-locked days are no-fills, so stops no longer magically execute. Rates are Dec-2026
            secondary sources citing Zerodha/NSE circulars — re-verify before any live use. Turnover budget: 100%/month
            turnover ≈2.7%/yr statutory cost alone.
          </li>
          <li>
            <span className="rounded bg-[var(--warn)] px-2 py-0.5 font-mono text-xs font-bold text-black">BLOCKED — DATA</span>{" "}
            <strong>Phase 1 — Quality/value composite.</strong> Needs point-in-time fundamentals (filing broadcast timestamps,
            restatement vintages) we do not have; using today&apos;s ratios in a backtest would be lookahead. Indian evidence is
            also mixed: value looks supportive, but profitability/quality findings conflict by sample and definition — one
            NSE-500 study finds it a strong predictor, an NSE-100 study finds it adds minimally, an older anomaly study finds
            a negative relation. Do not assume a US-sized quality premium in India. Baseline to replicate when data arrives:
            NSE&apos;s own NIFTY200 Quality 30 recipe (ROE, debt/equity, EPS-growth variability z-scores).
          </li>
          <li>
            <span className="rounded bg-[var(--up)] px-2 py-0.5 font-mono text-xs font-bold text-black">DONE</span>{" "}
            <strong>Phase 2 — Risk-based sizing.</strong> The horse-race above (1/N vs inverse-vol vs ERC vs HRP vs
            min-variance vs vol-target) on identical selection and costs. Kill criterion: a method that cannot beat 1/N
            repeatedly, net of costs, with lower drawdown does not replace it.
          </li>
          <li>
            <span className="rounded bg-[var(--warn)] px-2 py-0.5 font-mono text-xs font-bold text-black">BLOCKED — DATA</span>{" "}
            <strong>Phase 3 — Earnings-surprise (PEAD) sleeve.</strong> Needs results broadcast timestamps and EPS history.
            Evidence genuinely conflicts: a vendor event study (not peer-reviewed, revised numbers) finds beats drift
            +2.93% by T+63 with next-day entry; a peer-reviewed NSE-100 study (2014–18) finds the market efficient around
            earnings. Treat as an open question, test as an event study first, kill if the net spread is ≤0 out-of-sample.
          </li>
          <li>
            <span className="rounded bg-[var(--surface2)] px-2 py-0.5 font-mono text-xs font-bold">NEXT</span>{" "}
            <strong>Phase 4 — Black-Litterman.</strong> Only as a disciplined way to inject factor views into a benchmark
            (pre-registered τ, confidence from out-of-sample IC, turnover penalty) — after the sizing race has a repeatable
            winner. Never raw mean-variance on sample means.
          </li>
          <li>
            <span className="rounded bg-[var(--surface2)] px-2 py-0.5 font-mono text-xs font-bold">LAST</span>{" "}
            <strong>Phase 5 — Regime detection.</strong> Current breadth/vol scaler stays. A Markov/HMM model ships only if
            filtered (never smoothed — smoothed labels are lookahead) probabilities beat simple volatility targeting
            out-of-sample, net of costs, under a pre-registered protocol.
          </li>
        </ul>
        <p className="mt-3 text-xs text-[var(--dim)]">
          Kill criteria for any phase: gross edge &lt;2× round-trip cost at planned turnover; IC sign unstable across
          walk-forward folds; performance concentrated in &lt;5 names, one sector or one year; fills assumed at circuit
          locks; fundamentals used before broadcast. Sources:{" "}
          <a className="text-[var(--accent)] underline" target="_blank" rel="noreferrer" href="https://papers.ssrn.com/sol3/papers.cfm?abstract_id=1376199">DeMiguel et al. — 1/N vs optimizers</a>{" · "}
          <a className="text-[var(--accent)] underline" target="_blank" rel="noreferrer" href="https://www.quantt.co.uk/resources/hierarchical-risk-parity-hrp">HRP (López de Prado)</a>{" · "}
          <a className="text-[var(--accent)] underline" target="_blank" rel="noreferrer" href="http://www.thierry-roncalli.com/download/erc.pdf">ERC / risk parity</a>{" · "}
          <a className="text-[var(--accent)] underline" target="_blank" rel="noreferrer" href="https://archives.nseindia.com/content/indices/Method_NIFTY200_Quality30.pdf">NSE Quality 30 methodology (2019)</a>{" · "}
          <a className="text-[var(--accent)] underline" target="_blank" rel="noreferrer" href="https://blog.cetaresearch.com/pead-india/">Ceta PEAD India (vendor)</a>{" · "}
          <a className="text-[var(--accent)] underline" target="_blank" rel="noreferrer" href="https://www.saral.money/blog/india-brokerage-charges-backtest/">India delivery cost stack</a>
          . Current NSE methodology may differ from the 2019 document; check the latest before replicating.
        </p>
      </section>

      <section aria-label="Position sizing calculator" className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <h3 className="font-mono font-bold">Position sizing — signal sets drift, sizing sets survival</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">Fixed-fractional: qty = equity × risk% ÷ |entry − stop|, on your paper equity {inr(d.equity)}. Cap any position at 10–20% of equity; total open risk-to-stop ~6–8%. Kelly is a ceiling check only — never full Kelly (it is hypersensitive to overestimated edge).</p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <label className="font-mono text-xs text-[var(--dim)]">ENTRY ₹<input aria-label="Entry price" inputMode="decimal" value={entry} onChange={(ev) => setEntry(ev.target.value.replace(/[^0-9.]/g, ""))} className={inputCls} /></label>
          <label className="font-mono text-xs text-[var(--dim)]">STOP ₹<input aria-label="Stop price" inputMode="decimal" value={stop} onChange={(ev) => setStop(ev.target.value.replace(/[^0-9.]/g, ""))} className={inputCls} /></label>
          <label className="font-mono text-xs text-[var(--dim)]">RISK % / IDEA<input aria-label="Risk percent per idea" inputMode="decimal" value={riskPct} onChange={(ev) => setRiskPct(ev.target.value.replace(/[^0-9.]/g, ""))} className={inputCls} /></label>
          <label className="font-mono text-xs text-[var(--dim)]">WIN RATE %<input aria-label="Assumed win rate percent" inputMode="decimal" value={winRate} onChange={(ev) => setWinRate(ev.target.value.replace(/[^0-9.]/g, ""))} className={inputCls} /></label>
          <label className="font-mono text-xs text-[var(--dim)]">AVG WIN ÷ LOSS<input aria-label="Average win to loss ratio" inputMode="decimal" value={winLoss} onChange={(ev) => setWinLoss(ev.target.value.replace(/[^0-9.]/g, ""))} className={inputCls} /></label>
        </div>
        <p className="mt-3 font-mono text-sm">
          Fixed-fractional size: <strong>{ffQty} shares</strong> ({inr(ffValue)}, {(d.equity ? (ffValue / d.equity) * 100 : 0).toFixed(1)}% of equity; loss at stop ≈ {inr(ffQty * riskPerShare)}).
          {ffValue > d.equity * 0.2 && <span className="text-[var(--down)]"> ⚠ Exceeds 20% single-position cap — tight stop, cut qty.</span>}
        </p>
        <p className="mt-1 font-mono text-sm">
          Full Kelly f* = {kelly > 0 ? `${(kelly * 100).toFixed(1)}%` : "≤0 — no edge at these assumptions, do not trade"}.
          Quarter-Kelly ceiling ≈ <strong>{quarterKellyPct.toFixed(1)}% of equity</strong> (half-Kelly ≈75% of growth at ~half drawdown; quarter ≈44% at ~quarter drawdown).
          Size for a 2–3× stop-distance gap: stops do not guarantee exits in circuits.
        </p>
      </section>

      <section aria-label="India cost stack" className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <h3 className="font-mono font-bold">India delivery cost stack — the silent strategy killer</h3>
        <div className="mt-2 flex flex-wrap items-end gap-3">
          <label className="font-mono text-xs text-[var(--dim)]">ROUND-TRIP VALUE ₹
            <input aria-label="Round trip trade value in rupees" inputMode="numeric" value={tradeValue} onChange={(ev) => setTradeValue(ev.target.value.replace(/[^0-9]/g, ""))} className={inputCls} />
          </label>
          <p className="pb-2 font-mono text-sm">explicit ≈ <strong>{inr2(totalCost)}</strong> ({tv ? ((totalCost / tv) * 100).toFixed(2) : "0"}%) before spread/slippage/brokerage</p>
        </div>
        <ul className="mt-2 space-y-1 font-mono text-sm">
          {costs.map(([label, x]) => (
            <li key={label} className="flex gap-2"><span className="text-[var(--dim)]">{label}</span><span className="ml-auto font-semibold">{inr2(x)}</span></li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-[var(--dim)]">Rates from Dec-2026 secondary sources citing Zerodha/NSE circulars (delivery STT 0.1% each side; round trip ≈22.2bp + DP, brokerage assumed ₹0 — other brokers differ). Finance Acts change these — verify against official circulars/contract note before any live use. Paper fills, backtests and walk-forwards now charge exactly this stack plus half-spread tiers (2/5/15bp by liquidity) and square-root market impact; circuit-locked days do not fill.</p>
      </section>

      <section aria-label="Go live gate" className="rounded-[var(--radius)] border-2 border-[var(--warn)] p-4 text-sm leading-relaxed">
        <h3 className="font-mono font-bold">🚦 Go-live gate — paper → real money (not yet)</h3>
        <ul className="mt-1 list-inside list-disc text-[var(--dim)]">
          <li>Frozen strategy + 6–12 months paper across a drawdown; walk-forward DSR ≥0.95 and 2×-cost pass above.</li>
          <li>SEBI retail algo framework: broker is principal, exchange algo ID per algo, no open APIs — static-IP whitelist + OAuth + 2FA, empanelled providers; black-box (undisclosed logic) = Research Analyst registration. Applicable to all brokers from 1 Apr 2026 per secondary summaries of SEBI&apos;s 30 Sep 2025 glide-path circular — confirm current circulars with your broker/NSE. Pure paper trading sends no exchange orders, so this app does not trigger it; live API orders or offering it to others would.</li>
          <li>Never promise/claim assured returns; recommending securities without SEBI RA/IA registration is prohibited territory. Get Indian securities-law advice before any public launch or live integration.</li>
          <li>Capital you can afford to lose entirely, kill-switch drill done, start at 1/10th size. Failing any gate = stay paper.</li>
        </ul>
        <p className="mt-2 text-xs text-[var(--dim)]">Research sources (read 27 Dec 2026):{" "}
          <a className="text-[var(--accent)] underline" target="_blank" rel="noreferrer" href="https://nsearchives.nseindia.com/web/sites/default/files/2025-02/ind_prs06022025.pdf">NSE MQVLv methodology</a>{" · "}
          <a className="text-[var(--accent)] underline" target="_blank" rel="noreferrer" href="https://www.sebi.gov.in/sebi_data/attachdocs/feb-2025/1738665456458.pdf">SEBI retail algo circular 4 Feb 2025</a>{" · "}
          <a className="text-[var(--accent)] underline" target="_blank" rel="noreferrer" href="https://www.blackrock.com/aladdin/benefits/risk-managers">BlackRock Aladdin risk</a>{" · "}
          <a className="text-[var(--accent)] underline" target="_blank" rel="noreferrer" href="https://www.corr.ai/docs/methodology/deflated-sharpe-ratio">Deflated Sharpe</a>{" · "}
          <a className="text-[var(--accent)] underline" target="_blank" rel="noreferrer" href="https://faculty.iima.ac.in/iffm/Indian-Fama-French-Momentum/">IIMA Indian factor library</a>
          . Aladdin scale figures are BlackRock marketing claims; Indian long-short factor premia (≈10.65% momentum p.a. since 1994, before costs) are not retail long-only returns.
        </p>
      </section>
    </div>
  );
}

function Lab({ onErr }: { onErr: (e: unknown) => void }) {
  const lab = useMutation({ mutationFn: () => api.runHypothesisLab({}), onError: onErr });
  const r = lab.data;
  return (
    <div className="mt-2 space-y-5">
      <section className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <h2 className="font-mono text-lg font-bold">🧪 Hypothesis Lab — legal inefficiencies only</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Markets have documented quirks (momentum, oversold bounces, slow digestion of news). Testing those with public data is legal.
          Insider trading, front-running, pump-and-dump and spoofing are crimes — this lab will never test or use them.
          Each idea is judged on the last 40% of history it never saw, after costs and slippage. If it dies out-of-sample, we bury it.
        </p>
        <button type="button" disabled={lab.isPending} onClick={() => lab.mutate()}
          className="mt-3 rounded bg-[var(--accent)] px-5 py-3 font-mono font-bold text-[var(--on-accent)] disabled:opacity-50">
          {lab.isPending ? "Testing 5 hypotheses across the full universe…" : "Run all hypothesis tests"}
        </button>
        {r && <p className="mt-3 text-sm">{r.message}<br /><span className="text-[var(--dim)]">{r.costNote} Tested on {r.stocksTested} stocks, ~{r.barsPerStock} daily bars each.</span></p>}
        {r && !r.ok && <p className="mt-2 text-sm text-[var(--down)]">{r.message}</p>}
      </section>
      {r?.results.map((h) => (
        <article key={h.id} className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
          <h3 className="font-mono font-bold">{h.name}</h3>
          <p className="mt-1 text-sm">{h.idea}</p>
          <p className="mt-1 text-xs text-[var(--dim)]">⚖️ {h.legal} Hold {h.holdDays} trading days per trade.</p>
          <div className="mt-3 grid grid-cols-2 gap-3 font-mono text-sm">
            <div className="rounded bg-[var(--surface2)] p-3">
              <p className="text-xs text-[var(--dim)]">IN-SAMPLE (first 60%)</p>
              <p className={`text-lg font-bold ${cls(h.inSample.avgRetPct)}`}>{pct(h.inSample.avgRetPct)}<span className="text-xs font-normal text-[var(--dim)]"> /trade</span></p>
              <p className="text-xs text-[var(--dim)]">{h.inSample.trades} trades · {h.inSample.winRate.toFixed(0)}% win</p>
            </div>
            <div className="rounded border-2 border-[var(--text)] p-3">
              <p className="text-xs text-[var(--dim)]">OUT-OF-SAMPLE (last 40%) ★</p>
              <p className={`text-lg font-bold ${cls(h.outSample.avgRetPct)}`}>{pct(h.outSample.avgRetPct)}<span className="text-xs font-normal text-[var(--dim)]"> /trade</span></p>
              <p className="text-xs text-[var(--dim)]">{h.outSample.trades} trades · {h.outSample.winRate.toFixed(0)}% win</p>
            </div>
          </div>
          <p className="mt-2 text-sm font-semibold">Verdict: {h.verdict}</p>
        </article>
      ))}
      <section className="rounded-[var(--radius)] border border-[var(--border)] p-4 text-sm">
        <h3 className="font-mono font-bold">Not testable here (honestly)</h3>
        <p className="mt-1 text-[var(--dim)]">True <strong>index-rebalance</strong> and <strong>earnings-date</strong> effects need constituent-change announcements and a results calendar, which our price feed doesn&apos;t carry — so the lab tests price-based proxies and labels them as proxies. Anyone selling you a “secret loophole” with guaranteed returns is running a scam, not an inefficiency.</p>
      </section>
    </div>
  );
}

function Backtest({ d, onErr }: { d: Dash; onErr: (e: unknown) => void }) {
  const [symbol, setSymbol] = useState("RELIANCE.NS");
  const [strategy, setStrategy] = useState<"combo" | "trend" | "rsi" | "momentum" | "multifactor">("combo");
  const [capital, setCapital] = useState("100000");
  const bt = useMutation({
    mutationFn: () => api.runBacktest({ symbol, strategy, capital: Math.max(1000, Number(capital) || 100000) }),
    onError: onErr,
  });
  const r = bt.data;
  return (
    <div className="mt-2 space-y-5">
      <section className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <h2 className="font-mono text-lg font-bold">Backtest — would it have worked?</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">Replays a strategy over ~1 year of real daily prices with your stop-loss/take-profit, charges and slippage. A good backtest is a licence to paper-trade, not a promise.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="font-mono text-xs text-[var(--dim)]">STOCK
            <select aria-label="Backtest stock" value={symbol} onChange={(e) => setSymbol(e.target.value)}
              className="mt-1 block w-full rounded border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-base text-[var(--text)]">
              {[...d.quotes].sort((a, b) => a.label.localeCompare(b.label)).map((q) => <option key={q.symbol} value={q.symbol}>{q.label} ({q.sector})</option>)}
            </select>
          </label>
          <label className="font-mono text-xs text-[var(--dim)]">STRATEGY
            <select aria-label="Backtest strategy" value={strategy} onChange={(e) => setStrategy(e.target.value as typeof strategy)}
              className="mt-1 block w-full rounded border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-base text-[var(--text)]">
              {STRATEGIES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="font-mono text-xs text-[var(--dim)]">CAPITAL (₹)
            <input aria-label="Backtest capital in rupees" inputMode="numeric" value={capital}
              onChange={(e) => setCapital(e.target.value.replace(/[^0-9]/g, ""))}
              className="mt-1 block w-full rounded border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-base text-[var(--text)]" />
          </label>
        </div>
        <button type="button" disabled={bt.isPending} onClick={() => bt.mutate()}
          className="mt-3 rounded bg-[var(--accent)] px-5 py-3 font-mono font-bold text-[var(--on-accent)] disabled:opacity-50">
          {bt.isPending ? "Replaying history…" : "Run backtest"}
        </button>
        {r && <p className="mt-3 text-sm text-[var(--dim)]">{r.message}</p>}
      </section>

      {r?.ok && (
        <>
          <section aria-label="Backtest results" className="grid grid-cols-2 gap-3 font-mono sm:grid-cols-4">
            {[
              ["STRATEGY", pct(r.returnPct), r.returnPct],
              ["BUY & HOLD", pct(r.buyHoldPct), r.buyHoldPct],
              ["WIN RATE", `${r.winRate.toFixed(0)}% (${r.trades.length} shown)`, null],
              ["MAX DRAWDOWN", `−${r.maxDrawdownPct.toFixed(1)}%`, -r.maxDrawdownPct],
            ].map(([label, value, n]) => (
              <div key={label as string} className="rounded-[var(--radius)] bg-[var(--surface)] p-3">
                <p className="text-xs text-[var(--dim)]">{label}</p>
                <p className={`text-xl font-bold ${n == null ? "" : cls(n as number)}`}>{value}</p>
              </div>
            ))}
          </section>
          <p className="font-mono text-sm">Final equity {inr(r.finalEquity)} · {r.from} → {r.to}{r.openPosition ? " · position still open at end" : ""}</p>
          <div className="h-64 rounded-[var(--radius)] bg-[var(--surface)] p-3" aria-label="Backtest equity versus buy and hold chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={r.curve}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--dim)" }} minTickGap={40} />
                <YAxis domain={["auto", "auto"]} tick={{ fontSize: 11, fill: "var(--dim)" }} tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} width={52} />
                <Tooltip formatter={(v, name) => [inr(Number(v)), name]} />
                <Legend />
                <Line type="monotone" dataKey="equity" name="Strategy" stroke="var(--accent)" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="buyHold" name="Buy & hold" stroke="var(--dim)" dot={false} strokeWidth={1.5} strokeDasharray="5 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {r.trades.length > 0 && (
            <section aria-label="Backtest trades" className="overflow-hidden rounded-[var(--radius)] bg-[var(--surface)]">
              <h3 className="p-3 font-mono font-bold">Trades</h3>
              <ul className="divide-y divide-[var(--border)] font-mono text-sm">
                {r.trades.map((t, i) => (
                  <li key={`${t.entryDate}-${i}`} className="flex flex-wrap gap-x-3 p-3">
                    <span>{t.entryDate} → {t.exitDate}</span>
                    <span className="text-[var(--dim)]">{inr2(t.entry)} → {inr2(t.exit)}</span>
                    <span className={`ml-auto font-bold ${cls(t.retPct)}`}>{pct(t.retPct)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {r.trades.length === 0 && <p className="text-sm text-[var(--dim)]">This strategy never triggered a trade on this stock in the period. No trades = no edge proven, not a bug.</p>}
        </>
      )}
    </div>
  );
}

function Journal({ d }: { d: Dash }) {
  return (
    <div className="mt-2 space-y-6">
      <section aria-label="Trade journal">
        <h2 className="font-mono text-lg font-bold">Trade journal ({d.trades.length})</h2>
        {d.trades.length === 0 ? <p className="mt-2 text-sm text-[var(--dim)]">No paper trades yet. Your first fill will appear here with its reason — every trade must have a reason.</p> : (
          <ul className="mt-2 divide-y divide-[var(--border)] rounded-[var(--radius)] bg-[var(--surface)]">
            {d.trades.map((t) => (
              <li key={t.id} className="p-3">
                <div className="flex flex-wrap items-baseline gap-x-2 font-mono">
                  <span className={`font-bold ${t.side === "BUY" ? "text-[var(--up)]" : "text-[var(--down)]"}`}>{t.side}</span>
                  <span className="font-bold">{t.symbol.replace(".NS", "")} × {t.qty}</span>
                  <span>@ {inr2(t.price)}</span>
                  {t.pnl != null && <span className={`ml-auto font-bold ${cls(t.pnl)}`}>{t.pnl >= 0 ? "+" : "−"}{inr(Math.abs(t.pnl))}</span>}
                </div>
                <p className="mt-0.5 text-xs text-[var(--dim)]">
                  {new Date(t.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} · {t.source} · charges {inr2(t.charges)} · {t.reason}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-label="Algo log">
        <h2 className="font-mono text-lg font-bold">Algo log</h2>
        {d.logs.length === 0 ? <p className="mt-2 text-sm text-[var(--dim)]">No algo runs yet.</p> : (
          <ul className="mt-2 space-y-2">
            {d.logs.map((l) => (
              <li key={l.id} className="rounded-[var(--radius)] bg-[var(--surface)] p-3 text-sm">
                <span className="font-mono text-xs text-[var(--dim)]">{new Date(l.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                <br />{l.message}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Risk({ d, setNotice, invalidate, onErr }: {
  d: Dash; setNotice: (s: string) => void; invalidate: () => void; onErr: (e: unknown) => void;
}) {
  const s = d.settings;
  const [form, setForm] = useState({
    strategy: s.strategy, algoEnabled: s.algoEnabled, killSwitch: s.killSwitch,
    positionSizePct: String(s.positionSizePct), maxPositionPct: String(s.maxPositionPct),
    maxPositions: String(s.maxPositions), stopLossPct: String(s.stopLossPct),
    takeProfitPct: String(s.takeProfitPct), dailyLossLimitPct: String(s.dailyLossLimitPct),
  });
  const [capital, setCapital] = useState(String(s.initialCapital));
  const [confirmReset, setConfirmReset] = useState(false);
  const save = useMutation({
    mutationFn: () => api.updateSettings({
      strategy: form.strategy as "combo" | "trend" | "rsi" | "momentum" | "multifactor",
      algoEnabled: form.algoEnabled, killSwitch: form.killSwitch,
      positionSizePct: Number(form.positionSizePct), maxPositionPct: Number(form.maxPositionPct),
      maxPositions: Number(form.maxPositions), stopLossPct: Number(form.stopLossPct),
      takeProfitPct: Number(form.takeProfitPct), dailyLossLimitPct: Number(form.dailyLossLimitPct),
    }),
    onSuccess: (r) => { setNotice(r.message); invalidate(); }, onError: onErr,
  });
  const reset = useMutation({
    mutationFn: () => api.resetPortfolio({ capital: Math.max(1000, Number(capital) || 100000) }),
    onSuccess: (r) => { setNotice(r.message); setConfirmReset(false); invalidate(); }, onError: onErr,
  });
  const num = (label: string, key: keyof typeof form, hint: string) => (
    <label className="font-mono text-xs text-[var(--dim)]">{label}
      <input aria-label={label} inputMode="decimal" value={form[key] as string}
        onChange={(e) => setForm({ ...form, [key]: e.target.value.replace(/[^0-9.]/g, "") })}
        className="mt-1 block w-full rounded border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-base text-[var(--text)]" />
      <span className="mt-0.5 block font-sans normal-case">{hint}</span>
    </label>
  );
  return (
    <div className="mt-2 space-y-6">
      <section aria-label="Risk controls" className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <h2 className="font-mono text-lg font-bold">🛡️ Risk controls</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">Survival first: position sizing and stop-losses matter more than entry signals. These limits are enforced by the server on every algo run.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="font-mono text-xs text-[var(--dim)]">STRATEGY
            <select aria-label="Algo strategy" value={form.strategy} onChange={(e) => setForm({ ...form, strategy: e.target.value })}
              className="mt-1 block w-full rounded border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-base text-[var(--text)]">
              {STRATEGIES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <span className="mt-0.5 block font-sans normal-case">{STRATEGIES.find((x) => x.id === form.strategy)?.desc}</span>
          </label>
          {num("POSITION SIZE % OF EQUITY", "positionSizePct", "How much each new position gets.")}
          {num("MAX SINGLE POSITION %", "maxPositionPct", "Hard cap per stock, whatever the size above says.")}
          {num("MAX POSITIONS", "maxPositions", "Diversification limit (1–20).")}
          {num("STOP-LOSS %", "stopLossPct", "Auto-sell if a holding falls this far from entry.")}
          {num("TAKE-PROFIT %", "takeProfitPct", "Auto-sell if a holding gains this much.")}
          {num("DAILY LOSS LIMIT %", "dailyLossLimitPct", "No new buys after equity drops this much in a day.")}
        </div>
        <div className="mt-4 space-y-2">
          <label className="flex items-center gap-3 rounded border border-[var(--border)] p-3">
            <input type="checkbox" aria-label="Auto-run algo after market close on weekdays" checked={form.algoEnabled}
              onChange={(e) => setForm({ ...form, algoEnabled: e.target.checked })} className="h-5 w-5" />
            <span className="text-sm"><strong>Auto-run after close</strong> — weekdays ~3:45 PM IST the algo refreshes data and paper-trades by itself. Check the journal next morning.</span>
          </label>
          <label className="flex items-center gap-3 rounded border border-[var(--down)] p-3">
            <input type="checkbox" aria-label="Kill switch" checked={form.killSwitch}
              onChange={(e) => setForm({ ...form, killSwitch: e.target.checked })} className="h-5 w-5" />
            <span className="text-sm"><strong>Kill switch</strong> — blocks all algo runs instantly. Manual paper trades still work.</span>
          </label>
        </div>
        <button type="button" disabled={save.isPending} onClick={() => save.mutate()}
          className="mt-4 rounded bg-[var(--accent)] px-5 py-3 font-mono font-bold text-[var(--on-accent)] disabled:opacity-50">
          {save.isPending ? "Saving…" : "Save risk settings"}
        </button>
      </section>

      <section aria-label="Reset paper portfolio" className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
        <h2 className="font-mono text-lg font-bold">Reset paper portfolio</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">Start a fresh experiment. Try ₹1,000 to feel how charges eat tiny accounts — that lesson is free here, expensive in real life.</p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="font-mono text-xs text-[var(--dim)]">VIRTUAL CAPITAL (₹)
            <input aria-label="Virtual capital in rupees" inputMode="numeric" value={capital}
              onChange={(e) => setCapital(e.target.value.replace(/[^0-9]/g, ""))}
              className="mt-1 block w-40 rounded border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-base text-[var(--text)]" />
          </label>
          {!confirmReset ? (
            <button type="button" onClick={() => setConfirmReset(true)} className="rounded border border-[var(--down)] px-4 py-2 font-mono font-bold text-[var(--down)]">Reset…</button>
          ) : (
            <>
              <button type="button" disabled={reset.isPending} onClick={() => reset.mutate()} className="rounded bg-[var(--down)] px-4 py-2 font-mono font-bold text-white disabled:opacity-50">
                {reset.isPending ? "Resetting…" : `Yes, wipe & reset to ${inr(Number(capital) || 0)}`}
              </button>
              <button type="button" onClick={() => setConfirmReset(false)} className="rounded border border-[var(--border)] px-4 py-2 font-mono font-semibold">Cancel</button>
            </>
          )}
        </div>
      </section>

      <section aria-label="Learn" className="space-y-3 text-sm leading-relaxed">
        <h2 className="font-mono text-lg font-bold">📚 The honest playbook</h2>
        {[
          ["Why paper first?", "A strategy that can't survive virtual money with realistic charges will definitely not survive real money with real emotions. Target: 30+ paper trades, positive after costs, drawdown you can stomach."],
          ["The ₹1,000 reality", "On ₹1,000, one share of most quality stocks is unaffordable and charges take a big bite of every trade. Small capital grows from income and skills first — trading is the last step, not the first."],
          ["What actually makes money here", "Not prediction — process: small position sizes, cutting losses at the stop, letting winners run to target, and not trading when there's no signal. The algo's job is discipline, not magic."],
          ["Before any real money (future checklist)", "1) 2–3 months of profitable paper results. 2) A SEBI-registered broker account in your own name. 3) Only money you can afford to lose entirely. 4) Start at 1/10th size. 5) Never borrow to trade, never trade on tips, never pay for 'guaranteed profit' groups — those are scams."],
          ["Legal lines, clearly", "Using public data and your own strategies: legal. Insider tips, front-running, pump-and-dump, spoofing, or trading someone else's account: illegal under SEBI rules. We stay firmly on the legal side."],
        ].map(([title, body]) => (
          <article key={title} className="rounded-[var(--radius)] bg-[var(--surface)] p-4">
            <h3 className="font-mono font-bold">{title}</h3>
            <p className="mt-1 text-[var(--dim)]">{body}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
