import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

// Paper trading only. No broker, no real orders, no real money anywhere in this file.

// Built-in universe: liquid NSE large/mid caps across sectors (every symbol
// verified against the finance feed on 2026-12-27). This is the scan list,
// not a cage: any other listed stock can be searched and added by the user
// (addStock), after which it is scanned, signalled and paper-tradable too.
// A finance-expert note: NSE has ~2,000 listings, but most are illiquid
// penny names where spreads/charges eat any edge — we scan the liquid
// universe by default and let the user add anything else deliberately.
// fetchQuery overrides the symbol for names the feed rejects as a ticker
// (M&M.NS is fetched via the name token "Mahindra", verified to resolve
// to exactly that instrument).
export type UniverseEntry = { symbol: string; label: string; sector: string; fetchQuery?: string };
const U = (sector: string, rows: string): UniverseEntry[] =>
  rows.split(";").map((r) => {
    const [sym = "", label = sym, fetchQuery] = r.split(":");
    return { symbol: `${sym}.NS`, label, sector, ...(fetchQuery ? { fetchQuery } : {}) };
  });
export const UNIVERSE: UniverseEntry[] = [
  ...U("Banks", "HDFCBANK:HDFC Bank;ICICIBANK:ICICI Bank;SBIN:SBI;KOTAKBANK:Kotak Bank;AXISBANK:Axis Bank;INDUSINDBK:IndusInd Bank;BANKBARODA:Bank of Baroda;PNB:PNB;CANBK:Canara Bank;UNIONBANK:Union Bank;FEDERALBNK:Federal Bank;IDFCFIRSTB:IDFC First Bank;AUBANK:AU Small Finance;BANDHANBNK:Bandhan Bank;RBLBANK:RBL Bank;YESBANK:Yes Bank"),
  ...U("Finance", "BAJFINANCE:Bajaj Finance;BAJAJFINSV:Bajaj Finserv;SBILIFE:SBI Life;HDFCLIFE:HDFC Life;LICI:LIC;SHRIRAMFIN:Shriram Finance;CHOLAFIN:Cholamandalam;MUTHOOTFIN:Muthoot Finance;JIOFIN:Jio Financial;SBICARD:SBI Card;PFC:PFC;RECLTD:REC;IRFC:IRFC;HDFCAMC:HDFC AMC;BSE:BSE;MCX:MCX;CDSL:CDSL;ANGELONE:Angel One;POLICYBZR:Policybazaar;PAYTM:Paytm"),
  ...U("IT", "TCS:TCS;INFY:Infosys;WIPRO:Wipro;HCLTECH:HCLTech;TECHM:Tech Mahindra;PERSISTENT:Persistent;COFORGE:Coforge;MPHASIS:Mphasis;OFSS:Oracle Fin Services;NAUKRI:Info Edge (Naukri)"),
  ...U("Energy & Power", "RELIANCE:Reliance;ONGC:ONGC;NTPC:NTPC;POWERGRID:Power Grid;COALINDIA:Coal India;IOC:Indian Oil;BPCL:BPCL;HINDPETRO:HPCL;GAIL:GAIL;PETRONET:Petronet LNG;TATAPOWER:Tata Power;ADANIGREEN:Adani Green;JSWENERGY:JSW Energy;NHPC:NHPC;IREDA:IREDA;SUZLON:Suzlon"),
  ...U("Auto", "MARUTI:Maruti;TMPV:Tata Motors PV;M&M:M&M:Mahindra;BAJAJ-AUTO:Bajaj Auto;EICHERMOT:Eicher Motors;HEROMOTOCO:Hero MotoCorp;TVSMOTOR:TVS Motor;ASHOKLEY:Ashok Leyland;MOTHERSON:Samvardhana Motherson;APOLLOTYRE:Apollo Tyres;MRF:MRF"),
  ...U("Pharma & Health", "SUNPHARMA:Sun Pharma;DRREDDY:Dr Reddy's;CIPLA:Cipla;DIVISLAB:Divi's Labs;APOLLOHOSP:Apollo Hospitals;MAXHEALTH:Max Healthcare;FORTIS:Fortis;LUPIN:Lupin;BIOCON:Biocon;ZYDUSLIFE:Zydus;TORNTPHARM:Torrent Pharma;MANKIND:Mankind Pharma;ALKEM:Alkem"),
  ...U("FMCG & Consumer", "ITC:ITC;HINDUNILVR:Hindustan Unilever;NESTLEIND:Nestlé India;ASIANPAINT:Asian Paints;TITAN:Titan;TATACONSUM:Tata Consumer;BRITANNIA:Britannia;DABUR:Dabur;MARICO:Marico;GODREJCP:Godrej Consumer;COLPAL:Colgate;VBL:Varun Beverages;UBL:United Breweries;PIDILITIND:Pidilite"),
  ...U("Retail & New-age", "ETERNAL:Eternal (Zomato);TRENT:Trent;DMART:DMart;NYKAA:Nykaa;SWIGGY:Swiggy;JUBLFOOD:Jubilant FoodWorks;DEVYANI:Devyani Intl;PAGEIND:Page Industries;BATAINDIA:Bata;ABFRL:Aditya Birla Fashion"),
  ...U("Infra & Capital Goods", "LT:L&T;BEL:BEL;HAL:HAL;BHEL:BHEL;SIEMENS:Siemens;ABB:ABB India;CGPOWER:CG Power;CUMMINSIND:Cummins India;THERMAX:Thermax;KEI:KEI Industries;POLYCAB:Polycab;HAVELLS:Havells;DIXON:Dixon;AMBER:Amber Enterprises;KAYNES:Kaynes;RVNL:RVNL;IRCTC:IRCTC;CONCOR:Concor;GMRAIRPORT:GMR Airports;INDIGO:IndiGo"),
  ...U("Metals, Cement & Realty", "TATASTEEL:Tata Steel;JSWSTEEL:JSW Steel;HINDALCO:Hindalco;VEDL:Vedanta;HINDZINC:Hindustan Zinc;NATIONALUM:NALCO;NMDC:NMDC;JINDALSTEL:Jindal Steel;ULTRACEMCO:UltraTech Cement;GRASIM:Grasim;AMBUJACEM:Ambuja Cement;SHREECEM:Shree Cement;DLF:DLF;GODREJPROP:Godrej Properties;OBEROIRLTY:Oberoi Realty;PRESTIGE:Prestige Estates;PHOENIXLTD:Phoenix Mills"),
  ...U("Telecom, Chem & Media", "BHARTIARTL:Bharti Airtel;IDEA:Vodafone Idea;ADANIENT:Adani Enterprises;ADANIPORTS:Adani Ports;DEEPAKNTR:Deepak Nitrite;UPL:UPL;SRF:SRF;ASTRAL:Astral;SUPREMEIND:Supreme Industries;VOLTAS:Voltas;BLUESTARCO:Blue Star;CROMPTON:Crompton;INDHOTEL:Indian Hotels;PVRINOX:PVR Inox;SUNTV:Sun TV"),
];
// Common old/alias names users type -> current tradable symbol.
const ALIASES: Record<string, string> = {
  ZOMATO: "ETERNAL.NS", TATAMOTORS: "TMPV.NS", HDFC: "HDFCBANK.NS",
  SBI: "SBIN.NS", "M&M": "M&M.NS", MAHINDRA: "M&M.NS", LNT: "LT.NS",
  HUL: "HINDUNILVR.NS", AIRTEL: "BHARTIARTL.NS", JIO: "JIOFIN.NS",
};

// ---------- Execution cost engine (Phase 0 of the professional roadmap) ----------
// Itemised NSE delivery cost stack, replacing the old flat 0.12%/side guess.
// Rates: Dec-2026 secondary sources citing Zerodha/NSE circulars (research
// report 2026-12-27, index-only evidence) — re-verify against official
// circulars before any live use; historical rates differ. Brokerage assumed
// ₹0 (discount-broker delivery); other brokers differ.
//   STT 0.1% buy + 0.1% sell · stamp duty 0.015% buy only
//   NSE transaction 0.00307%/side · SEBI fee 0.0001%/side (₹10/crore)
//   GST 18% on (exchange + SEBI) · DP flat ₹15.34 per scrip per sell-day
// Round trip ≈ 22.2bp + DP/position value (flat DP punishes small positions).
// Implicit cost: half-spread tier by liquidity + square-root market impact
// (impact_bps ≈ 0.5 · σ_daily_bps · sqrt(Q/ADV)); at retail size impact is
// usually smaller than half-spread. Turnover budget is a design constraint:
// turning over 100% of the book monthly costs ~2.7%/yr statutory alone.
const DP_CHARGE_INR = 15.34;
function explicitCostInr(side: "BUY" | "SELL", valueInr: number): number {
  if (valueInr <= 0) return 0;
  const stt = valueInr * 0.001;
  const stamp = side === "BUY" ? valueInr * 0.00015 : 0;
  const exchange = valueInr * 0.0000307;
  const sebi = valueInr * 0.000001;
  const gst = (exchange + sebi) * 0.18;
  const dp = side === "SELL" ? DP_CHARGE_INR : 0;
  return stt + stamp + exchange + sebi + gst + dp;
}
function halfSpreadBps(avgTradedValueInr: number | null): number {
  if (avgTradedValueInr == null) return 15;
  if (avgTradedValueInr >= 50e7) return 2;   // ≥ ₹50cr/day
  if (avgTradedValueInr >= 10e7) return 5;   // ≥ ₹10cr/day
  return 15;
}
function impactBps(orderValueInr: number, avgTradedValueInr: number | null, dailyVolPct: number | null): number {
  if (!avgTradedValueInr || avgTradedValueInr <= 0 || orderValueInr <= 0) return 0;
  const sigmaBps = (dailyVolPct ?? 2) * 100;
  return 0.5 * sigmaBps * Math.sqrt(orderValueInr / avgTradedValueInr);
}
// Total cost of one side as a fraction of order value (explicit + implicit).
function executionCostFraction(
  side: "BUY" | "SELL", orderValueInr: number,
  avgTradedValueInr: number | null, dailyVolPct: number | null,
): number {
  if (orderValueInr <= 0) return 0;
  const explicit = explicitCostInr(side, orderValueInr) / orderValueInr;
  const implicit = (halfSpreadBps(avgTradedValueInr) + impactBps(orderValueInr, avgTradedValueInr, dailyVolPct)) / 10000;
  return explicit + implicit;
}
// Liquidity/vol context from bars up to index idx (causal: no future bars).
function liquidityAt(bars: Bar[], idx: number): { advInr: number | null; dailyVolPct: number | null } {
  const recent = bars.slice(Math.max(0, idx - 19), idx + 1).filter((b) => b.volume != null);
  const advInr = recent.length
    ? recent.reduce((s, b) => s + (b.volume ?? 0) * b.close, 0) / recent.length : null;
  const closes = bars.slice(0, idx + 1).map((b) => b.close);
  const rets = logReturns(closes, closes.length - 1, 60);
  return { advInr, dailyVolPct: rets.length >= 10 ? stdev(rets) * 100 : null };
}
// Circuit-lock proxy: high = low = close with a large move vs previous close
// means the price band locked and the other side of the book was empty —
// a real order would likely not fill. Bands are 2/5/10/20% (non-F&O), so a
// ≥4.8% locked move is treated as no-fill (conservative, labelled a proxy).
function circuitLocked(bars: Bar[], idx: number): "upper" | "lower" | null {
  const b = bars[idx], prev = bars[idx - 1];
  if (!b || !prev || b.high == null || b.low == null) return null;
  if (b.high !== b.low || b.high !== b.close) return null;
  const movePct = ((b.close - prev.close) / prev.close) * 100;
  if (movePct >= 4.8) return "upper";
  if (movePct <= -4.8) return "lower";
  return null;
}

type Bar = { date: string; open: number | null; high: number | null; low: number | null; close: number; volume: number | null };
type Strategy = "combo" | "trend" | "rsi" | "momentum" | "multifactor";
const STRATEGY_IDS: Strategy[] = ["combo","trend","rsi","momentum","multifactor"];

const round2 = (n: number) => Math.round(n * 100) / 100;

function sma(values: number[], period: number, end = values.length - 1): number | null {
  if (end + 1 < period) return null;
  let s = 0;
  for (let i = end - period + 1; i <= end; i++) s += values[i] ?? 0;
  return s / period;
}
function emaSeries(values: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const out: number[] = [];
  let prev = values[0] ?? 0;
  values.forEach((v, i) => { prev = i === 0 ? v : v * k + prev * (1 - k); out.push(prev); });
  return out;
}
function rsi(values: number[], period = 14, end = values.length - 1): number | null {
  if (end < period) return null;
  let gain = 0, loss = 0;
  for (let i = end - period + 1; i <= end; i++) {
    const d = (values[i] ?? 0) - (values[i - 1] ?? 0);
    if (d > 0) gain += d; else loss -= d;
  }
  if (loss === 0) return 100;
  const rs = gain / period / (loss / period);
  return 100 - 100 / (1 + rs);
}

export type Indicators = {
  price: number | null; sma20: number | null; sma50: number | null; rsi14: number | null;
  momentum20: number | null; macdHist: number | null; score: number; signal: string; reasons: string[];
};

function indicators(bars: Bar[], priceOverride?: number | null): Indicators {
  const closes = bars.map((b) => b.close);
  const price = priceOverride ?? closes[closes.length - 1] ?? null;
  const s20 = sma(closes, 20), s50 = sma(closes, 50), r = rsi(closes);
  const mom = closes.length > 20 && closes[closes.length - 21]
    ? (((closes[closes.length - 1] ?? 0) / (closes[closes.length - 21] ?? 1)) - 1) * 100 : null;
  let macdHist: number | null = null;
  if (closes.length >= 35) {
    const e12 = emaSeries(closes, 12), e26 = emaSeries(closes, 26);
    const macd = closes.map((_, i) => (e12[i] ?? 0) - (e26[i] ?? 0));
    const sig = emaSeries(macd, 9);
    macdHist = (macd[macd.length - 1] ?? 0) - (sig[sig.length - 1] ?? 0);
  }
  let score = 0; const reasons: string[] = [];
  if (s20 != null && s50 != null) {
    if (s20 > s50) { score += 25; reasons.push("Uptrend: 20-day average above 50-day"); }
    else { score -= 25; reasons.push("Downtrend: 20-day average below 50-day"); }
  }
  if (price != null && s20 != null) {
    if (price > s20) { score += 15; reasons.push("Price above 20-day average"); }
    else { score -= 15; reasons.push("Price below 20-day average"); }
  }
  if (r != null) {
    if (r < 30) { score += 15; reasons.push(`RSI ${r.toFixed(0)} — oversold, bounce possible`); }
    else if (r > 70) { score -= 15; reasons.push(`RSI ${r.toFixed(0)} — overbought, stretched`); }
    else if (r >= 50) { score += 5; reasons.push(`RSI ${r.toFixed(0)} — buyers in control`); }
    else { score -= 5; reasons.push(`RSI ${r.toFixed(0)} — sellers in control`); }
  }
  if (mom != null) {
    const m = Math.max(-20, Math.min(20, mom));
    score += m; reasons.push(`20-day momentum ${mom >= 0 ? "+" : ""}${mom.toFixed(1)}%`);
  }
  if (macdHist != null) {
    if (macdHist > 0) { score += 10; reasons.push("MACD momentum turning up"); }
    else { score -= 10; reasons.push("MACD momentum turning down"); }
  }
  score = Math.max(-100, Math.min(100, Math.round(score)));
  const signal = score >= 35 ? "BUY" : score >= 15 ? "WATCH" : score <= -35 ? "SELL" : score <= -15 ? "AVOID" : "HOLD";
  return { price, sma20: s20, sma50: s50, rsi14: r, momentum20: mom, macdHist, score, signal, reasons };
}

// Strategy entry/exit evaluated at bar index i using closes up to i.
function strategySignal(strategy: Strategy, closes: number[], i: number): "buy" | "sell" | "hold" {
  const slice = closes.slice(0, i + 1);
  const price = closes[i] ?? 0;
  const s20 = sma(closes, 20, i), s50 = sma(closes, 50, i), r = rsi(closes, 14, i);
  const mom = i >= 20 && closes[i - 20] ? (price / (closes[i - 20] ?? 1) - 1) * 100 : null;
  if (strategy === "trend") {
    if (s20 != null && s50 != null && s20 > s50 && price > s20) return "buy";
    if (s20 != null && s50 != null && s20 < s50) return "sell";
    return "hold";
  }
  if (strategy === "rsi") {
    if (r != null && r < 35) return "buy";
    if (r != null && r > 65) return "sell";
    return "hold";
  }
  if (strategy === "momentum") {
    if (mom != null && mom > 5 && s20 != null && price > s20) return "buy";
    if (mom != null && mom < 0) return "sell";
    return "hold";
  }
  // multifactor is ranked cross-sectionally in the engines; on a single
  // series it falls back to the combo score (labelled as such in the UI).
  const ind = indicators(slice.map((c) => ({ date: "", open: null, high: null, low: null, close: c, volume: null })));
  if (ind.score >= 35) return "buy";
  if (ind.score <= -10) return "sell";
  return "hold";
}

function marketOpenIST(now = new Date()): boolean {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = get("weekday");
  if (day === "Sat" || day === "Sun") return false;
  const mins = Number(get("hour")) * 60 + Number(get("minute"));
  return mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30;
}

async function ensureSettings(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.settings).where(eq(schema.settings.id, 1));
  if (rows[0]) return rows[0];
  const [row] = await db.insert(schema.settings).values({ id: 1, cash: 100000, initialCapital: 100000 }).returning();
  if (!row) throw new Error("Could not create paper portfolio");
  await db.insert(schema.equitySnapshots).values({ equity: 100000, cash: 100000, holdingsValue: 0 });
  await db.insert(schema.algoLogs).values({ message: "Paper portfolio created with ₹1,00,000 virtual capital. No real money, no broker." });
  return row;
}

type FinanceContent = {
  resolved: { matched: string };
  instrument: null | {
    name: string; symbol: string | null; price: number | null; currency: string | null;
    change_percent: number | null; as_of: string | null;
    market_cap: number | null; week_52_high: number | null; week_52_low: number | null;
    history?: { points: { date: string | null; open: number | null; high: number | null; low: number | null; close: number | null; volume: number | null }[] };
  };
};

// Fetch one instrument and upsert it into quote_cache under `symbol`.
// priceDate = date of the last daily bar (the trading day the price belongs
// to). The feed's as_of is merely when it was crawled/fetched — showing that
// as the quote time on a weekend was the bug Rohan spotted, so the UI now
// labels price date and fetch time separately.
async function fetchAndStore(ctx: Ctx, symbol: string, fetchQuery: string): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const since = new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10);
  const res = await ctx.tool.finance_ticker(fetchQuery, { interval: "1d", since });
  const content = res.content as unknown as FinanceContent;
  const inst = content.instrument;
  if (!inst || content.resolved.matched === "none" || inst.price == null) return false;
  // When fetched via a name token, make sure it resolved to this instrument.
  if (fetchQuery !== symbol && inst.symbol && inst.symbol !== symbol) return false;
  const bars: Bar[] = (inst.history?.points ?? [])
    .filter((p) => p.date && p.close != null)
    .map((p) => ({ date: p.date as string, open: p.open ?? null, high: p.high ?? null, low: p.low ?? null, close: p.close as number, volume: p.volume ?? null }));
  const values = {
    symbol, name: inst.name, price: inst.price,
    changePct: inst.change_percent ?? null, asOf: inst.as_of ?? null,
    marketCap: inst.market_cap ?? null, week52High: inst.week_52_high ?? null, week52Low: inst.week_52_low ?? null,
    priceDate: bars[bars.length - 1]?.date ?? null,
    historyJson: JSON.stringify(bars), fetchedAt: new Date(),
  };
  const existing = await db.select().from(schema.quoteCache).where(eq(schema.quoteCache.symbol, symbol));
  if (existing[0]) await db.update(schema.quoteCache).set(values).where(eq(schema.quoteCache.symbol, symbol));
  else await db.insert(schema.quoteCache).values(values);
  return true;
}

// The full scan list: built-in universe + user-added stocks.
async function scanList(ctx: Ctx): Promise<(UniverseEntry & { custom: boolean })[]> {
  const db = ctx.db<typeof schema>();
  const custom = await db.select().from(schema.userStocks);
  const known = new Set(UNIVERSE.map((u) => u.symbol));
  return [
    ...UNIVERSE.map((u) => ({ ...u, custom: false })),
    ...custom.filter((c) => !known.has(c.symbol))
      .map((c) => ({ symbol: c.symbol, label: c.label, sector: "My added", fetchQuery: c.fetchQuery, custom: true })),
  ];
}

async function refreshQuotes(ctx: Ctx, only?: Set<string>): Promise<{ ok: number; failed: string[] }> {
  const list = (await scanList(ctx)).filter((w) => !only || only.has(w.symbol));
  let ok = 0; const failed: string[] = [];
  // Chunked parallel fetch: ~150 symbols refresh in a few seconds without
  // bursting the provider all at once.
  for (let i = 0; i < list.length; i += 40) {
    await Promise.all(list.slice(i, i + 40).map(async (w) => {
      try {
        if (await fetchAndStore(ctx, w.symbol, w.fetchQuery ?? w.symbol)) ok++;
        else failed.push(w.symbol);
      } catch { failed.push(w.symbol); }
    }));
  }
  return { ok, failed };
}

async function loadQuotes(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const [rows, list, holds] = await Promise.all([
    db.select().from(schema.quoteCache), scanList(ctx), db.select().from(schema.holdings),
  ]);
  const map = new Map(rows.map((r) => [r.symbol, r]));
  const entries = [...list];
  // A held stock must always be valued, even if it was removed from the list.
  for (const h of holds) {
    if (!entries.some((e) => e.symbol === h.symbol))
      entries.push({ symbol: h.symbol, label: h.symbol.replace(/\.(NS|BO)$/, ""), sector: "My added", custom: true });
  }
  return entries.map((w) => {
    const row = map.get(w.symbol);
    let bars: Bar[] = [];
    try { bars = row ? (JSON.parse(row.historyJson) as Bar[]) : []; } catch { bars = []; }
    const recent = bars.slice(-20).filter((b) => b.volume != null);
    const avgTradedValueCr = recent.length
      ? round2(recent.reduce((s, b) => s + (b.volume ?? 0) * b.close, 0) / recent.length / 1e7) : null;
    return {
      ...w, name: row?.name ?? w.label, price: row?.price ?? null, changePct: row?.changePct ?? null,
      asOf: row?.asOf ?? null, fetchedAt: row?.fetchedAt ?? null,
      marketCap: row?.marketCap ?? null, week52High: row?.week52High ?? null, week52Low: row?.week52Low ?? null,
      priceDate: row?.priceDate ?? bars[bars.length - 1]?.date ?? null,
      avgTradedValueCr, bars,
    };
  });
}

async function snapshotEquity(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const s = await ensureSettings(ctx);
  const quotes = await loadQuotes(ctx);
  const priceOf = new Map(quotes.map((q) => [q.symbol, q.price]));
  const holds = await db.select().from(schema.holdings);
  const hv = holds.reduce((sum, h) => sum + h.qty * (priceOf.get(h.symbol) ?? h.avgPrice), 0);
  const equity = s.cash + hv;
  await db.insert(schema.equitySnapshots).values({ equity: round2(equity), cash: round2(s.cash), holdingsValue: round2(hv) });
  return { equity, holdingsValue: hv, cash: s.cash };
}

async function log(ctx: Ctx, message: string) {
  await ctx.db<typeof schema>().insert(schema.algoLogs).values({ message });
}

// Execute a paper fill. Returns error string or null.
async function paperFill(ctx: Ctx, symbol: string, side: "BUY" | "SELL", qty: number, price: number, reason: string, source: string): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const s = await ensureSettings(ctx);
  const gross = qty * price;
  // Itemised explicit charges + implicit spread/impact from the stock's own
  // liquidity (see cost engine above). Falls back to the widest spread tier
  // when no bars are cached.
  const quoteRow = (await db.select().from(schema.quoteCache).where(eq(schema.quoteCache.symbol, symbol)))[0];
  let fillBars: Bar[] = [];
  try { fillBars = quoteRow ? (JSON.parse(quoteRow.historyJson) as Bar[]) : []; } catch { fillBars = []; }
  const liq = fillBars.length ? liquidityAt(fillBars, fillBars.length - 1) : { advInr: null, dailyVolPct: null };
  const charges = round2(gross * executionCostFraction(side, gross, liq.advInr, liq.dailyVolPct));
  const holds = await db.select().from(schema.holdings).where(eq(schema.holdings.symbol, symbol));
  const hold = holds[0];
  if (side === "BUY") {
    if (gross + charges > s.cash) return `Not enough paper cash: need ₹${Math.round(gross + charges).toLocaleString("en-IN")}, have ₹${Math.round(s.cash).toLocaleString("en-IN")}`;
    const newQty = (hold?.qty ?? 0) + qty;
    const newAvg = hold ? (hold.qty * hold.avgPrice + gross) / newQty : price;
    await db.update(schema.settings).set({ cash: round2(s.cash - gross - charges) }).where(eq(schema.settings.id, 1));
    if (hold) await db.update(schema.holdings).set({ qty: newQty, avgPrice: round2(newAvg) }).where(eq(schema.holdings.symbol, symbol));
    else await db.insert(schema.holdings).values({ symbol, qty, avgPrice: price, source });
    await db.insert(schema.trades).values({ symbol, side, qty, price, charges, pnl: null, reason, source });
  } else {
    if (!hold || hold.qty < qty) return `You hold ${hold?.qty ?? 0} shares of ${symbol.replace(".NS", "")} in paper portfolio`;
    const pnl = round2((price - hold.avgPrice) * qty - charges);
    await db.update(schema.settings).set({ cash: round2(s.cash + gross - charges) }).where(eq(schema.settings.id, 1));
    if (hold.qty === qty) await db.delete(schema.holdings).where(eq(schema.holdings.symbol, symbol));
    else await db.update(schema.holdings).set({ qty: hold.qty - qty }).where(eq(schema.holdings.symbol, symbol));
    await db.insert(schema.trades).values({ symbol, side, qty, price, charges, pnl, reason, source });
  }
  return null;
}

async function runAlgoEngine(ctx: Ctx, trigger: string): Promise<string[]> {
  const db = ctx.db<typeof schema>();
  const s = await ensureSettings(ctx);
  const actions: string[] = [];
  if (s.killSwitch) { const m = `Algo run (${trigger}) blocked: kill switch is ON.`; await log(ctx, m); return [m]; }
  const quotes = await loadQuotes(ctx);
  const withInd = quotes.filter((q) => q.price != null && q.bars.length >= 50)
    .map((q) => ({ ...q, ind: indicators(q.bars, q.price) }));
  if (!withInd.length) { const m = "Algo run skipped: no market data yet. Refresh first."; await log(ctx, m); return [m]; }
  const strategy = (STRATEGY_IDS.includes(s.strategy as Strategy) ? s.strategy : "combo") as Strategy;
  const regime = marketRegime(quotes);
  const peakSnap = (await db.select().from(schema.equitySnapshots).orderBy(asc(schema.equitySnapshots.id)))
    .reduce((m, x) => Math.max(m, x.equity), s.initialCapital);

  // Daily loss guard: compare equity to first snapshot of today (IST date)
  const { equity } = await snapshotEquity(ctx);
  const snaps = await db.select().from(schema.equitySnapshots).orderBy(asc(schema.equitySnapshots.id));
  const todayIST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const dayStart = snaps.find((x) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(x.createdAt) === todayIST);
  const dayLossPct = dayStart && dayStart.equity > 0 ? ((dayStart.equity - equity) / dayStart.equity) * 100 : 0;
  const dd = drawdownScalar(equity, Math.max(peakSnap, equity));
  const riskScalar = regime.exposureScalar * dd.scalar;
  actions.push(`Regime: ${regime.label} (breadth ${regime.breadthPct ?? "—"}% above 200DMA, universe ${regime.universeVs200Pct ?? "—"}% vs 200DMA, vol ${regime.vol20AnnPct ?? "—"}%). ${dd.note} New-position risk scalar: ${riskScalar.toFixed(2)}×.`);
  const buysBlocked = dayLossPct >= s.dailyLossLimitPct || dd.scalar === 0;
  if (dayLossPct >= s.dailyLossLimitPct) actions.push(`Daily loss limit hit (${dayLossPct.toFixed(2)}% ≥ ${s.dailyLossLimitPct}%) — no new buys today.`);

  // Exits first: stop-loss / take-profit / strategy sell
  let holds = await db.select().from(schema.holdings);
  for (const h of holds) {
    const q = withInd.find((x) => x.symbol === h.symbol);
    if (!q || q.price == null) continue;
    const pnlPct = ((q.price - h.avgPrice) / h.avgPrice) * 100;
    let reason: string | null = null;
    if (pnlPct <= -s.stopLossPct) reason = `Stop-loss hit (${pnlPct.toFixed(1)}%)`;
    else if (pnlPct >= s.takeProfitPct) reason = `Take-profit hit (+${pnlPct.toFixed(1)}%)`;
    else if (strategy === "multifactor") {
      const f = factorTable(quotes).find((x) => x.symbol === h.symbol);
      if (!f || f.rank > 75) reason = `multifactor rank decayed to #${f?.rank ?? "—"} (exit buffer >75)`;
    }
    else if (strategySignal(strategy, q.bars.map((b) => b.close), q.bars.length - 1) === "sell") reason = `${strategy} strategy exit signal (score ${q.ind.score})`;
    if (reason) {
      const err = await paperFill(ctx, h.symbol, "SELL", h.qty, q.price, reason, "algo");
      actions.push(err ?? `SOLD ${h.qty} × ${h.symbol.replace(".NS", "")} @ ₹${q.price} — ${reason}`);
    }
  }

  // Entries. Businessman rules on top of the signal: scan the whole liquid
  // universe, buy only the top-ranked, skip penny/illiquid names where
  // spreads and charges kill the edge, and never stack >2 positions in one
  // sector (one bad sector day should not sink the portfolio).
  let multifactorCooldown = false;
  if (strategy === "multifactor") {
    const recent = await db.select().from(schema.trades).orderBy(desc(schema.trades.id)).limit(50);
    const lastBuy = recent.find((x) => x.side === "BUY" && x.reason.includes("multifactor rank"));
    if (lastBuy && Date.now() - lastBuy.createdAt.getTime() < 20 * 86400000) {
      multifactorCooldown = true;
      actions.push("Multifactor rebalance cooldown: last factor buys were <20 days ago — factor strategies rebalance infrequently to avoid churn/costs. Exits (SL/TP/rank) still active.");
    }
  }
  if (!buysBlocked && !multifactorCooldown) {
    holds = await db.select().from(schema.holdings);
    const held = new Set(holds.map((h) => h.symbol));
    const sectorOf = new Map(withInd.map((q) => [q.symbol, q.sector]));
    const sectorCount = new Map<string, number>();
    for (const h of holds) {
      const sec = sectorOf.get(h.symbol) ?? "My added";
      sectorCount.set(sec, (sectorCount.get(sec) ?? 0) + 1);
    }
    const factorRank = strategy === "multifactor" ? new Map(factorTable(quotes).map((f) => [f.symbol, f])) : null;
    const signalled = withInd.filter((q) => {
      if (held.has(q.symbol)) return false;
      if (factorRank) { const f = factorRank.get(q.symbol); return !!f && f.rank <= 30 && f.composite > 0; }
      return strategySignal(strategy, q.bars.map((b) => b.close), q.bars.length - 1) === "buy";
    });
    const candidates = signalled
      .filter((q) => (q.price ?? 0) >= 20 && (q.avgTradedValueCr ?? 0) >= 2)
      .sort((a, b) => factorRank
        ? (factorRank.get(a.symbol)?.rank ?? 999) - (factorRank.get(b.symbol)?.rank ?? 999)
        : b.ind.score - a.ind.score);
    const skippedIlliquid = signalled.length - candidates.length;
    actions.push(`Scanned ${withInd.length} stocks: ${signalled.length} buy signals, ${candidates.length} passed liquidity/penny filter${skippedIlliquid ? ` (${skippedIlliquid} skipped as penny/illiquid)` : ""}.`);
    let slots = s.maxPositions - holds.length;
    const allocPct = Math.min(s.positionSizePct, s.maxPositionPct);
    for (const c of candidates) {
      if (slots <= 0) break;
      if (c.price == null) continue;
      if ((sectorCount.get(c.sector) ?? 0) >= 2) { actions.push(`Skipped ${c.label}: already 2 ${c.sector} positions (sector cap).`); continue; }
      // Pre-trade risk checks that REJECT (logged), never just warn:
      // stale quote, participation cap (order <=1% of avg daily traded value).
      if (!c.fetchedAt || Date.now() - c.fetchedAt.getTime() > 36 * 3600000) { actions.push(`REJECTED ${c.label}: stale quote (not refreshed in 36h).`); continue; }
      const fresh = await ensureSettings(ctx);
      const budget = Math.min((equity * allocPct * riskScalar) / 100, fresh.cash * 0.98);
      if (c.avgTradedValueCr != null && budget > c.avgTradedValueCr * 1e7 * 0.01) { actions.push(`REJECTED ${c.label}: order ₹${Math.round(budget).toLocaleString("en-IN")} exceeds 1% of avg daily traded value (participation cap).`); continue; }
      const qty = Math.floor(budget / c.price);
      if (qty < 1) { actions.push(`Skipped ${c.label}: 1 share (₹${c.price}) exceeds position budget ₹${Math.round(budget).toLocaleString("en-IN")}.`); continue; }
      const f = factorRank?.get(c.symbol);
      const why = f ? `multifactor rank #${f.rank} (momentum z ${f.momentumZ}, low-vol z ${f.lowVolZ}, trend z ${f.trendZ}); risk scalar ${riskScalar.toFixed(2)}×` : `score ${c.ind.score}: ${c.ind.reasons[0] ?? ""}`;
      const err = await paperFill(ctx, c.symbol, "BUY", qty, c.price, `${strategy} buy signal, ${why}`, "algo");
      if (!err) { actions.push(`BOUGHT ${qty} × ${c.label} (${c.sector}) @ ₹${c.price} — ${why}`); slots--; sectorCount.set(c.sector, (sectorCount.get(c.sector) ?? 0) + 1); }
      else actions.push(`Skipped ${c.label}: ${err}`);
    }
    if (!candidates.length) actions.push(`No tradeable ${strategy} buy signals across ${withInd.length} stocks today. Cash stays idle — that is also a decision.`);
  }
  await snapshotEquity(ctx);
  const summary = `Algo run (${trigger}, ${strategy}): ${actions.join(" | ")}`;
  await log(ctx, summary.slice(0, 1500));
  return actions;
}

// ---------- Backtest / hypothesis machinery ----------
type BtTrade = { entryDate: string; exitDate: string; entry: number; exit: number; retPct: number };
function backtestBars(bars: Bar[], strategy: Strategy, capital: number, allocPct: number, stopPct: number, takePct: number, fromIdx = 50) {
  const closes = bars.map((b) => b.close);
  let cash = capital, qty = 0, entryPrice = 0, entryDate = "";
  const trades: BtTrade[] = [];
  const curve: { date: string; equity: number; buyHold: number }[] = [];
  const bhQty = closes[fromIdx] ? (capital * allocPct / 100) / closes[fromIdx] : 0;
  const bhCash = capital - bhQty * (closes[fromIdx] ?? 0);
  let peak = capital, maxDD = 0;
  // Per-trade costs from the itemised engine (explicit stack + spread/impact
  // from this stock's liquidity at that date); circuit-locked days don't fill.
  const costFrac = (side: "BUY" | "SELL", value: number, idx: number) => {
    const liq = liquidityAt(bars, idx);
    return executionCostFraction(side, value, liq.advInr, liq.dailyVolPct);
  };
  for (let i = fromIdx; i < bars.length; i++) {
    const bar = bars[i]; if (!bar) continue;
    const price = bar.close;
    if (qty > 0) {
      const pnlPct = ((price - entryPrice) / entryPrice) * 100;
      const sig = strategySignal(strategy, closes, i);
      if ((pnlPct <= -stopPct || pnlPct >= takePct || sig === "sell") && circuitLocked(bars, i) !== "lower") {
        const sellFrac = costFrac("SELL", qty * price, i);
        const proceeds = qty * price * (1 - sellFrac);
        cash += proceeds;
        trades.push({ entryDate, exitDate: bar.date, entry: round2(entryPrice), exit: round2(price), retPct: round2(((price * (1 - sellFrac)) / entryPrice - 1) * 100) });
        qty = 0;
      }
    } else if (strategySignal(strategy, closes, i) === "buy" && circuitLocked(bars, i) !== "upper") {
      const budget = Math.min((cash * allocPct) / 100, cash * 0.98);
      const q = Math.floor(budget / price);
      if (q >= 1) {
        const buyFrac = costFrac("BUY", q * price, i);
        qty = q; entryPrice = price * (1 + buyFrac); entryDate = bar.date;
        cash -= q * price * (1 + buyFrac);
      }
    }
    const eq = cash + qty * price;
    peak = Math.max(peak, eq); maxDD = Math.max(maxDD, peak > 0 ? ((peak - eq) / peak) * 100 : 0);
    if (i % 2 === 0 || i === bars.length - 1) curve.push({ date: bar.date, equity: round2(eq), buyHold: round2(bhCash + bhQty * price) });
  }
  const last = bars[bars.length - 1];
  const finalEquity = cash + qty * (last?.close ?? 0);
  const wins = trades.filter((t) => t.retPct > 0).length;
  return {
    finalEquity: round2(finalEquity), returnPct: round2(((finalEquity / capital) - 1) * 100),
    buyHoldPct: last && closes[fromIdx] ? round2(((bhCash + bhQty * last.close) / capital - 1) * 100) : 0,
    trades, winRate: trades.length ? round2((wins / trades.length) * 100) : 0,
    maxDrawdownPct: round2(maxDD), curve, openPosition: qty > 0,
    from: bars[fromIdx]?.date ?? "", to: last?.date ?? "",
  };
}

// Hypothesis rules: event-style, fixed holding period, tested trade-by-trade.
type Hypo = { id: string; name: string; idea: string; legal: string; holdDays: number; trigger: (closes: number[], bars: Bar[], i: number) => boolean };
const HYPOTHESES: Hypo[] = [
  { id: "momentum", name: "Momentum (trend persistence)", holdDays: 20,
    idea: "Stocks that rose strongly over 3 months keep drifting up for a while — investors under-react to good news.",
    legal: "Public prices only. A documented academic effect, not a loophole in law.",
    trigger: (c, _b, i) => i >= 63 && c[i - 63] != null && ((c[i] ?? 0) / (c[i - 63] ?? 1) - 1) > 0.10 },
  { id: "meanrev", name: "Mean reversion (oversold bounce)", holdDays: 10,
    idea: "After a sharp fall (RSI under 30), prices often snap back part-way as panic selling exhausts.",
    legal: "Public prices only. You are providing liquidity to panicked sellers, which is legal and useful.",
    trigger: (c, _b, i) => { const r = rsi(c, 14, i); return r != null && r < 30; } },
  { id: "drift", name: "Post-jump drift (earnings-drift proxy)", holdDays: 20,
    idea: "After a big up-day (>3%, often results/news), the move often continues for weeks as the market digests it slowly. Tested with price jumps as a proxy — we have no earnings calendar feed.",
    legal: "Trading after public news is legal. Trading before it, on leaked results, is insider trading — never that.",
    trigger: (c, _b, i) => i >= 1 && c[i - 1] != null && ((c[i] ?? 0) / (c[i - 1] ?? 1) - 1) > 0.03 },
  { id: "volbreak", name: "Volatility breakout", holdDays: 15,
    idea: "A close above the 20-day high on expanding range can start a new leg up as sidelined money chases.",
    legal: "Public prices only. Breakout buying is a normal strategy; painting fake breakouts to trap others would be manipulation.",
    trigger: (c, b, i) => {
      if (i < 20) return false;
      const priorHigh = Math.max(...b.slice(i - 20, i).map((x) => x.high ?? x.close));
      return (c[i] ?? 0) > priorHigh;
    } },
  { id: "monthend", name: "Turn-of-month effect (rebalance proxy)", holdDays: 5,
    idea: "Index/fund rebalancing and salary inflows cluster near month-end, sometimes lifting prices in the first days of a month. Proxy only — true index-rebalance trades need constituent-change announcements we don't have.",
    legal: "Anticipating public, scheduled flows is legal. Front-running a specific client's pending order is not — different thing entirely.",
    trigger: (_c, b, i) => {
      const d = b[i]?.date ?? ""; const prev = b[i - 1]?.date ?? "";
      return d.slice(0, 7) !== prev.slice(0, 7) && prev !== "";
    } },
];

function testHypothesis(hypo: Hypo, allBars: { symbol: string; bars: Bar[] }[]) {
  type T = { retPct: number; oos: boolean };
  const results: T[] = [];
  // Round-trip cost from the itemised engine for a representative ₹20,000
  // position in a ₹10cr/day stock (explicit stack + spread/impact both sides).
  const costRoundTrip =
    executionCostFraction("BUY", 20000, 10e7, 2) + executionCostFraction("SELL", 20000, 10e7, 2);
  for (const { bars } of allBars) {
    const closes = bars.map((b) => b.close);
    const split = Math.floor(bars.length * 0.6);
    let cooldownUntil = -1;
    for (let i = 63; i < bars.length - hypo.holdDays; i++) {
      if (i <= cooldownUntil) continue;
      if (!hypo.trigger(closes, bars, i)) continue;
      const entry = closes[i] ?? 0, exit = closes[i + hypo.holdDays] ?? 0;
      if (!entry || !exit) continue;
      results.push({ retPct: ((exit / entry - 1) - costRoundTrip) * 100, oos: i >= split });
      cooldownUntil = i + hypo.holdDays;
    }
  }
  const agg = (list: T[]) => ({
    trades: list.length,
    avgRetPct: list.length ? round2(list.reduce((s, t) => s + t.retPct, 0) / list.length) : 0,
    winRate: list.length ? round2((list.filter((t) => t.retPct > 0).length / list.length) * 100) : 0,
    totalRetPct: round2(list.reduce((s, t) => s + t.retPct, 0)),
  });
  const inS = agg(results.filter((t) => !t.oos));
  const outS = agg(results.filter((t) => t.oos));
  let verdict = "Inconclusive";
  if (outS.trades < 8) verdict = "Too few out-of-sample trades to judge";
  else if (outS.avgRetPct > 0.3 && outS.winRate >= 50) verdict = "Held up out-of-sample (after costs) — worth paper-tracking, not proof";
  else if (outS.avgRetPct > 0) verdict = "Weakly positive out-of-sample — edge, if any, is thin";
  else verdict = "Failed out-of-sample after costs — do not trade this as-is";
  return { id: hypo.id, name: hypo.name, idea: hypo.idea, legal: hypo.legal, holdDays: hypo.holdDays, inSample: inS, outSample: outS, verdict };
}

// ---------- Last-5-trading-days walk-forward test ----------
// Honest replay of the algo over the most recent 5 trading days, exactly as
// it would have run live: start in cash at the close before the window,
// decide at each close using ONLY bars up to that close (no lookahead),
// fill at that close (same convention as the live paper desk, which runs
// after close), charge costs + slippage per side, and liquidate at the
// final close so the result is booked, not floating. The real paper
// portfolio is untouched — this is a read-only simulation.
type QuoteRow = Awaited<ReturnType<typeof loadQuotes>>[number];
type SettingsRow = Awaited<ReturnType<typeof ensureSettings>>;
type SimTrade = {
  date: string; side: string; symbol: string; label: string; sector: string;
  qty: number; price: number; charges: number; pnl: number | null; reason: string;
};

function simulateWindow(quotes: QuoteRow[], dates: string[], strategy: Strategy, capital: number, s: SettingsRow, windowLabel = "test", costMultiplier = 1) {
  // Per-trade costs from the itemised engine (explicit stack + spread/impact
  // from each stock's liquidity that day); costMultiplier=2 is the cost stress.
  const costFracAt = (q: QuoteRow, date: string, side: "BUY" | "SELL", value: number): number => {
    const idx = idxOf.get(q.symbol)?.get(date);
    const liq = idx != null ? liquidityAt(q.bars, idx) : { advInr: null, dailyVolPct: null };
    return executionCostFraction(side, value, liq.advInr, liq.dailyVolPct) * costMultiplier;
  };
  let noFills = 0;      // circuit-locked orders that could not fill
  let turnoverValue = 0; // one-way traded value, for turnover/cost-drag stats
  const allocPct = Math.min(s.positionSizePct, s.maxPositionPct);
  const idxOf = new Map(quotes.map((q) => [q.symbol, new Map(q.bars.map((b, i) => [b.date, i]))]));
  const closesOf = new Map(quotes.map((q) => [q.symbol, q.bars.map((b) => b.close)]));
  const priceAt = (q: QuoteRow, date: string): number | null => {
    const i = idxOf.get(q.symbol)?.get(date);
    if (i != null) return q.bars[i]?.close ?? null;
    let last: number | null = null;
    for (const b of q.bars) { if (b.date <= date) last = b.close; else break; }
    return last;
  };
  const avgTradedCrAt = (q: QuoteRow, idx: number): number => {
    const recent = q.bars.slice(Math.max(0, idx - 19), idx + 1).filter((b) => b.volume != null);
    return recent.length ? recent.reduce((sum, b) => sum + (b.volume ?? 0) * b.close, 0) / recent.length / 1e7 : 0;
  };

  let cash = capital;
  let totalCharges = 0;
  const positions = new Map<string, { qty: number; avgCost: number }>();
  const trades: SimTrade[] = [];
  const daily: { date: string; equity: number; dayPnl: number; holdings: number; note: string }[] = [];
  const equityAt = (date: string) => cash + [...positions.entries()].reduce((sum, [sym, p]) => {
    const q = quotes.find((x) => x.symbol === sym);
    return sum + p.qty * (q ? priceAt(q, date) ?? p.avgCost : p.avgCost);
  }, 0);

  const sell = (q: QuoteRow, date: string, price: number, reason: string) => {
    const pos = positions.get(q.symbol);
    if (!pos) return;
    const charges = pos.qty * price * costFracAt(q, date, "SELL", pos.qty * price);
    const proceeds = pos.qty * price - charges;
    cash += proceeds; totalCharges += charges; turnoverValue += pos.qty * price;
    trades.push({
      date, side: "SELL", symbol: q.symbol, label: q.label, sector: q.sector,
      qty: pos.qty, price: round2(price), charges: round2(charges),
      pnl: round2(proceeds - pos.qty * pos.avgCost), reason,
    });
    positions.delete(q.symbol);
  };

  let prevEquity = capital;
  // Decision closes: dates[0] is the close before the window; dates[1..4]
  // are the first four window closes. dates[5] is the final close.
  for (let d = 0; d < dates.length - 1; d++) {
    const date = dates[d] ?? "";
    const equityBefore = equityAt(date);
    const dayLossPct = d > 0 && prevEquity > 0 ? ((prevEquity - equityBefore) / prevEquity) * 100 : 0;
    const buysBlocked = dayLossPct >= s.dailyLossLimitPct;
    const notes: string[] = [];

    // Exits first, same order as the live engine.
    for (const sym of [...positions.keys()]) {
      const q = quotes.find((x) => x.symbol === sym);
      if (!q) continue;
      const idx = idxOf.get(sym)?.get(date);
      const price = priceAt(q, date);
      const pos = positions.get(sym);
      if (idx == null || price == null || !pos) continue;
      const pnlPct = ((price - pos.avgCost) / pos.avgCost) * 100;
      let reason: string | null = null;
      if (pnlPct <= -s.stopLossPct) reason = `Stop-loss hit (${pnlPct.toFixed(1)}%)`;
      else if (pnlPct >= s.takeProfitPct) reason = `Take-profit hit (+${pnlPct.toFixed(1)}%)`;
      else if (strategy === "multifactor" && d % 20 === 0) {
        // Factor strategies rebalance infrequently (NSE factor indices:
        // semi-annual/quarterly). Daily rank-chasing = churn = costs.
        const f = factorTable(quotes, date).find((x) => x.symbol === sym);
        if (!f || f.rank > 75) reason = `multifactor rank decayed to #${f?.rank ?? "—"} at rebalance (exit buffer >75)`;
      }
      else if (strategySignal(strategy, closesOf.get(sym) ?? [], idx) === "sell") reason = `${strategy} strategy exit signal`;
      if (reason && circuitLocked(q.bars, idx) === "lower") {
        noFills++; notes.push(`${q.label} lower-circuit locked — exit delayed, stop did not fill`);
      } else if (reason) { sell(q, date, price, reason); notes.push(`Sold ${q.label}`); }
    }

    if (!buysBlocked && !(strategy === "multifactor" && d % 20 !== 0)) {
      const sectorCount = new Map<string, number>();
      for (const sym of positions.keys()) {
        const sec = quotes.find((x) => x.symbol === sym)?.sector ?? "My added";
        sectorCount.set(sec, (sectorCount.get(sec) ?? 0) + 1);
      }
      const factorRank = strategy === "multifactor"
        ? new Map(factorTable(quotes, date).map((f) => [f.symbol, f]))
        : null;
      const candidates = quotes
        .filter((q) => !positions.has(q.symbol))
        .flatMap((q) => {
          const idx = idxOf.get(q.symbol)?.get(date);
          if (idx == null || idx < 50) return [];
          const price = q.bars[idx]?.close ?? null;
          if (price == null || price < 20 || avgTradedCrAt(q, idx) < 2) return [];
          if (circuitLocked(q.bars, idx) === "upper") { noFills++; return []; }
          if (factorRank) {
            const f = factorRank.get(q.symbol);
            // NSE-style buffer: only top-30 composite ranks may enter.
            if (!f || f.rank > 30 || f.composite <= 0) return [];
            return [{ q, price, score: Math.round(f.composite * 40), reason: `multifactor rank #${f.rank} (momentum z ${f.momentumZ}, low-vol z ${f.lowVolZ}, trend z ${f.trendZ})` }];
          }
          if (strategySignal(strategy, closesOf.get(q.symbol) ?? [], idx) !== "buy") return [];
          const ind = indicators(q.bars.slice(0, idx + 1), price);
          return [{ q, price, score: ind.score, reason: ind.reasons[0] ?? "" }];
        })
        .sort((a, b) => b.score - a.score);
      let slots = s.maxPositions - positions.size;
      const equityNow = equityAt(date);
      for (const c of candidates) {
        if (slots <= 0) break;
        if ((sectorCount.get(c.q.sector) ?? 0) >= 2) continue;
        const budget = Math.min((equityNow * allocPct) / 100, cash * 0.98);
        let qty = Math.floor(budget / c.price);
        const buyFrac = costFracAt(c.q, date, "BUY", Math.max(qty, 1) * c.price);
        while (qty >= 1 && qty * c.price * (1 + buyFrac) > cash) qty--;
        if (qty < 1) continue;
        const charges = qty * c.price * buyFrac;
        cash -= qty * c.price + charges; totalCharges += charges; turnoverValue += qty * c.price;
        positions.set(c.q.symbol, { qty, avgCost: c.price * (1 + buyFrac) });
        trades.push({
          date, side: "BUY", symbol: c.q.symbol, label: c.q.label, sector: c.q.sector,
          qty, price: round2(c.price), charges: round2(charges), pnl: null,
          reason: `${strategy} buy signal, score ${c.score}: ${c.reason}`,
        });
        sectorCount.set(c.q.sector, (sectorCount.get(c.q.sector) ?? 0) + 1);
        slots--; notes.push(`Bought ${c.q.label}`);
      }
      if (!candidates.length) notes.push("No buy signals — cash idle");
    } else {
      notes.push(`Daily loss limit (${dayLossPct.toFixed(2)}%) — buys blocked`);
    }

    const equityAfter = equityAt(date);
    daily.push({
      date, equity: round2(equityAfter),
      dayPnl: round2(equityAfter - (d === 0 ? capital : prevEquity)),
      holdings: positions.size,
      note: d === 0 ? `Start (close before window): ${notes.join(", ") || "no trades"}` : notes.join(", ") || "Held positions, no trades",
    });
    prevEquity = equityAfter;
  }

  const finalDate = dates[dates.length - 1] ?? "";
  const markedEquity = equityAt(finalDate);
  const openAtEnd = [...positions.entries()].map(([sym, p]) => {
    const q = quotes.find((x) => x.symbol === sym);
    const price = q ? priceAt(q, finalDate) : null;
    return {
      symbol: sym, label: q?.label ?? sym, qty: p.qty,
      avgCost: round2(p.avgCost), price: price != null ? round2(price) : null,
      pnlPct: price != null ? round2(((price - p.avgCost) / p.avgCost) * 100) : 0,
    };
  });
  for (const sym of [...positions.keys()]) {
    const q = quotes.find((x) => x.symbol === sym);
    const price = q ? priceAt(q, finalDate) : null;
    if (q && price != null) sell(q, finalDate, price, `End of ${windowLabel} — liquidated to book the result`);
  }
  const finalEquity = cash;
  daily.push({
    date: finalDate, equity: round2(finalEquity),
    dayPnl: round2(finalEquity - prevEquity), holdings: 0,
    note: openAtEnd.length ? `Liquidated ${openAtEnd.length} position(s) at close — result booked` : "Ended in cash",
  });
  const closed = trades.filter((t) => t.pnl != null);
  // Risk stats from the daily equity path (starting capital included).
  let peak = capital, maxDrawdownPct = 0;
  for (const day of daily) {
    peak = Math.max(peak, day.equity);
    if (peak > 0) maxDrawdownPct = Math.max(maxDrawdownPct, ((peak - day.equity) / peak) * 100);
  }
  const windowDays = daily.slice(1);
  const best = windowDays.reduce((a, b) => (b.dayPnl > a.dayPnl ? b : a), windowDays[0] ?? { date: finalDate, dayPnl: 0 });
  const worst = windowDays.reduce((a, b) => (b.dayPnl < a.dayPnl ? b : a), windowDays[0] ?? { date: finalDate, dayPnl: 0 });
  return {
    finalEquity: round2(finalEquity), markedEquity: round2(markedEquity),
    pnl: round2(finalEquity - capital),
    pnlPct: capital ? round2(((finalEquity / capital) - 1) * 100) : 0,
    totalCharges: round2(totalCharges), trades, daily, openAtEnd, noFills,
    turnoverPct: capital ? round2((turnoverValue / capital) * 100) : 0,
    costDragBps: capital ? round2((totalCharges / capital) * 10000) : 0,
    closedTrades: closed.length,
    wins: closed.filter((t) => (t.pnl ?? 0) > 0).length,
    maxDrawdownPct: round2(maxDrawdownPct),
    bestDay: { date: best.date, pnl: round2(best.dayPnl) },
    worstDay: { date: worst.date, pnl: round2(worst.dayPnl) },
  };
}


// ---------- Professional quant layer (research-backed, price factors only) ----------
// Factor definitions follow the spirit of NSE Indices' Nifty500 Multifactor
// MQVLv 50 (momentum = 6/12-month return adjusted for volatility; low vol =
// SD of daily log returns over 1 year), restricted to what our feed honestly
// carries: prices + volume. Quality (ROE, D/E, EPS stability) and value
// (E/P, B/P, S/P, yield) need point-in-time fundamentals we do NOT have, so
// they are shown as unavailable rather than faked. Composite = equal-weight
// winsorised z-scores, NSE-style buffers (enter top ranks, exit far below).
type FactorRow = {
  symbol: string; label: string; sector: string; price: number | null;
  momentumZ: number; lowVolZ: number; trendZ: number; composite: number; rank: number;
  mom6Pct: number | null; mom12Pct: number | null; volAnnPct: number | null;
  above200: boolean | null; avgTradedValueCr: number | null;
};
function logReturns(closes: number[], end: number, n: number): number[] {
  const out: number[] = [];
  for (let i = Math.max(1, end - n + 1); i <= end; i++) {
    const a = closes[i - 1], b = closes[i];
    if (a && b) out.push(Math.log(b / a));
  }
  return out;
}
function stdev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((s, x) => s + x, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
}
function zscores(values: (number | null)[]): number[] {
  const present = values.filter((v): v is number => v != null && Number.isFinite(v));
  const m = present.length ? present.reduce((s, x) => s + x, 0) / present.length : 0;
  const sd = stdev(present) || 1;
  // Winsorise at +/-3 sigma so one freak stock cannot dominate the ranking.
  return values.map((v) => (v == null || !Number.isFinite(v) ? 0 : Math.max(-3, Math.min(3, (v - m) / sd))));
}
// Cross-sectional factor table as of each stock's bar index (default: latest).
function factorTable(quotes: QuoteRow[], asOfDate?: string): FactorRow[] {
  const raw = quotes.flatMap((q) => {
    let idx = q.bars.length - 1;
    if (asOfDate) {
      idx = -1;
      for (let i = 0; i < q.bars.length; i++) if ((q.bars[i]?.date ?? "") <= asOfDate) idx = i;
    }
    if (idx < 126) return [];
    const closes = q.bars.map((b) => b.close);
    const price = closes[idx] ?? null;
    if (price == null) return [];
    const ret = (n: number) => (idx >= n && closes[idx - n] ? (price / (closes[idx - n] as number) - 1) * 100 : null);
    const mom6 = ret(126), mom12 = ret(252) ?? ret(189);
    const volAnn = stdev(logReturns(closes, idx, 250)) * Math.sqrt(252) * 100;
    const volAdjMom = volAnn > 0 && (mom6 != null || mom12 != null)
      ? (((mom6 ?? 0) + (mom12 ?? mom6 ?? 0)) / 2) / volAnn : null;
    const sma200 = sma(closes, 200, idx);
    const trend = sma200 ? (price / sma200 - 1) * 100 : null;
    return [{ q, price, mom6, mom12, volAnn, volAdjMom, trend, above200: sma200 ? price > sma200 : null }];
  });
  const mz = zscores(raw.map((r) => r.volAdjMom));
  const lz = zscores(raw.map((r) => (r.volAnn > 0 ? -r.volAnn : null)));
  const tz = zscores(raw.map((r) => r.trend));
  const rows: FactorRow[] = raw.map((r, i) => ({
    symbol: r.q.symbol, label: r.q.label, sector: r.q.sector, price: r.price,
    momentumZ: round2(mz[i] ?? 0), lowVolZ: round2(lz[i] ?? 0), trendZ: round2(tz[i] ?? 0),
    composite: round2(((mz[i] ?? 0) + (lz[i] ?? 0) + (tz[i] ?? 0)) / 3),
    rank: 0, mom6Pct: r.mom6 != null ? round2(r.mom6) : null,
    mom12Pct: r.mom12 != null ? round2(r.mom12) : null,
    volAnnPct: round2(r.volAnn), above200: r.above200, avgTradedValueCr: r.q.avgTradedValueCr,
  }));
  rows.sort((a, b) => b.composite - a.composite);
  rows.forEach((r, i) => { r.rank = i + 1; });
  return rows;
}

// Market regime as a RISK SCALER, never a return oracle: universe breadth
// (% above 200DMA), equal-weight universe trend vs its 200DMA, and 20-day
// realised vol of the equal-weight universe. Pre-committed exposure ladder.
type Regime = { label: string; exposureScalar: number; breadthPct: number | null; universeVs200Pct: number | null; vol20AnnPct: number | null; note: string };
function universeSeries(quotes: QuoteRow[]): { date: string; level: number }[] {
  const byDate = new Map<string, number[]>();
  for (const q of quotes) {
    const base = q.bars[0]?.close;
    if (!base) continue;
    for (const b of q.bars) {
      const arr = byDate.get(b.date) ?? [];
      arr.push((b.close / base) * 100);
      byDate.set(b.date, arr);
    }
  }
  return [...byDate.entries()]
    .filter(([, xs]) => xs.length >= 20)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, xs]) => ({ date, level: xs.reduce((s, x) => s + x, 0) / xs.length }));
}
function marketRegime(quotes: QuoteRow[]): Regime {
  const factors = factorTable(quotes);
  const withTrend = factors.filter((f) => f.above200 != null);
  const breadthPct = withTrend.length ? round2((withTrend.filter((f) => f.above200).length / withTrend.length) * 100) : null;
  const series = universeSeries(quotes);
  const levels = series.map((x) => x.level);
  const last = levels[levels.length - 1] ?? null;
  const sma200 = sma(levels, 200);
  const vs200 = last != null && sma200 ? round2((last / sma200 - 1) * 100) : null;
  const vol20 = levels.length > 21 ? round2(stdev(logReturns(levels, levels.length - 1, 20)) * Math.sqrt(252) * 100) : null;
  let label = "Neutral", scalar = 0.7;
  if (breadthPct != null && vs200 != null) {
    if (breadthPct >= 55 && vs200 > 0 && (vol20 ?? 0) < 22) { label = "Risk-on (broad uptrend)"; scalar = 1; }
    else if (breadthPct < 35 || vs200 < -5 || (vol20 ?? 0) >= 30) { label = "Risk-off (weak breadth / high vol)"; scalar = 0.4; }
  }
  return {
    label, exposureScalar: scalar, breadthPct, universeVs200Pct: vs200, vol20AnnPct: vol20,
    note: `Exposure scalar ${scalar}× applied to new position sizes. Regime scales risk; it does not predict returns. Rules: risk-on needs breadth ≥55% above 200DMA, universe above its 200DMA, 20d vol <22%; risk-off if breadth <35%, universe >5% below 200DMA, or vol ≥30%.`,
  };
}

// Drawdown ladder (pre-committed de-risking): -5% from peak halves new risk,
// -10% quarters it, -15% halts new buys for human review.
function drawdownScalar(equity: number, peakEquity: number): { scalar: number; drawdownPct: number; note: string } {
  const dd = peakEquity > 0 ? Math.max(0, ((peakEquity - equity) / peakEquity) * 100) : 0;
  if (dd >= 15) return { scalar: 0, drawdownPct: round2(dd), note: `Drawdown ${dd.toFixed(1)}% ≥15% — new buys HALTED, human review required.` };
  if (dd >= 10) return { scalar: 0.25, drawdownPct: round2(dd), note: `Drawdown ${dd.toFixed(1)}% ≥10% — new risk quartered.` };
  if (dd >= 5) return { scalar: 0.5, drawdownPct: round2(dd), note: `Drawdown ${dd.toFixed(1)}% ≥5% — new risk halved.` };
  return { scalar: 1, drawdownPct: round2(dd), note: `Drawdown from peak ${dd.toFixed(1)}% — full risk budget.` };
}

async function recordTrial(ctx: Ctx, kind: string, detail: string, resultPct: number | null) {
  try {
    await ctx.db<typeof schema>().insert(schema.trialLedger).values({ kind, detail: detail.slice(0, 400), resultPct });
  } catch { /* ledger must never break the run it records */ }
}
// Deflated Sharpe (Bailey & Lopez de Prado): probability the true Sharpe > 0
// after correcting for how many trials were run. Approximation via the
// expected maximum Sharpe under the null; labelled approximate in the UI.
function normCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp(-x * x / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}
function deflatedSharpe(dailyReturns: number[], trials: number): { sharpeAnn: number; dsr: number } {
  const n = dailyReturns.length;
  if (n < 10) return { sharpeAnn: 0, dsr: 0 };
  const m = dailyReturns.reduce((s, x) => s + x, 0) / n;
  const sd = stdev(dailyReturns);
  if (!sd) return { sharpeAnn: 0, dsr: 0 };
  const srDaily = m / sd;
  const skew = dailyReturns.reduce((s, x) => s + ((x - m) / sd) ** 3, 0) / n;
  const kurt = dailyReturns.reduce((s, x) => s + ((x - m) / sd) ** 4, 0) / n;
  const gamma = 0.5772156649;
  const N = Math.max(1, trials);
  const z1 = Math.sqrt(Math.max(0, -2 * Math.log(1 / N)));
  const z2 = Math.sqrt(Math.max(0, -2 * Math.log(1 / (N * Math.E))));
  const sr0 = (1 - gamma) * z1 + gamma * z2; // expected max z under null, scaled below
  const srStar = sr0 / Math.sqrt(n);
  const denom = Math.sqrt(Math.max(1e-9, 1 - skew * srDaily + ((kurt - 1) / 4) * srDaily * srDaily));
  const dsr = normCdf(((srDaily - srStar) * Math.sqrt(n - 1)) / denom);
  return { sharpeAnn: round2(srDaily * Math.sqrt(252)), dsr: round2(Math.max(0, Math.min(1, dsr))) };
}


// ---------- Portfolio sizing horse-race (Phase 2 of the roadmap) ----------
// Same multifactor selection, same rebalance dates, same cost engine — only
// the weighting differs, so the comparison isolates sizing. Methods follow
// the research report: 1/N is the benchmark to beat (DeMiguel et al. 2009:
// none of 14 optimizers consistently beat 1/N out-of-sample), inverse-vol,
// equal risk contribution (ERC), hierarchical risk parity (HRP, no matrix
// inversion), minimum-variance on a shrunk covariance, and inverse-vol with
// a volatility-target overlay (cash remainder, no leverage). Sample means
// are never fed to an optimizer. Weights capped at 15% per name.
function capWeights(w: number[], cap = 0.15): number[] {
  const out = [...w];
  for (let iter = 0; iter < 50; iter++) {
    const excess = out.reduce((s, x) => s + Math.max(0, x - cap), 0);
    if (excess < 1e-9) break;
    const room = out.reduce((s, x) => s + Math.max(0, cap - Math.min(x, cap)), 0);
    for (let i = 0; i < out.length; i++) {
      const x = out[i] ?? 0;
      out[i] = x > cap ? cap : x + (room > 0 ? (excess * Math.max(0, cap - x)) / room : 0);
    }
  }
  const total = out.reduce((s, x) => s + x, 0);
  return total > 0 ? out.map((x) => x / total) : out;
}
function shrunkCovariance(rets: number[][]): number[][] {
  // rets[asset][day]; Ledoit-Wolf spirit: shrink sample covariance toward its
  // diagonal (δ=0.3, pre-committed, not tuned) so inversion-free methods and
  // min-variance are not hostage to noisy off-diagonals.
  const n = rets.length, t = rets[0]?.length ?? 0;
  const means = rets.map((r) => (t ? r.reduce((s, x) => s + x, 0) / t : 0));
  const cov: number[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => 0));
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) {
    let s = 0;
    for (let d = 0; d < t; d++) s += ((rets[i]?.[d] ?? 0) - (means[i] ?? 0)) * ((rets[j]?.[d] ?? 0) - (means[j] ?? 0));
    const v = t > 1 ? (s / (t - 1)) * (i === j ? 1 : 0.7) : 0;
    const rowI = cov[i], rowJ = cov[j];
    if (rowI) rowI[j] = v;
    if (rowJ) rowJ[i] = v;
  }
  return cov;
}
const portVar = (w: number[], cov: number[][]): number =>
  w.reduce((s, wi, i) => s + wi * w.reduce((s2, wj, j) => s2 + wj * (cov[i]?.[j] ?? 0), 0), 0);
function ercWeights(cov: number[][]): number[] {
  const n = cov.length;
  let w = Array.from({ length: n }, () => 1 / n);
  for (let iter = 0; iter < 300; iter++) {
    const mrc = w.map((_, i) => w.reduce((s, wj, j) => s + wj * (cov[i]?.[j] ?? 0), 0));
    const rc = w.map((wi, i) => wi * (mrc[i] ?? 0));
    const target = rc.reduce((s, x) => s + x, 0) / n;
    w = w.map((wi, i) => Math.max(1e-6, wi * Math.sqrt(target / Math.max(rc[i] ?? 1e-12, 1e-12))));
    const total = w.reduce((s, x) => s + x, 0);
    w = w.map((x) => x / total);
  }
  return capWeights(w);
}
function minVarWeights(cov: number[][]): number[] {
  const n = cov.length;
  let w = Array.from({ length: n }, () => 1 / n);
  const maxDiag = Math.max(...cov.map((row, i) => row[i] ?? 0), 1e-9);
  const lr = 0.5 / maxDiag;
  for (let iter = 0; iter < 500; iter++) {
    const grad = w.map((_, i) => 2 * w.reduce((s, wj, j) => s + wj * (cov[i]?.[j] ?? 0), 0));
    const meanGrad = grad.reduce((s, x) => s + x, 0) / n;
    w = w.map((wi, i) => Math.max(0, wi - lr * ((grad[i] ?? 0) - meanGrad) * 0.01));
    const total = w.reduce((s, x) => s + x, 0);
    if (total <= 0) { w = Array.from({ length: n }, () => 1 / n); break; }
    w = w.map((x) => x / total);
  }
  return capWeights(w);
}
function hrpWeights(cov: number[][]): number[] {
  const n = cov.length;
  const corr = (i: number, j: number) => {
    const d = Math.sqrt(Math.max(cov[i]?.[i] ?? 0, 1e-12) * Math.max(cov[j]?.[j] ?? 0, 1e-12));
    return Math.max(-1, Math.min(1, (cov[i]?.[j] ?? 0) / d));
  };
  const dist = (i: number, j: number) => Math.sqrt(Math.max(0, (1 - corr(i, j)) / 2));
  // Single-linkage agglomerative clustering -> quasi-diagonal leaf order.
  type Cluster = { members: number[]; left?: Cluster; right?: Cluster };
  let clusters: Cluster[] = Array.from({ length: n }, (_, i) => ({ members: [i] }));
  const clusterDist = (a: Cluster, b: Cluster) =>
    Math.min(...a.members.flatMap((i) => b.members.map((j) => dist(i, j))));
  while (clusters.length > 1) {
    let bi = 0, bj = 1, best = Infinity;
    for (let i = 0; i < clusters.length; i++) for (let j = i + 1; j < clusters.length; j++) {
      const d = clusterDist(clusters[i] as Cluster, clusters[j] as Cluster);
      if (d < best) { best = d; bi = i; bj = j; }
    }
    const a = clusters[bi] as Cluster, b = clusters[bj] as Cluster;
    clusters = clusters.filter((_, i) => i !== bi && i !== bj);
    clusters.push({ members: [...a.members, ...b.members], left: a, right: b });
  }
  const root = clusters[0];
  const w = Array.from({ length: n }, () => 0);
  const clusterVar = (members: number[]): number => {
    const inv = members.map((i) => 1 / Math.max(cov[i]?.[i] ?? 1e-12, 1e-12));
    const total = inv.reduce((s, x) => s + x, 0);
    const cw = members.map((_, k) => (inv[k] ?? 0) / total);
    return members.reduce((s, i, a) => s + (cw[a] ?? 0) * members.reduce((s2, j, b) => s2 + (cw[b] ?? 0) * (cov[i]?.[j] ?? 0), 0), 0);
  };
  const bisect = (c: Cluster, weight: number) => {
    if (!c.left || !c.right) { const i = c.members[0] ?? 0; w[i] = (w[i] ?? 0) + weight; return; }
    const vL = clusterVar(c.left.members), vR = clusterVar(c.right.members);
    const alphaL = vR / Math.max(vL + vR, 1e-18);
    bisect(c.left, weight * alphaL);
    bisect(c.right, weight * (1 - alphaL));
  };
  if (root) bisect(root, 1);
  return capWeights(w);
}
type SizingMethodId = "equal" | "invVol" | "erc" | "hrp" | "minVar" | "volTarget";
const SIZING_METHODS: { id: SizingMethodId; name: string; note: string }[] = [
  { id: "equal", name: "1/N equal weight", note: "The benchmark. DeMiguel et al. (2009): none of 14 optimizers consistently beat it out-of-sample." },
  { id: "invVol", name: "Inverse volatility", note: "Calmer stocks get more weight; ignores correlation." },
  { id: "erc", name: "Equal risk contribution", note: "Each name contributes equal portfolio risk (risk parity, unlevered)." },
  { id: "hrp", name: "Hierarchical risk parity", note: "Clusters correlated names, splits risk between clusters; no matrix inversion." },
  { id: "minVar", name: "Minimum variance (shrunk Σ)", note: "Lowest predicted variance; tends to concentrate in defensives — capped at 15%/name." },
  { id: "volTarget", name: "Inverse-vol + vol target 12%", note: "Scales exposure down (cash remainder, no leverage) when predicted vol exceeds 12%/yr — the regime benchmark any HMM must beat." },
];
function sizingWeights(method: SizingMethodId, rets: number[][]): { weights: number[]; cashWeight: number; predVolAnnPct: number } {
  const n = rets.length;
  const cov = shrunkCovariance(rets);
  const vols = rets.map((r) => stdev(r));
  let w: number[];
  if (method === "equal") w = Array.from({ length: n }, () => 1 / n);
  else if (method === "invVol" || method === "volTarget") {
    const inv = vols.map((v) => 1 / Math.max(v, 1e-6));
    const total = inv.reduce((s, x) => s + x, 0);
    w = capWeights(inv.map((x) => x / total));
  } else if (method === "erc") w = ercWeights(cov);
  else if (method === "hrp") w = hrpWeights(cov);
  else w = minVarWeights(cov);
  const predVolAnnPct = Math.sqrt(Math.max(portVar(w, cov), 0)) * Math.sqrt(252) * 100;
  let cashWeight = 0;
  if (method === "volTarget" && predVolAnnPct > 12) {
    const scale = 12 / predVolAnnPct;
    cashWeight = 1 - scale;
    w = w.map((x) => x * scale);
  }
  return { weights: w, cashWeight: round2(cashWeight * 100) / 100, predVolAnnPct: round2(predVolAnnPct) };
}

// ---------- Schemas ----------
const quoteSchema = z.object({
  symbol: z.string(), label: z.string(), name: z.string(), sector: z.string(), custom: z.boolean(),
  price: z.number().nullable(), changePct: z.number().nullable(), asOf: z.string().nullable(),
  priceDate: z.string().nullable(), marketCap: z.number().nullable(),
  week52High: z.number().nullable(), week52Low: z.number().nullable(),
  avgTradedValueCr: z.number().nullable(),
  score: z.number(), signal: z.string(), reasons: z.array(z.string()),
  sma20: z.number().nullable(), sma50: z.number().nullable(), rsi14: z.number().nullable(), momentum20: z.number().nullable(),
  spark: z.array(z.number()),
});
const settingsSchema = z.object({
  cash: z.number(), initialCapital: z.number(), algoEnabled: z.boolean(), killSwitch: z.boolean(),
  strategy: z.string(), positionSizePct: z.number(), maxPositionPct: z.number(), maxPositions: z.number(),
  stopLossPct: z.number(), takeProfitPct: z.number(), dailyLossLimitPct: z.number(),
});

// ---------- Bharat Demand Index: experimental alternative-data layer ----------
// Legal public signals only, gathered via web search snippets of public pages.
// No scraping behind logins, no terms-violating collection, no personal data.
export const SECTORS = [
  { id: "it", name: "IT Services", symbols: ["TCS.NS", "INFY.NS"], proxy: "Hiring & job-posting demand" },
  { id: "banks", name: "Banking", symbols: ["HDFCBANK.NS", "SBIN.NS"], proxy: "Credit growth, deposits, rates" },
  { id: "consumption", name: "Consumption & Retail", symbols: ["ITC.NS", "TITAN.NS", "ETERNAL.NS"], proxy: "Festivals, footfall, offers, Hinglish sentiment, app-review chatter" },
  { id: "auto", name: "Auto", symbols: ["MARUTI.NS"], proxy: "Bookings, sales, waiting periods" },
  { id: "energy-infra", name: "Energy, Infra & Telecom", symbols: ["RELIANCE.NS", "LT.NS", "BHARTIARTL.NS", "SUNPHARMA.NS"], proxy: "Capex, orders, tariffs, weather" },
];

const ALT_QUERIES: { id: string; label: string; sector: string; query: string }[] = [
  { id: "hiring", label: "Hiring / job postings", sector: "it", query: "India IT hiring job postings demand latest month" },
  { id: "credit", label: "Bank credit & deposits", sector: "banks", query: "India bank credit growth deposits RBI latest" },
  { id: "festival-footfall", label: "Festivals, footfall & local offers", sector: "consumption", query: "India retail footfall festival sales consumer spending latest" },
  { id: "hinglish-apps", label: "Hinglish sentiment & app chatter", sector: "consumption", query: "Zomato Blinkit app reviews customer complaints offers India latest" },
  { id: "auto-demand", label: "Auto bookings & sales", sector: "auto", query: "India car sales bookings Maruti demand latest month" },
  { id: "weather-capex", label: "Weather, capex & orders", sector: "energy-infra", query: "India weather forecast monsoon infrastructure orders capex latest" },
];

const altSignalSchema = z.object({
  id: z.string(), label: z.string(), sector: z.string(),
  score: z.number().min(-100).max(100), confidence: z.enum(["low", "medium", "high"]),
  evidence: z.string(), sources: z.array(z.object({ title: z.string(), url: z.string() })),
});
const altScanSchema = z.object({
  summary: z.string(), signals: z.array(altSignalSchema), createdAt: z.string(),
});
type AltScan = z.infer<typeof altScanSchema>;

async function latestAltScan(ctx: Ctx): Promise<AltScan | null> {
  const rows = await ctx.db<typeof schema>().select().from(schema.altScans).orderBy(desc(schema.altScans.id)).limit(1);
  if (!rows[0]) return null;
  try { return altScanSchema.parse(JSON.parse(rows[0].payloadJson)); } catch { return null; }
}

async function sectorIndex(ctx: Ctx, scan: AltScan | null) {
  const quotes = await loadQuotes(ctx);
  return SECTORS.map((sec) => {
    const sigs = (scan?.signals ?? []).filter((s) => s.sector === sec.id);
    const altScore = sigs.length ? Math.round(sigs.reduce((a, s) => a + s.score, 0) / sigs.length) : null;
    const stocks = sec.symbols.map((sym) => {
      const q = quotes.find((x) => x.symbol === sym);
      const ind = q ? indicators(q.bars, q.price) : null;
      return { symbol: sym, label: q?.label ?? sym, price: q?.price ?? null, priceScore: ind?.score ?? 0, signal: ind?.signal ?? "HOLD", momentum20: ind?.momentum20 != null ? round2(ind.momentum20) : null };
    });
    const priceScore = stocks.length ? Math.round(stocks.reduce((a, s) => a + s.priceScore, 0) / stocks.length) : 0;
    const demandIndex = altScore == null ? null : Math.max(0, Math.min(100, Math.round(50 + altScore * 0.35 + priceScore * 0.25)));
    const divergence = altScore == null ? "Run a scan to compute divergence"
      : altScore >= 25 && priceScore < 15 ? "Alt-data strong, price lagging — paper-test candidate"
      : altScore <= -25 && priceScore > 15 ? "Alt-data weak, price strong — caution / trim candidate"
      : altScore >= 25 && priceScore >= 15 ? "Alt-data and price agree: demand confirmed"
      : altScore <= -25 && priceScore <= -15 ? "Alt-data and price agree: demand weak"
      : "No strong divergence — signals mixed or neutral";
    return { id: sec.id, name: sec.name, proxy: sec.proxy, altScore, priceScore, demandIndex, divergence, stocks };
  });
}

export const Actions = {
  getDashboard: defineAction({
    description: "Returns the paper portfolio, quotes with strategy signals for the full stock universe plus user-added stocks, holdings, trades, algo log and equity curve; refreshes missing/stale quotes. priceDate is the trading day prices belong to; fetchedAt is when data was last pulled.",
    request: z.object({}),
    response: z.object({
      settings: settingsSchema, marketOpen: z.boolean(), priceDate: z.string().nullable(), fetchedAt: z.string().nullable(), universeCount: z.number(),
      equity: z.number(), holdingsValue: z.number(), totalPnl: z.number(), totalPnlPct: z.number(),
      realizedPnl: z.number(), winRate: z.number(), closedTrades: z.number(),
      quotes: z.array(quoteSchema),
      holdings: z.array(z.object({ symbol: z.string(), label: z.string(), qty: z.number(), avgPrice: z.number(), price: z.number().nullable(), value: z.number(), pnl: z.number(), pnlPct: z.number(), source: z.string() })),
      trades: z.array(z.object({ id: z.number(), symbol: z.string(), side: z.string(), qty: z.number(), price: z.number(), charges: z.number(), pnl: z.number().nullable(), reason: z.string(), source: z.string(), createdAt: z.string() })),
      logs: z.array(z.object({ id: z.number(), message: z.string(), createdAt: z.string() })),
      equityCurve: z.array(z.object({ t: z.string(), equity: z.number() })),
      breadth: z.object({ buy: z.number(), watch: z.number(), hold: z.number(), avoid: z.number(), sell: z.number() }),
      regime: z.object({ label: z.string(), exposureScalar: z.number(), breadthPct: z.number().nullable(), universeVs200Pct: z.number().nullable(), vol20AnnPct: z.number().nullable(), note: z.string() }),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const s = await ensureSettings(ctx);
      let quotesRaw = await loadQuotes(ctx);
      const staleMs = marketOpenIST() ? 30 * 60000 : 12 * 3600000;
      const stale = new Set(quotesRaw
        .filter((q) => q.price == null || q.marketCap == null || !q.fetchedAt || Date.now() - q.fetchedAt.getTime() > staleMs)
        .map((q) => q.symbol));
      if (stale.size) {
        try { await refreshQuotes(ctx, stale); quotesRaw = await loadQuotes(ctx); } catch { /* serve cache */ }
      }
      const quotes = quotesRaw.map((q) => {
        const ind = indicators(q.bars, q.price);
        return {
          symbol: q.symbol, label: q.label, name: q.name, sector: q.sector, custom: q.custom,
          price: q.price, changePct: q.changePct, asOf: q.asOf, priceDate: q.priceDate,
          marketCap: q.marketCap, week52High: q.week52High, week52Low: q.week52Low,
          avgTradedValueCr: q.avgTradedValueCr,
          score: ind.score, signal: ind.signal, reasons: ind.reasons,
          sma20: ind.sma20 != null ? round2(ind.sma20) : null, sma50: ind.sma50 != null ? round2(ind.sma50) : null,
          rsi14: ind.rsi14 != null ? round2(ind.rsi14) : null, momentum20: ind.momentum20 != null ? round2(ind.momentum20) : null,
          spark: q.bars.slice(-30).map((b) => b.close),
        };
      });
      const priceOf = new Map(quotesRaw.map((q) => [q.symbol, q.price]));
      const holdRows = await db.select().from(schema.holdings);
      const holdings = holdRows.map((h) => {
        const price = priceOf.get(h.symbol) ?? null;
        const value = h.qty * (price ?? h.avgPrice);
        return {
          symbol: h.symbol, label: quotesRaw.find((w) => w.symbol === h.symbol)?.label ?? h.symbol.replace(/\.(NS|BO)$/, ""),
          qty: h.qty, avgPrice: h.avgPrice, price, value: round2(value),
          pnl: round2(value - h.qty * h.avgPrice),
          pnlPct: h.avgPrice ? round2((((price ?? h.avgPrice) / h.avgPrice) - 1) * 100) : 0, source: h.source,
        };
      });
      const holdingsValue = holdings.reduce((sum, h) => sum + h.value, 0);
      const equity = s.cash + holdingsValue;
      const tradeRows = await db.select().from(schema.trades).orderBy(desc(schema.trades.id)).limit(60);
      const allTrades = await db.select().from(schema.trades);
      const closed = allTrades.filter((t) => t.pnl != null);
      const realized = closed.reduce((sum, t) => sum + (t.pnl ?? 0), 0);
      const logRows = await db.select().from(schema.algoLogs).orderBy(desc(schema.algoLogs.id)).limit(30);
      const snaps = await db.select().from(schema.equitySnapshots).orderBy(asc(schema.equitySnapshots.id));
      const breadth = { buy: 0, watch: 0, hold: 0, avoid: 0, sell: 0 };
      for (const q of quotes) {
        if (q.signal === "BUY") breadth.buy++; else if (q.signal === "WATCH") breadth.watch++;
        else if (q.signal === "SELL") breadth.sell++; else if (q.signal === "AVOID") breadth.avoid++; else breadth.hold++;
      }
      return {
        settings: {
          cash: round2(s.cash), initialCapital: s.initialCapital, algoEnabled: !!s.algoEnabled, killSwitch: !!s.killSwitch,
          strategy: s.strategy, positionSizePct: s.positionSizePct, maxPositionPct: s.maxPositionPct, maxPositions: s.maxPositions,
          stopLossPct: s.stopLossPct, takeProfitPct: s.takeProfitPct, dailyLossLimitPct: s.dailyLossLimitPct,
        },
        marketOpen: marketOpenIST(),
        // Trading day the prices belong to (last close), NOT fetch time.
        priceDate: quotesRaw.map((q) => q.priceDate).filter(Boolean).sort().at(-1) ?? null,
        fetchedAt: (() => { const t = Math.max(0, ...quotesRaw.map((q) => q.fetchedAt?.getTime() ?? 0)); return t ? new Date(t).toISOString() : null; })(),
        universeCount: quotesRaw.length,
        equity: round2(equity), holdingsValue: round2(holdingsValue),
        totalPnl: round2(equity - s.initialCapital),
        totalPnlPct: s.initialCapital ? round2(((equity / s.initialCapital) - 1) * 100) : 0,
        realizedPnl: round2(realized),
        winRate: closed.length ? round2((closed.filter((t) => (t.pnl ?? 0) > 0).length / closed.length) * 100) : 0,
        closedTrades: closed.length,
        quotes, holdings, regime: marketRegime(quotesRaw),
        trades: tradeRows.map((t) => ({ id: t.id, symbol: t.symbol, side: t.side, qty: t.qty, price: t.price, charges: t.charges, pnl: t.pnl, reason: t.reason, source: t.source, createdAt: t.createdAt.toISOString() })),
        logs: logRows.map((l) => ({ id: l.id, message: l.message, createdAt: l.createdAt.toISOString() })),
        equityCurve: snaps.slice(-120).map((x) => ({ t: x.createdAt.toISOString(), equity: x.equity })),
        breadth,
      };
    },
  }),

  refreshMarket: defineAction({
    description: "Fetches fresh quotes and daily history for the full stock universe plus user-added stocks and records an equity snapshot.",
    request: z.object({}),
    response: z.object({ ok: z.number(), failed: z.array(z.string()), message: z.string() }),
    async handler(ctx) {
      await ensureSettings(ctx);
      const total = (await scanList(ctx)).length;
      const { ok, failed } = await refreshQuotes(ctx);
      await snapshotEquity(ctx);
      const quotes = await loadQuotes(ctx);
      const priceDate = quotes.map((q) => q.priceDate).filter(Boolean).sort().at(-1) ?? null;
      ctx.invalidateQueries();
      return { ok, failed, message: ok ? `Updated ${ok} of ${total} stocks${priceDate ? ` · prices are the ${priceDate} close` : ""}.` : "Market data provider returned nothing — showing last cached quotes." };
    },
  }),

  addStock: defineAction({
    description: "Searches for any listed Indian stock by NSE symbol or company name (e.g. DMART, PAYTM, Mahindra, Zomato) and adds it to the scan universe so it gets signals and can be paper-traded.",
    request: z.object({ query: z.string().trim().min(1).max(40) }),
    response: z.object({ ok: z.boolean(), message: z.string(), symbol: z.string().nullable() }),
    async handler(ctx, args) {
      await ensureSettings(ctx);
      const db = ctx.db<typeof schema>();
      const raw = args.query.trim();
      const upper = raw.toUpperCase().replace(/\s+/g, "");
      const list = await scanList(ctx);
      // Already scanned? Just point at it.
      const existing = list.find((e) =>
        e.symbol === upper || e.symbol === `${upper}.NS` || e.symbol === ALIASES[upper] ||
        e.label.toUpperCase().replace(/\s+/g, "") === upper);
      if (existing) return { ok: true, message: `${existing.label} is already in the universe — selected it for you.`, symbol: existing.symbol };

      // Resolution order: alias -> SYMBOL.NS exact -> single-token name search.
      const attempts: { fetchQuery: string; expectSymbol?: string }[] = [];
      if (ALIASES[upper]) {
        const sym = ALIASES[upper];
        const entry = UNIVERSE.find((u) => u.symbol === sym);
        attempts.push({ fetchQuery: entry?.fetchQuery ?? sym, expectSymbol: sym });
      }
      if (/^[A-Z0-9&.\-]{1,20}$/.test(upper) && !upper.includes("&"))
        attempts.push({ fetchQuery: upper.endsWith(".NS") || upper.endsWith(".BO") ? upper : `${upper}.NS` });
      const token = raw.split(/\s+/)[0] ?? raw;
      if (/^[A-Za-z0-9.\-]{2,30}$/.test(token)) attempts.push({ fetchQuery: token });

      for (const attempt of attempts) {
        try {
          const res = await ctx.tool.finance_ticker(attempt.fetchQuery, { interval: "1d", since: new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10) });
          const content = res.content as unknown as FinanceContent;
          const inst = content.instrument;
          if (!inst || content.resolved.matched === "none" || inst.price == null) continue;
          const symbol = attempt.expectSymbol ?? inst.symbol;
          // Indian listings only — never silently add a US stock with a similar name.
          if (!symbol || !/\.(NS|BO)$/.test(symbol) || (inst.currency && inst.currency !== "INR")) continue;
          if (list.some((e) => e.symbol === symbol))
            return { ok: true, message: `${inst.name} is already in the universe — selected it for you.`, symbol };
          const label = inst.name.replace(/\s+(Limited|Ltd\.?|Company)$/i, "").slice(0, 40);
          await db.insert(schema.userStocks).values({ symbol, label, fetchQuery: attempt.fetchQuery });
          await fetchAndStore(ctx, symbol, attempt.fetchQuery);
          await log(ctx, `Added ${label} (${symbol}) to the scan universe via search "${raw}".`);
          ctx.invalidateQueries();
          return { ok: true, message: `Added ${inst.name} (${symbol.replace(/\.(NS|BO)$/, "")}) at ₹${inst.price.toLocaleString("en-IN")}. It now gets signals and can be paper-traded like every other stock.`, symbol };
        } catch { /* try next resolution */ }
      }
      return { ok: false, message: `Could not find "${raw}" as an NSE/BSE listing. Try the exact NSE symbol (e.g. DMART, PAYTM, IRCTC) or one-word company name (e.g. Mahindra, Infosys).`, symbol: null };
    },
  }),

  removeStock: defineAction({
    description: "Removes a user-added stock from the scan universe (built-in universe stocks and current holdings cannot be removed).",
    request: z.object({ symbol: z.string().min(1).max(24) }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (UNIVERSE.some((u) => u.symbol === args.symbol))
        return { ok: false, message: "That is a built-in universe stock — it stays in the scan. Use the sector/signal filters to hide it." };
      const holds = await db.select().from(schema.holdings).where(eq(schema.holdings.symbol, args.symbol));
      if (holds[0]) return { ok: false, message: "You hold this stock in the paper portfolio — sell it first, then remove." };
      await db.delete(schema.userStocks).where(eq(schema.userStocks.symbol, args.symbol));
      ctx.invalidateQueries();
      return { ok: true, message: `Removed ${args.symbol.replace(/\.(NS|BO)$/, "")} from your added stocks.` };
    },
  }),

  getStock: defineAction({
    description: "Returns daily price history with 20/50-day averages and indicators for one stock in the universe.",
    request: z.object({ symbol: z.string().min(1).max(24) }),
    response: z.object({
      symbol: z.string(), label: z.string(), name: z.string(), price: z.number().nullable(),
      changePct: z.number().nullable(), asOf: z.string().nullable(), priceDate: z.string().nullable(),
      score: z.number(), signal: z.string(), reasons: z.array(z.string()),
      series: z.array(z.object({ date: z.string(), close: z.number(), sma20: z.number().nullable(), sma50: z.number().nullable() })),
    }),
    async handler(ctx, args) {
      const quotes = await loadQuotes(ctx);
      const q = quotes.find((x) => x.symbol === args.symbol) ?? quotes[0];
      if (!q) throw new Error("Unknown stock");
      const closes = q.bars.map((b) => b.close);
      const ind = indicators(q.bars, q.price);
      return {
        symbol: q.symbol, label: q.label, name: q.name, price: q.price, changePct: q.changePct, asOf: q.asOf, priceDate: q.priceDate,
        score: ind.score, signal: ind.signal, reasons: ind.reasons,
        series: q.bars.slice(-180).map((b, idx, arr) => {
          const i = closes.length - arr.length + idx;
          const a = sma(closes, 20, i), c = sma(closes, 50, i);
          return { date: b.date, close: b.close, sma20: a != null ? round2(a) : null, sma50: c != null ? round2(c) : null };
        }),
      };
    },
  }),

  placePaperOrder: defineAction({
    description: "Places a manual paper buy or sell at the latest quote with simulated charges. Virtual money only.",
    request: z.object({
      symbol: z.string().min(1).max(24),
      side: z.enum(["BUY", "SELL"]),
      qty: z.number().int().min(1).max(100000),
    }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      await ensureSettings(ctx);
      const quotes = await loadQuotes(ctx);
      const q = quotes.find((x) => x.symbol === args.symbol);
      if (!q || q.price == null) return { ok: false, message: "No quote for this stock yet — refresh market data first." };
      const err = await paperFill(ctx, args.symbol, args.side, args.qty, q.price, "Manual paper order", "manual");
      if (err) return { ok: false, message: err };
      await snapshotEquity(ctx);
      ctx.invalidateQueries();
      return { ok: true, message: `Paper ${args.side} filled: ${args.qty} × ${q.label} @ ₹${q.price.toLocaleString("en-IN")}${q.priceDate ? ` (${q.priceDate} close)` : ""} (charges simulated).` };
    },
  }),

  runAlgo: defineAction({
    description: "Runs the selected strategy once over the full stock universe and paper-trades the top-ranked liquid signals within the risk limits, logging every decision.",
    request: z.object({}),
    response: z.object({ actions: z.array(z.string()) }),
    async handler(ctx) {
      await ensureSettings(ctx);
      const quotes = await loadQuotes(ctx);
      const stale = new Set(quotes.filter((q) => q.price == null || !q.fetchedAt || Date.now() - q.fetchedAt.getTime() > 30 * 60000).map((q) => q.symbol));
      if (stale.size) { try { await refreshQuotes(ctx, stale); } catch { /* cache */ } }
      const actions = await runAlgoEngine(ctx, "manual run");
      ctx.invalidateQueries();
      return { actions };
    },
  }),

  refreshAndRunAlgo: defineAction({
    description: "Scheduled weekday after-close job: refreshes quotes, then runs the algo in paper mode only if auto-trading is enabled and the kill switch is off.",
    request: z.object({}),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx) {
      const s = await ensureSettings(ctx);
      const { ok } = await refreshQuotes(ctx);
      await snapshotEquity(ctx);
      if (!s.algoEnabled) {
        await log(ctx, `After-close refresh done (${ok} stocks). Auto-algo is OFF, so no paper trades were placed.`);
        ctx.invalidateQueries();
        return { ok: true, message: "Refreshed; auto-algo off." };
      }
      const actions = await runAlgoEngine(ctx, "scheduled after-close");
      ctx.invalidateQueries();
      return { ok: true, message: actions.join(" | ").slice(0, 500) };
    },
  }),

  updateSettings: defineAction({
    description: "Updates strategy choice, auto-algo toggle, kill switch and risk limits for the paper portfolio.",
    request: z.object({
      strategy: z.enum(["combo", "trend", "rsi", "momentum", "multifactor"]),
      algoEnabled: z.boolean(), killSwitch: z.boolean(),
      positionSizePct: z.number().min(1).max(100),
      maxPositionPct: z.number().min(1).max(100),
      maxPositions: z.number().int().min(1).max(20),
      stopLossPct: z.number().min(0.5).max(50),
      takeProfitPct: z.number().min(1).max(200),
      dailyLossLimitPct: z.number().min(0.5).max(50),
    }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      await ensureSettings(ctx);
      const db = ctx.db<typeof schema>();
      await db.update(schema.settings).set({
        strategy: args.strategy, algoEnabled: args.algoEnabled ? 1 : 0, killSwitch: args.killSwitch ? 1 : 0,
        positionSizePct: args.positionSizePct, maxPositionPct: args.maxPositionPct, maxPositions: args.maxPositions,
        stopLossPct: args.stopLossPct, takeProfitPct: args.takeProfitPct, dailyLossLimitPct: args.dailyLossLimitPct,
      }).where(eq(schema.settings.id, 1));
      await log(ctx, `Settings updated: strategy=${args.strategy}, auto=${args.algoEnabled ? "ON" : "OFF"}, kill switch=${args.killSwitch ? "ON" : "OFF"}, position ${args.positionSizePct}%, max ${args.maxPositions} positions, SL ${args.stopLossPct}%, TP ${args.takeProfitPct}%, daily loss limit ${args.dailyLossLimitPct}%.`);
      ctx.invalidateQueries();
      return { ok: true, message: "Risk settings saved." };
    },
  }),

  resetPortfolio: defineAction({
    description: "Resets the paper portfolio to a chosen virtual capital, clearing holdings, trades and logs.",
    request: z.object({ capital: z.number().min(1000).max(10000000) }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      await ensureSettings(ctx);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.holdings);
      await db.delete(schema.trades);
      await db.delete(schema.algoLogs);
      await db.delete(schema.equitySnapshots);
      await db.update(schema.settings).set({ cash: args.capital, initialCapital: args.capital, killSwitch: 0 }).where(eq(schema.settings.id, 1));
      await db.insert(schema.equitySnapshots).values({ equity: args.capital, cash: args.capital, holdingsValue: 0 });
      await log(ctx, `Paper portfolio reset to ₹${args.capital.toLocaleString("en-IN")} virtual capital.`);
      ctx.invalidateQueries();
      return { ok: true, message: `Reset to ₹${args.capital.toLocaleString("en-IN")} paper capital.` };
    },
  }),

  runBacktest: defineAction({
    description: "Backtests one strategy on one stock over its stored daily history with charges and slippage, versus buy-and-hold.",
    request: z.object({
      symbol: z.string().min(1).max(24),
      strategy: z.enum(["combo", "trend", "rsi", "momentum", "multifactor"]),
      capital: z.number().min(1000).max(10000000),
    }),
    response: z.object({
      ok: z.boolean(), message: z.string(), symbol: z.string(), strategy: z.string(),
      from: z.string(), to: z.string(), finalEquity: z.number(), returnPct: z.number(), buyHoldPct: z.number(),
      winRate: z.number(), maxDrawdownPct: z.number(), openPosition: z.boolean(),
      trades: z.array(z.object({ entryDate: z.string(), exitDate: z.string(), entry: z.number(), exit: z.number(), retPct: z.number() })),
      curve: z.array(z.object({ date: z.string(), equity: z.number(), buyHold: z.number() })),
    }),
    async handler(ctx, args) {
      const s = await ensureSettings(ctx);
      const quotes = await loadQuotes(ctx);
      const q = quotes.find((x) => x.symbol === args.symbol);
      const empty = { ok: false, symbol: args.symbol, strategy: args.strategy, from: "", to: "", finalEquity: 0, returnPct: 0, buyHoldPct: 0, winRate: 0, maxDrawdownPct: 0, openPosition: false, trades: [], curve: [] };
      if (!q || q.bars.length < 80) return { ...empty, message: "Not enough history cached for this stock yet — refresh market data first." };
      const bt = backtestBars(q.bars, args.strategy, args.capital, Math.min(90, Math.min(s.positionSizePct, s.maxPositionPct) * 4), s.stopLossPct, s.takeProfitPct);
      await recordTrial(ctx, "backtest", `${args.strategy} on ${args.symbol}, capital ₹${args.capital}`, bt.returnPct);
      return {
        ok: true, message: `Backtest on ${q.label}: ${bt.from} to ${bt.to}, itemised delivery charges (STT, stamp, exchange, SEBI, GST, DP) plus spread/impact slippage included; circuit-locked days assumed no-fill. Past performance does not guarantee future returns.`,
        symbol: args.symbol, strategy: args.strategy, from: bt.from, to: bt.to,
        finalEquity: bt.finalEquity, returnPct: bt.returnPct, buyHoldPct: bt.buyHoldPct,
        winRate: bt.winRate, maxDrawdownPct: bt.maxDrawdownPct, openPosition: bt.openPosition,
        trades: bt.trades.slice(-30), curve: bt.curve,
      };
    },
  }),

  runFiveDayTest: defineAction({
    description: "Walk-forward test of the selected algo strategy over the last N trading days (5, or 22 ≈ 1 month) across the full stock universe: starts in cash at the close before the window, decides each close using only data available then, includes charges and slippage, liquidates at the final close and reports booked profit or loss, max drawdown and best/worst day versus the average stock. Read-only; the paper portfolio is untouched.",
    request: z.object({
      capital: z.number().min(1000).max(10000000).optional(),
      days: z.number().int().min(5).max(66).optional(),
    }),
    response: z.object({
      ok: z.boolean(), message: z.string(), strategy: z.string(), capital: z.number(),
      startDate: z.string(), endDate: z.string(), windowDates: z.array(z.string()),
      finalEquity: z.number(), markedEquity: z.number(), pnl: z.number(), pnlPct: z.number(),
      totalCharges: z.number(), closedTrades: z.number(), wins: z.number(),
      turnoverPct: z.number(), costDragBps: z.number(), noFills: z.number(),
      tradingDays: z.number(), maxDrawdownPct: z.number(),
      bestDay: z.object({ date: z.string(), pnl: z.number() }),
      worstDay: z.object({ date: z.string(), pnl: z.number() }),
      universeAvgPct: z.number(), universeMedianPct: z.number(), universeUpPct: z.number(), stocksScanned: z.number(),
      verdict: z.string(),
      daily: z.array(z.object({ date: z.string(), equity: z.number(), dayPnl: z.number(), holdings: z.number(), note: z.string() })),
      trades: z.array(z.object({
        date: z.string(), side: z.string(), symbol: z.string(), label: z.string(), sector: z.string(),
        qty: z.number(), price: z.number(), charges: z.number(), pnl: z.number().nullable(), reason: z.string(),
      })),
      openAtEnd: z.array(z.object({
        symbol: z.string(), label: z.string(), qty: z.number(),
        avgCost: z.number(), price: z.number().nullable(), pnlPct: z.number(),
      })),
      strategyComparison: z.array(z.object({
        strategy: z.string(), finalEquity: z.number(), pnl: z.number(), pnlPct: z.number(), trades: z.number(),
      })),
    }),
    async handler(ctx, args) {
      const s = await ensureSettings(ctx);
      const capital = args.capital ?? s.initialCapital;
      const days = args.days ?? 5;
      const periodLabel = days === 5 ? "5 trading days" : days >= 20 && days <= 23 ? `1 month (${days} trading days)` : `${days} trading days`;
      const strategy = (STRATEGY_IDS.includes(s.strategy as Strategy) ? s.strategy : "combo") as Strategy;
      const empty = {
        ok: false, strategy, capital, startDate: "", endDate: "", windowDates: [] as string[],
        finalEquity: 0, markedEquity: 0, pnl: 0, pnlPct: 0, totalCharges: 0, closedTrades: 0, wins: 0, turnoverPct: 0, costDragBps: 0, noFills: 0,
        tradingDays: days, maxDrawdownPct: 0,
        bestDay: { date: "", pnl: 0 }, worstDay: { date: "", pnl: 0 },
        universeAvgPct: 0, universeMedianPct: 0, universeUpPct: 0, stocksScanned: 0,
        verdict: "", daily: [], trades: [], openAtEnd: [], strategyComparison: [],
      };
      let quotes = await loadQuotes(ctx);
      if (quotes.filter((q) => q.bars.length >= 80).length < 20) {
        try { await refreshQuotes(ctx); quotes = await loadQuotes(ctx); } catch { /* cache */ }
      }
      const usable = quotes.filter((q) => q.bars.length >= 80);
      if (usable.length < 20) return { ...empty, message: `Not enough cached price history to run the ${periodLabel} test — refresh market data first.` };

      // Trading calendar from the data itself: dates where at least 80% of
      // usable stocks have a bar. Take the last days+1 closes (start + window).
      const dateCounts = new Map<string, number>();
      for (const q of usable) for (const b of q.bars) dateCounts.set(b.date, (dateCounts.get(b.date) ?? 0) + 1);
      const calendar = [...dateCounts.entries()]
        .filter(([, n]) => n >= usable.length * 0.8)
        .map(([d]) => d).sort();
      const dates = calendar.slice(-(days + 1));
      if (dates.length < days + 1) return { ...empty, message: `Price history is too short or patchy for a ${periodLabel} walk-forward test.` };
      const startDate = dates[0] ?? "", endDate = dates[dates.length - 1] ?? "";

      const sim = simulateWindow(usable, dates, strategy, capital, s, `${periodLabel} test`);
      const strategyComparison = STRATEGY_IDS.map((strat) => {
        const r = strat === strategy ? sim : simulateWindow(usable, dates, strat, capital, s, `${periodLabel} test`);
        return { strategy: strat, finalEquity: r.finalEquity, pnl: r.pnl, pnlPct: r.pnlPct, trades: r.trades.length };
      });

      // Benchmark: what the average scanned stock did over the same window.
      const rets: number[] = [];
      for (const q of usable) {
        const a = q.bars.find((b) => b.date === startDate)?.close;
        const b = q.bars.find((x) => x.date === endDate)?.close;
        if (a && b) rets.push(((b / a) - 1) * 100);
      }
      rets.sort((x, y) => x - y);
      const universeAvgPct = rets.length ? round2(rets.reduce((sum, r) => sum + r, 0) / rets.length) : 0;
      const universeMedianPct = rets.length ? round2(rets[Math.floor(rets.length / 2)] ?? 0) : 0;
      const universeUpPct = rets.length ? round2((rets.filter((r) => r > 0).length / rets.length) * 100) : 0;

      await recordTrial(ctx, "walk-forward", `${strategy}, last ${days} trading days, capital ₹${capital}`, sim.pnlPct);
      const beat = sim.pnlPct - universeAvgPct;
      const sampleNote = days <= 5
        ? "But 5 days is noise, not proof — one good week does not make an edge."
        : "One month is a better sample than a week, but still far from proof: judge over 3+ months and 100+ trades before trusting it with real money.";
      const verdict = sim.pnl > 0
        ? `Yes — profit would have been booked over the last ${periodLabel}: +₹${Math.round(sim.pnl).toLocaleString("en-IN")} (${sim.pnlPct >= 0 ? "+" : ""}${sim.pnlPct}%) after ₹${Math.round(sim.totalCharges).toLocaleString("en-IN")} costs, worst dip (max drawdown) ${sim.maxDrawdownPct}%. The average scanned stock returned ${universeAvgPct >= 0 ? "+" : ""}${universeAvgPct}%, so the algo ${beat >= 0 ? "beat" : "lagged"} the average stock by ${Math.abs(round2(beat))} points. ${sampleNote}`
        : sim.pnl < 0
          ? `No — over the last ${periodLabel} the algo would have lost −₹${Math.abs(Math.round(sim.pnl)).toLocaleString("en-IN")} (${sim.pnlPct}%) after ₹${Math.round(sim.totalCharges).toLocaleString("en-IN")} costs, worst dip (max drawdown) ${sim.maxDrawdownPct}%. The average scanned stock returned ${universeAvgPct >= 0 ? "+" : ""}${universeAvgPct}%, so the algo ${beat >= 0 ? "still beat" : "lagged"} the average stock by ${Math.abs(round2(beat))} points. ${sampleNote} This is exactly why we paper-trade before risking real money.`
          : `Exactly flat after costs over the last ${periodLabel}. The average scanned stock returned ${universeAvgPct >= 0 ? "+" : ""}${universeAvgPct}%. ${sampleNote}`;

      return {
        ok: true,
        message: `Walk-forward replay over the last ${periodLabel} (${dates[1]} → ${endDate}), starting in cash at the ${startDate} close — as if the platform had been built then and run every day after close. Each decision used only data available at that close — no hindsight. Costs from the itemised delivery engine (STT/stamp/exchange/SEBI/GST/DP + spread/impact by each stock's liquidity; turnover ${sim.turnoverPct}% of capital, cost drag ${sim.costDragBps}bp${sim.noFills ? `, ${sim.noFills} circuit-locked no-fill(s)` : ""}); positions liquidated at the final close so the result is booked. Honest limits: fills assumed at the close price, and the scan list is today's liquid universe (a stock that crashed out of it during the month would be missing — mild survivorship bias). Paper simulation only; your portfolio was not touched.`,
        strategy, capital, startDate, endDate, windowDates: dates.slice(1),
        finalEquity: sim.finalEquity, markedEquity: sim.markedEquity,
        pnl: sim.pnl, pnlPct: sim.pnlPct, totalCharges: sim.totalCharges,
        turnoverPct: sim.turnoverPct, costDragBps: sim.costDragBps, noFills: sim.noFills,
        closedTrades: sim.closedTrades, wins: sim.wins,
        tradingDays: days, maxDrawdownPct: sim.maxDrawdownPct,
        bestDay: sim.bestDay, worstDay: sim.worstDay,
        universeAvgPct, universeMedianPct, universeUpPct, stocksScanned: usable.length,
        verdict, daily: sim.daily, trades: sim.trades, openAtEnd: sim.openAtEnd, strategyComparison,
      };
    },
  }),

  runHypothesisLab: defineAction({
    description: "Tests legal market-inefficiency hypotheses (momentum, mean reversion, post-jump drift, volatility breakout, turn-of-month) across the full stock universe with costs, slippage and out-of-sample validation.",
    request: z.object({}),
    response: z.object({
      ok: z.boolean(), message: z.string(), stocksTested: z.number(), barsPerStock: z.number(),
      costNote: z.string(),
      results: z.array(z.object({
        id: z.string(), name: z.string(), idea: z.string(), legal: z.string(), holdDays: z.number(), verdict: z.string(),
        inSample: z.object({ trades: z.number(), avgRetPct: z.number(), winRate: z.number(), totalRetPct: z.number() }),
        outSample: z.object({ trades: z.number(), avgRetPct: z.number(), winRate: z.number(), totalRetPct: z.number() }),
      })),
    }),
    async handler(ctx) {
      await ensureSettings(ctx);
      let quotes = await loadQuotes(ctx);
      if (quotes.every((q) => q.bars.length < 80)) { try { await refreshQuotes(ctx); quotes = await loadQuotes(ctx); } catch { /* cache */ } }
      const usable = quotes.filter((q) => q.bars.length >= 120).map((q) => ({ symbol: q.symbol, bars: q.bars }));
      if (!usable.length) return { ok: false, message: "Not enough cached history to test hypotheses — refresh market data first.", stocksTested: 0, barsPerStock: 0, costNote: "", results: [] };
      const results = HYPOTHESES.map((h) => testHypothesis(h, usable));
      for (const r of results) await recordTrial(ctx, "hypothesis", r.name, r.outSample.avgRetPct);
      await log(ctx, `Hypothesis lab run on ${usable.length} stocks: ${results.map((r) => `${r.name.split(" (")[0]} OOS avg ${r.outSample.avgRetPct}%/trade (${r.outSample.trades} trades)`).join("; ")}`);
      ctx.invalidateQueries();
      return {
        ok: true,
        message: "Each hypothesis was fitted on the first 60% of history and judged on the last 40% it never saw (out-of-sample). An idea that only works in-sample is usually curve-fitting, not an edge.",
        stocksTested: usable.length,
        barsPerStock: Math.round(usable.reduce((s, u) => s + u.bars.length, 0) / usable.length),
        costNote: `Every trade charged the itemised delivery stack (STT, stamp, exchange, SEBI, GST, DP) plus spread/impact — about 0.32% round trip for a ₹20,000 position in a liquid stock, more for small/illiquid ones. No profit is guaranteed; most retail algo strategies lose to buy-and-hold after costs.`,
        results,
      };
    },
  }),

  getAltData: defineAction({
    description: "Returns the latest Bharat Demand Index scan (experimental alternative-data sector demand) crossed with price momentum per sector.",
    request: z.object({}),
    response: z.object({
      scan: altScanSchema.nullable(),
      sectors: z.array(z.object({
        id: z.string(), name: z.string(), proxy: z.string(),
        altScore: z.number().nullable(), priceScore: z.number(), demandIndex: z.number().nullable(),
        divergence: z.string(),
        stocks: z.array(z.object({ symbol: z.string(), label: z.string(), price: z.number().nullable(), priceScore: z.number(), signal: z.string(), momentum20: z.number().nullable() })),
      })),
    }),
    async handler(ctx) {
      await ensureSettings(ctx);
      const scan = await latestAltScan(ctx);
      return { scan, sectors: await sectorIndex(ctx, scan) };
    },
  }),

  runAltDataScan: defineAction({
    description: "Scans legal public signals (hiring, credit, festivals/footfall, Hinglish app chatter, auto demand, weather/capex) via web search and scores sector demand for the experimental Bharat Demand Index.",
    request: z.object({}),
    response: z.object({ ok: z.boolean(), message: z.string(), scan: altScanSchema.nullable() }),
    async handler(ctx) {
      await ensureSettings(ctx);
      const gathered = await Promise.all(ALT_QUERIES.map(async (q) => {
        try {
          const res = await ctx.tool.web_search(q.query);
          const content = res.content as unknown as { results?: { title: string; url: string | null; snippet: string | null; source: string | null }[] };
          const results = (content.results ?? []).slice(0, 4);
          return { ...q, results };
        } catch { return { ...q, results: [] }; }
      }));
      const usable = gathered.filter((g) => g.results.length);
      if (!usable.length) return { ok: false, message: "Public-signal search returned nothing right now. Try again in a bit — no scores were invented.", scan: await latestAltScan(ctx) };
      const evidenceText = usable.map((g) =>
        `SIGNAL ${g.id} (${g.label}, sector ${g.sector}):\n` +
        g.results.map((r, i) => `[${i + 1}] ${r.title} (${r.source ?? "web"}) ${r.url ?? ""}\n${(r.snippet ?? "").slice(0, 600)}`).join("\n")
      ).join("\n\n");
      const scored = await ctx.inference.complete(
        `You are scoring an experimental India alternative-data demand index from public web snippets only. For each SIGNAL below, give a demand score from -100 (demand collapsing) to +100 (demand surging) for its sector, based ONLY on the snippets provided. If evidence is weak, mixed or stale, score near 0 and mark confidence low. Evidence must be 1-2 plain sentences referencing what the snippets actually say, with numbers when present. Never invent facts not in the snippets. Also write a 2-sentence overall summary of Indian demand conditions. This is an experiment, not investment advice.\n\n${evidenceText}`,
        {
          schema: z.object({
            summary: z.string(),
            signals: z.array(z.object({
              id: z.string(), score: z.number().min(-100).max(100),
              confidence: z.enum(["low", "medium", "high"]), evidence: z.string(),
            })),
          }),
        },
      );
      const signals = usable.map((g) => {
        const s = scored.signals.find((x) => x.id === g.id);
        return {
          id: g.id, label: g.label, sector: g.sector,
          score: Math.round(s?.score ?? 0), confidence: s?.confidence ?? ("low" as const),
          evidence: s?.evidence ?? "No usable evidence in search results; scored neutral.",
          sources: g.results.filter((r) => r.url).slice(0, 3).map((r) => ({ title: r.title, url: r.url as string })),
        };
      });
      const scan: AltScan = { summary: scored.summary, signals, createdAt: new Date().toISOString() };
      await ctx.db<typeof schema>().insert(schema.altScans).values({ payloadJson: JSON.stringify(scan) });
      await log(ctx, `Bharat Demand Index scan: ${signals.map((s) => `${s.label} ${s.score > 0 ? "+" : ""}${s.score}`).join("; ")}. Experimental, public data only.`);
      ctx.invalidateQueries();
      return { ok: true, message: "Scan complete. Scores are experimental readings of public signals — paper-test before believing any of them.", scan };
    },
  }),

  paperTestAltSignal: defineAction({
    description: "Paper-buys one stock at the configured position size to test an alternative-data divergence, respecting kill switch and max positions. Virtual money only.",
    request: z.object({ symbol: z.string().min(1).max(24) }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const s = await ensureSettings(ctx);
      if (s.killSwitch) return { ok: false, message: "Kill switch is ON — paper-test blocked. Turn it off in Risk & Learn." };
      const db = ctx.db<typeof schema>();
      const holds = await db.select().from(schema.holdings);
      if (!holds.some((h) => h.symbol === args.symbol) && holds.length >= s.maxPositions)
        return { ok: false, message: `Already at max ${s.maxPositions} positions. Sell something first — risk limits apply to experiments too.` };
      const quotes = await loadQuotes(ctx);
      const q = quotes.find((x) => x.symbol === args.symbol);
      if (!q || q.price == null) return { ok: false, message: "No quote yet — refresh market data first." };
      const { equity } = await snapshotEquity(ctx);
      const budget = Math.min((equity * Math.min(s.positionSizePct, s.maxPositionPct)) / 100, s.cash * 0.98);
      const qty = Math.floor(budget / q.price);
      if (qty < 1) return { ok: false, message: `Position budget ₹${Math.round(budget).toLocaleString("en-IN")} can't buy 1 share at ₹${q.price}.` };
      const scan = await latestAltScan(ctx);
      const err = await paperFill(ctx, args.symbol, "BUY", qty, q.price,
        `Alt-data paper-test (Bharat Demand Index${scan ? `, scan ${scan.createdAt.slice(0, 10)}` : ""})`, "alt-data");
      if (err) return { ok: false, message: err };
      await snapshotEquity(ctx);
      ctx.invalidateQueries();
      return { ok: true, message: `Paper-test opened: ${qty} × ${q.label} @ ₹${q.price.toLocaleString("en-IN")}. Journal will judge whether the alt-data signal earned its keep.` };
    },
  }),

  getQuantAnalytics: defineAction({
    description: "Aladdin-lite risk analytics: market regime exposure scalar, cross-sectional multifactor ranking (vol-adjusted momentum, low-vol, trend; quality/value unavailable without point-in-time fundamentals), portfolio VaR/Expected Shortfall, beta, volatility, sector concentration, stress tests, drawdown ladder state and the trial ledger count.",
    request: z.object({}),
    response: z.object({
      regime: z.object({ label: z.string(), exposureScalar: z.number(), breadthPct: z.number().nullable(), universeVs200Pct: z.number().nullable(), vol20AnnPct: z.number().nullable(), note: z.string() }),
      factors: z.array(z.object({
        symbol: z.string(), label: z.string(), sector: z.string(), price: z.number().nullable(), rank: z.number(),
        composite: z.number(), momentumZ: z.number(), lowVolZ: z.number(), trendZ: z.number(),
        mom6Pct: z.number().nullable(), mom12Pct: z.number().nullable(), volAnnPct: z.number().nullable(),
      })),
      factorUniverse: z.number(),
      portfolio: z.object({
        equity: z.number(), holdingsValue: z.number(), cashPct: z.number(), positions: z.number(),
        var95_1d: z.number(), var99_1d: z.number(), es95_1d: z.number(), var95_10d: z.number(),
        volAnnPct: z.number(), beta: z.number(), avgCorrelation: z.number().nullable(),
        drawdownPct: z.number(), drawdownNote: z.string(), riskScalar: z.number(),
        sectorExposure: z.array(z.object({ sector: z.string(), value: z.number(), pct: z.number() })),
        stress: z.array(z.object({ name: z.string(), pnl: z.number(), note: z.string() })),
        note: z.string(),
      }),
      trials: z.object({ count: z.number(), recent: z.array(z.object({ kind: z.string(), detail: z.string(), resultPct: z.number().nullable(), createdAt: z.string() })) }),
    }),
    async handler(ctx) {
      const s = await ensureSettings(ctx);
      const db = ctx.db<typeof schema>();
      const quotes = await loadQuotes(ctx);
      const regime = marketRegime(quotes);
      const factors = factorTable(quotes);
      const holds = await db.select().from(schema.holdings);
      const priceOf = new Map(quotes.map((q) => [q.symbol, q.price]));
      const sectorOf = new Map(quotes.map((q) => [q.symbol, q.sector]));
      const labelOf = new Map(quotes.map((q) => [q.symbol, q.label]));
      const holdingsValue = holds.reduce((sum, h) => sum + h.qty * (priceOf.get(h.symbol) ?? h.avgPrice), 0);
      const equity = s.cash + holdingsValue;
      const snaps = await db.select().from(schema.equitySnapshots).orderBy(asc(schema.equitySnapshots.id));
      const peak = Math.max(equity, s.initialCapital, ...snaps.map((x) => x.equity));
      const dd = drawdownScalar(equity, peak);

      // Historical-simulation VaR/ES from the actual holdings' daily returns.
      const calCounts = new Map<string, number>();
      for (const q of quotes) for (const b of q.bars) calCounts.set(b.date, (calCounts.get(b.date) ?? 0) + 1);
      const calendar = [...calCounts.entries()].filter(([, n]) => n >= quotes.length * 0.8).map(([d]) => d).sort().slice(-251);
      const closeOn = (sym: string, date: string): number | null => {
        const q = quotes.find((x) => x.symbol === sym);
        if (!q) return null;
        let last: number | null = null;
        for (const b of q.bars) { if (b.date <= date) last = b.close; else break; }
        return last;
      };
      const portRets: number[] = [];
      const perStockRets = new Map<string, number[]>();
      for (let i = 1; i < calendar.length; i++) {
        const d0 = calendar[i - 1] ?? "", d1 = calendar[i] ?? "";
        let r = 0;
        for (const h of holds) {
          const a = closeOn(h.symbol, d0), b = closeOn(h.symbol, d1);
          const w = equity > 0 ? (h.qty * (priceOf.get(h.symbol) ?? h.avgPrice)) / equity : 0;
          const sr = a && b ? b / a - 1 : 0;
          r += w * sr;
          const arr = perStockRets.get(h.symbol) ?? []; arr.push(sr); perStockRets.set(h.symbol, arr);
        }
        portRets.push(r);
      }
      const sorted = [...portRets].sort((a, b) => a - b);
      const quantileLoss = (q: number) => {
        if (!sorted.length || !holds.length) return 0;
        const v = sorted[Math.max(0, Math.floor((1 - q) * sorted.length) - 1)] ?? 0;
        return round2(Math.max(0, -v * equity));
      };
      const tail = sorted.slice(0, Math.max(1, Math.floor(0.05 * sorted.length)));
      const es95 = holds.length && tail.length ? round2(Math.max(0, -(tail.reduce((a, b) => a + b, 0) / tail.length) * equity)) : 0;
      const volAnn = round2(stdev(portRets) * Math.sqrt(252) * 100);
      // Beta vs equal-weight universe.
      const uni = universeSeries(quotes);
      const uniByDate = new Map(uni.map((x) => [x.date, x.level]));
      const uniRets: number[] = [];
      for (let i = 1; i < calendar.length; i++) {
        const a = uniByDate.get(calendar[i - 1] ?? ""), b = uniByDate.get(calendar[i] ?? "");
        uniRets.push(a && b ? b / a - 1 : 0);
      }
      const cov = (xs: number[], ys: number[]) => {
        const n = Math.min(xs.length, ys.length); if (!n) return 0;
        const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
        return xs.slice(0, n).reduce((sum, x, i) => sum + (x - mx) * ((ys[i] ?? 0) - my), 0) / n;
      };
      const beta = holds.length && stdev(uniRets) > 0 ? round2(cov(portRets, uniRets) / (stdev(uniRets) ** 2)) : 0;
      const corrPairs: number[] = [];
      const syms = [...perStockRets.keys()];
      for (let i = 0; i < syms.length; i++) for (let j = i + 1; j < syms.length; j++) {
        const a = perStockRets.get(syms[i] ?? "") ?? [], b = perStockRets.get(syms[j] ?? "") ?? [];
        if (stdev(a) > 0 && stdev(b) > 0) corrPairs.push(cov(a, b) / (stdev(a) * stdev(b)));
      }
      const sectorMap = new Map<string, number>();
      for (const h of holds) {
        const sec = sectorOf.get(h.symbol) ?? "My added";
        sectorMap.set(sec, (sectorMap.get(sec) ?? 0) + h.qty * (priceOf.get(h.symbol) ?? h.avgPrice));
      }
      const sectorExposure = [...sectorMap.entries()].map(([sector, value]) => ({
        sector, value: round2(value), pct: equity ? round2((value / equity) * 100) : 0,
      })).sort((a, b) => b.value - a.value);
      const biggest = [...holds].sort((a, b) => b.qty * (priceOf.get(b.symbol) ?? b.avgPrice) - a.qty * (priceOf.get(a.symbol) ?? a.avgPrice))[0];
      const biggestValue = biggest ? biggest.qty * (priceOf.get(biggest.symbol) ?? biggest.avgPrice) : 0;
      const stress = [
        { name: "Market −10%", pnl: round2(-0.10 * beta * equity), note: "Beta-scaled; correlations jump toward 1 in crashes, so treat as a floor, not a cap." },
        { name: "Market −20%", pnl: round2(-0.20 * beta * equity), note: "2008/2020-style leg. Stops may not fill at the stop price in gaps/circuits." },
        { name: "Market −30%", pnl: round2(-0.30 * beta * equity), note: "Tail scenario. Recovery from −30% needs +43% just to break even." },
        { name: biggest ? `Biggest holding (${labelOf.get(biggest.symbol) ?? biggest.symbol}) −30%` : "Single-name −30%", pnl: round2(-0.30 * biggestValue), note: "One bad result/fraud headline in your largest position." },
        { name: sectorExposure[0] ? `Largest sector (${sectorExposure[0].sector}) −15%` : "Sector shock −15%", pnl: round2(-0.15 * (sectorExposure[0]?.value ?? 0)), note: "Sector-wide shock (policy, rates, commodity)." },
        { name: "Liquidity freeze (exit costs ×5)", pnl: round2(-holdingsValue * 0.0011 * 5), note: "Spreads widen, lower-circuit locks block exits; cost of getting out, not price fall." },
      ];
      const trialRows = await db.select().from(schema.trialLedger).orderBy(desc(schema.trialLedger.id)).limit(12);
      const allTrials = await db.select().from(schema.trialLedger);
      return {
        regime,
        factors: factors.slice(0, 30).map((f) => ({
          symbol: f.symbol, label: f.label, sector: f.sector, price: f.price, rank: f.rank,
          composite: f.composite, momentumZ: f.momentumZ, lowVolZ: f.lowVolZ, trendZ: f.trendZ,
          mom6Pct: f.mom6Pct, mom12Pct: f.mom12Pct, volAnnPct: f.volAnnPct,
        })),
        factorUniverse: factors.length,
        portfolio: {
          equity: round2(equity), holdingsValue: round2(holdingsValue),
          cashPct: equity ? round2((s.cash / equity) * 100) : 100, positions: holds.length,
          var95_1d: quantileLoss(0.95), var99_1d: quantileLoss(0.99), es95_1d: es95,
          var95_10d: round2(quantileLoss(0.95) * Math.sqrt(10)),
          volAnnPct: volAnn, beta,
          avgCorrelation: corrPairs.length ? round2(corrPairs.reduce((a, b) => a + b, 0) / corrPairs.length) : null,
          drawdownPct: dd.drawdownPct, drawdownNote: dd.note,
          riskScalar: round2(regime.exposureScalar * dd.scalar),
          sectorExposure, stress,
          note: holds.length
            ? "VaR is a threshold, not a maximum loss: on the worst 5% of days losses exceeded VaR95, averaging Expected Shortfall. Historical VaR assumes the last ~250 days resemble tomorrow — in a regime break it understates risk."
            : "No holdings right now, so portfolio VaR/ES/stress are zero — cash has no market risk and also earns nothing. Run the algo or paper-buy to see live risk numbers.",
        },
        trials: {
          count: allTrials.length,
          recent: trialRows.map((r) => ({ kind: r.kind, detail: r.detail, resultPct: r.resultPct, createdAt: r.createdAt.toISOString() })),
        },
      };
    },
  }),

  runValidation: defineAction({
    description: "Walk-forward validation of the selected strategy: four consecutive 22-trading-day out-of-sample folds (each starting in cash, no lookahead), stitched equity, annualised Sharpe, deflated Sharpe corrected for every trial in the ledger, and a 2x-cost stress rerun. Read-only; paper portfolio untouched.",
    request: z.object({ capital: z.number().min(1000).max(10000000).optional() }),
    response: z.object({
      ok: z.boolean(), message: z.string(), strategy: z.string(), capital: z.number(),
      folds: z.array(z.object({ from: z.string(), to: z.string(), pnl: z.number(), pnlPct: z.number(), maxDrawdownPct: z.number(), trades: z.number() })),
      stitchedPnlPct: z.number(), sharpeAnn: z.number(), deflatedSharpe: z.number(), trialCount: z.number(),
      costStressPnlPct: z.number(), verdict: z.string(),
    }),
    async handler(ctx, args) {
      const s = await ensureSettings(ctx);
      const capital = args.capital ?? 100000;
      const strategy = (STRATEGY_IDS.includes(s.strategy as Strategy) ? s.strategy : "combo") as Strategy;
      const empty = { ok: false, strategy, capital, folds: [], stitchedPnlPct: 0, sharpeAnn: 0, deflatedSharpe: 0, trialCount: 0, costStressPnlPct: 0, verdict: "" };
      let quotes = await loadQuotes(ctx);
      if (quotes.filter((q) => q.bars.length >= 150).length < 20) {
        try { await refreshQuotes(ctx); quotes = await loadQuotes(ctx); } catch { /* cache */ }
      }
      const usable = quotes.filter((q) => q.bars.length >= 150);
      if (usable.length < 20) return { ...empty, message: "Not enough cached history for walk-forward validation — refresh market data first." };
      const dateCounts = new Map<string, number>();
      for (const q of usable) for (const b of q.bars) dateCounts.set(b.date, (dateCounts.get(b.date) ?? 0) + 1);
      const calendar = [...dateCounts.entries()].filter(([, n]) => n >= usable.length * 0.8).map(([d]) => d).sort();
      const FOLD = 22, NFOLD = 4;
      if (calendar.length < FOLD * NFOLD + 1) return { ...empty, message: "Price history too short for four 22-day folds." };
      const folds: { from: string; to: string; pnl: number; pnlPct: number; maxDrawdownPct: number; trades: number }[] = [];
      const dailyReturns: number[] = [];
      let equityMult = 1, costMultEquity = 1;
      for (let f = NFOLD - 1; f >= 0; f--) {
        const end = calendar.length - f * FOLD;
        const dates = calendar.slice(end - FOLD - 1, end);
        const sim = simulateWindow(usable, dates, strategy, capital, s, "validation fold");
        const sim2x = simulateWindow(usable, dates, strategy, capital, s, "validation fold", 2);
        folds.push({
          from: dates[1] ?? "", to: dates[dates.length - 1] ?? "",
          pnl: sim.pnl, pnlPct: sim.pnlPct, maxDrawdownPct: sim.maxDrawdownPct, trades: sim.trades.length,
        });
        let prev = capital;
        for (const day of sim.daily.slice(1)) { dailyReturns.push(prev > 0 ? day.equity / prev - 1 : 0); prev = day.equity; }
        equityMult *= 1 + sim.pnlPct / 100;
        costMultEquity *= 1 + sim2x.pnlPct / 100;
      }
      const stitchedPnlPct = round2((equityMult - 1) * 100);
      const costStressPnlPct = round2((costMultEquity - 1) * 100);
      await recordTrial(ctx, "validation", `${strategy} walk-forward 4x22d, capital ₹${capital}`, stitchedPnlPct);
      const trialCount = (await ctx.db<typeof schema>().select().from(schema.trialLedger)).length;
      const { sharpeAnn, dsr } = deflatedSharpe(dailyReturns, trialCount);
      const verdict = dsr >= 0.95 && costStressPnlPct > 0
        ? "Passes this bar: deflated Sharpe ≥0.95 after correcting for every trial logged, and still profitable at 2× costs. Still paper-trade for months — this is necessary, not sufficient."
        : dsr >= 0.8
          ? "Promising but not proven: deflated Sharpe below the 0.95 bar once trial count is counted. More out-of-sample paper time, not more parameter tuning."
          : "Not proven: after correcting for the number of trials run, this Sharpe could plausibly be luck. Do not risk real money on it yet — keep paper-trading and logging trials honestly.";
      return {
        ok: true,
        message: `Four consecutive 22-day folds, each starting in cash with decisions only on data available that close (no lookahead), charges + slippage included, liquidated at each fold end. Survivorship caveat: scan list is today's liquid universe. Deflated Sharpe (approx.) corrects for all ${trialCount} trials in the ledger — every backtest you run makes the bar higher, which is the point.`,
        strategy, capital, folds, stitchedPnlPct, sharpeAnn, deflatedSharpe: dsr, trialCount, costStressPnlPct, verdict,
      };
    },
  }),
  runSizingRace: defineAction({
    description: "Portfolio sizing horse-race: identical multifactor top-20 selection and 20-trading-day rebalances over the last ~5 months, weighted six ways (1/N, inverse-vol, ERC, HRP, min-variance on shrunk covariance, inverse-vol with 12% vol target), all charged the itemised delivery cost engine. Reports net return, volatility, max drawdown, turnover, cost drag and today's weights per method. Read-only; paper portfolio untouched.",
    request: z.object({ capital: z.number().min(10000).max(10000000).optional() }),
    response: z.object({
      ok: z.boolean(), message: z.string(), capital: z.number(),
      from: z.string(), to: z.string(), rebalances: z.number(), namesPerBook: z.number(),
      universeEwPct: z.number(),
      methods: z.array(z.object({
        id: z.string(), name: z.string(), note: z.string(),
        netReturnPct: z.number(), volAnnPct: z.number(), maxDrawdownPct: z.number(),
        turnoverPct: z.number(), costDragBps: z.number(), avgMaxWeightPct: z.number(),
        todayCashPct: z.number(), todayPredVolPct: z.number(),
        todayTop: z.array(z.object({ label: z.string(), weightPct: z.number() })),
      })),
      verdict: z.string(),
    }),
    async handler(ctx, args) {
      const capital = args.capital ?? 100000;
      const empty = { ok: false, capital, from: "", to: "", rebalances: 0, namesPerBook: 0, universeEwPct: 0, methods: [], verdict: "" };
      let quotes = await loadQuotes(ctx);
      if (quotes.filter((q) => q.bars.length >= 200).length < 30) {
        try { await refreshQuotes(ctx); quotes = await loadQuotes(ctx); } catch { /* cache */ }
      }
      const usable = quotes.filter((q) => q.bars.length >= 200);
      if (usable.length < 30) return { ...empty, message: "Not enough cached history for the sizing race — refresh market data first." };
      const dateCounts = new Map<string, number>();
      for (const q of usable) for (const b of q.bars) dateCounts.set(b.date, (dateCounts.get(b.date) ?? 0) + 1);
      const calendar = [...dateCounts.entries()].filter(([, n]) => n >= usable.length * 0.8).map(([d]) => d).sort();
      const HOLD = 20, PERIODS = 5, NAMES = 20, LOOKBACK = 120;
      if (calendar.length < HOLD * PERIODS + 1) return { ...empty, message: "Price history too short for five 20-day sizing periods." };
      const rebalanceDates = Array.from({ length: PERIODS }, (_, k) => calendar[calendar.length - 1 - HOLD * (PERIODS - k)] ?? "");
      const endDate = calendar[calendar.length - 1] ?? "";
      const closeMap = new Map(usable.map((q) => [q.symbol, new Map(q.bars.map((b) => [b.date, b.close]))]));
      const idxMap = new Map(usable.map((q) => [q.symbol, new Map(q.bars.map((b, i) => [b.date, i]))]));
      const closeOn = (sym: string, date: string): number | null => {
        const m = closeMap.get(sym);
        if (!m) return null;
        let last: number | null = null;
        for (const [d, c] of m) { if (d <= date) last = c; else break; }
        return last;
      };
      // Selection at a date: multifactor top ranks, liquid, max 3 per sector.
      const selectAt = (date: string) => {
        const ranked = factorTable(usable, date);
        const picked: typeof ranked = [];
        const sectorCount = new Map<string, number>();
        for (const f of ranked) {
          if (picked.length >= NAMES) break;
          if (f.price == null || f.price < 20) continue;
          const q = usable.find((x) => x.symbol === f.symbol);
          const idx = idxMap.get(f.symbol)?.get(date);
          if (!q || idx == null) continue;
          const liq = liquidityAt(q.bars, idx);
          if ((liq.advInr ?? 0) < 2e7) continue;
          if ((sectorCount.get(f.sector) ?? 0) >= 3) continue;
          picked.push(f);
          sectorCount.set(f.sector, (sectorCount.get(f.sector) ?? 0) + 1);
        }
        return picked;
      };
      const trailingRets = (symbols: string[], date: string): number[][] => {
        const endIdx = calendar.indexOf(date);
        const days = calendar.slice(Math.max(0, endIdx - LOOKBACK), endIdx + 1);
        return symbols.map((sym) => {
          const out: number[] = [];
          for (let i = 1; i < days.length; i++) {
            const a = closeOn(sym, days[i - 1] ?? ""), b = closeOn(sym, days[i] ?? "");
            out.push(a && b ? Math.log(b / a) : 0);
          }
          return out;
        });
      };

      type Book = { cash: number; holdings: Map<string, number>; equityPath: number[]; turnoverValue: number; costs: number; maxWeights: number[] };
      const books = new Map<SizingMethodId, Book>(
        SIZING_METHODS.map((m) => [m.id, { cash: capital, holdings: new Map(), equityPath: [capital], turnoverValue: 0, costs: 0, maxWeights: [] }]),
      );
      const allDays = calendar.slice(calendar.indexOf(rebalanceDates[0] ?? ""), calendar.indexOf(endDate) + 1);
      for (const date of allDays) {
        // Mark to this close first; rebalances then trade AT this close, so
        // newly bought names never earn a move from before they were bought.
        const dayIdx = calendar.indexOf(date);
        const prevDate = calendar[dayIdx - 1] ?? date;
        if (date !== rebalanceDates[0]) {
          for (const book of books.values()) {
            for (const [sym, value] of book.holdings) {
              const a = closeOn(sym, prevDate), b = closeOn(sym, date);
              if (a && b) book.holdings.set(sym, value * (b / a));
            }
          }
        }
        const isRebalance = rebalanceDates.includes(date);
        if (isRebalance) {
          const picked = selectAt(date);
          const symbols = picked.map((f) => f.symbol);
          const rets = trailingRets(symbols, date);
          for (const m of SIZING_METHODS) {
            const book = books.get(m.id);
            if (!book) continue;
            const equity = book.cash + [...book.holdings.values()].reduce((s, x) => s + x, 0);
            const { weights } = sizingWeights(m.id, rets);
            book.maxWeights.push(Math.max(...weights, 0) * 100);
            const target = new Map(symbols.map((sym, i) => [sym, equity * (weights[i] ?? 0)]));
            const allSyms = new Set([...book.holdings.keys(), ...target.keys()]);
            let cashDelta = 0;
            for (const sym of allSyms) {
              const cur = book.holdings.get(sym) ?? 0;
              const tgt = target.get(sym) ?? 0;
              const diff = tgt - cur;
              // No-trade band: adjustments under ₹500 or 0.5% of equity are
              // skipped — flat DP charge makes tiny sells pure cost.
              if (Math.abs(diff) < Math.max(500, equity * 0.005) && tgt > 0) continue;
              if (Math.abs(diff) < 1) continue;
              const q = usable.find((x) => x.symbol === sym);
              const idx = idxMap.get(sym)?.get(date);
              const liq = q && idx != null ? liquidityAt(q.bars, idx) : { advInr: null, dailyVolPct: null };
              const cost = Math.abs(diff) * executionCostFraction(diff > 0 ? "BUY" : "SELL", Math.abs(diff), liq.advInr, liq.dailyVolPct);
              book.costs += cost; book.turnoverValue += Math.abs(diff);
              cashDelta -= diff + cost;
              if (tgt > 0) book.holdings.set(sym, tgt); else book.holdings.delete(sym);
            }
            book.cash += cashDelta;
          }
        }
        for (const book of books.values()) {
          book.equityPath.push(book.cash + [...book.holdings.values()].reduce((s, x) => s + x, 0));
        }
      }
      // Today's weights (selection as of the latest close).
      const todayPicked = selectAt(endDate);
      const todayRets = trailingRets(todayPicked.map((f) => f.symbol), endDate);
      const methods = SIZING_METHODS.map((m) => {
        const book = books.get(m.id) as Book;
        const path = book.equityPath;
        const finalEquity = path[path.length - 1] ?? capital;
        const dailyRets = path.slice(1).map((e, i) => (path[i] ? e / (path[i] as number) - 1 : 0));
        let peak = capital, maxDD = 0;
        for (const e of path) { peak = Math.max(peak, e); if (peak > 0) maxDD = Math.max(maxDD, ((peak - e) / peak) * 100); }
        const today = sizingWeights(m.id, todayRets);
        return {
          id: m.id, name: m.name, note: m.note,
          netReturnPct: round2(((finalEquity / capital) - 1) * 100),
          volAnnPct: round2(stdev(dailyRets) * Math.sqrt(252) * 100),
          maxDrawdownPct: round2(maxDD),
          turnoverPct: round2((book.turnoverValue / capital) * 100),
          costDragBps: round2((book.costs / capital) * 10000),
          avgMaxWeightPct: round2(book.maxWeights.reduce((s, x) => s + x, 0) / Math.max(book.maxWeights.length, 1)),
          todayCashPct: round2(today.cashWeight * 100),
          todayPredVolPct: today.predVolAnnPct,
          todayTop: todayPicked
            .map((f, i) => ({ label: f.label, weightPct: round2((today.weights[i] ?? 0) * 100) }))
            .sort((a, b) => b.weightPct - a.weightPct).slice(0, 5),
        };
      });
      const uni = universeSeries(usable);
      const uniFrom = uni.find((x) => x.date >= (rebalanceDates[0] ?? ""))?.level;
      const uniTo = uni[uni.length - 1]?.level;
      const universeEwPct = uniFrom && uniTo ? round2(((uniTo / uniFrom) - 1) * 100) : 0;
      const best = [...methods].sort((a, b) => b.netReturnPct - a.netReturnPct)[0];
      const equal = methods.find((m) => m.id === "equal");
      await recordTrial(ctx, "sizing-race", `6 methods, top-${NAMES} multifactor, ${PERIODS}x${HOLD}d, capital ₹${capital}`, best?.netReturnPct ?? null);
      const verdict = best && equal
        ? `${best.name} finished first this window (${best.netReturnPct >= 0 ? "+" : ""}${best.netReturnPct}% net, max drawdown −${best.maxDrawdownPct}%, cost drag ${best.costDragBps}bp) vs 1/N at ${equal.netReturnPct >= 0 ? "+" : ""}${equal.netReturnPct}%. One ~5-month window cannot crown a sizing method — DeMiguel et al. needed thousands of months to separate optimizers from 1/N. Judge on drawdown, turnover and weight stability across many windows, and keep 1/N unless a method wins repeatedly net of costs.${best.avgMaxWeightPct >= 14.9 ? " Warning: the winner's largest weight sat at the 15% cap — that concentration, not sizing skill, may explain the result." : ""}`
        : "";
      return {
        ok: true,
        message: `Identical multifactor top-${NAMES} selection (max 3/sector, liquidity-filtered), rebalanced every ${HOLD} trading days, ${PERIODS} periods, weights from trailing ${LOOKBACK} days only (no lookahead), every trade charged the itemised delivery engine. Equal-weight universe over the same window: ${universeEwPct >= 0 ? "+" : ""}${universeEwPct}%. Survivorship caveat: today's liquid universe. Logged as one trial in the ledger.`,
        capital, from: rebalanceDates[0] ?? "", to: endDate, rebalances: PERIODS, namesPerBook: NAMES,
        universeEwPct, methods, verdict,
      };
    },
  }),
} satisfies ActionsModule;
