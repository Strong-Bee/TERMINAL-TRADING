import { fetchWithRetry, mapLimit } from "../fetch";
import { cachedFetch } from "../cache";
import { tracked, type MarketDataProvider } from "./base-provider";
import {
  ProviderError,
  type AssetClass,
  type Candle,
  type CandleInterval,
  type CompanyProfile,
  type FinancialStatements,
  type Quote,
  type SearchHit,
} from "../types";

const HOST = "https://query1.finance.yahoo.com";
const PROVIDER = "yahoo";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

/* ------------------------------------------------------------------ */
/* Cookie + crumb management (required by v7/v10 endpoints)             */
/* ------------------------------------------------------------------ */

let cookie: string | null = null;
let crumb: string | null = null;
let crumbExpiresAt = 0;

async function getCrumb(): Promise<{ cookie: string; crumb: string }> {
  if (cookie && crumb && Date.now() < crumbExpiresAt) return { cookie, crumb };
  // Step 1: hit fc.yahoo.com — returns 404 but sets the session cookie.
  const res = await fetch("https://fc.yahoo.com", { headers: { "User-Agent": UA } }).catch(() => null);
  const setCookies: string[] = res?.headers.getSetCookie?.() ?? [];
  const collected = setCookies.map((c) => c.split(";")[0]).join("; ");
  if (!collected) {
    // Some edge runtimes strip Set-Cookie; try the consent-free finance host.
    const alt = await fetch("https://finance.yahoo.com", { headers: { "User-Agent": UA } }).catch(() => null);
    const altCookies = alt?.headers.getSetCookie?.() ?? [];
    const altJoined = altCookies.map((c) => c.split(";")[0]).join("; ");
    if (!altJoined) throw new ProviderError("yahoo: unable to obtain session cookie", PROVIDER, undefined, true);
    cookie = altJoined;
  } else {
    cookie = collected;
  }
  // Step 2: exchange cookie for crumb.
  const crumbRes = await fetchWithRetry(
    `${HOST}/v1/test/getcrumb`,
    PROVIDER,
    { headers: { Cookie: cookie, "User-Agent": UA } },
    { retries: 1, timeoutMs: 8000 },
  );
  const text = (await crumbRes.text()).trim();
  if (!text || text.length > 32 || text.includes("<")) {
    throw new ProviderError("yahoo: crumb rejected", PROVIDER, crumbRes.status, true);
  }
  crumb = text;
  crumbExpiresAt = Date.now() + 25 * 60 * 1000;
  return { cookie: cookie!, crumb: crumb };
}

async function yahooGet(path: string, needsCrumb: boolean): Promise<Response> {
  if (!needsCrumb) {
    return fetchWithRetry(`${HOST}${path}`, PROVIDER, { headers: { "User-Agent": UA } }, { timeoutMs: 12000 });
  }
  const { cookie: c, crumb: cr } = await getCrumb();
  const sep = path.includes("?") ? "&" : "?";
  return fetchWithRetry(
    `${HOST}${path}${sep}crumb=${encodeURIComponent(cr)}`,
    PROVIDER,
    { headers: { Cookie: c, "User-Agent": UA } },
    { timeoutMs: 12000 },
  );
}

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

const n = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function quoteTypeToAssetClass(t: string): AssetClass {
  switch (t) {
    case "EQUITY": return "stock";
    case "ETF": return "etf";
    case "INDEX": return "index";
    case "CURRENCY": return "forex";
    case "FUTURES": return "future";
    case "CRYPTOCURRENCY": return "crypto";
    case "MUTUALFUND": return "etf";
    default: return "stock";
  }
}

/** Map terminal interval → Yahoo (range, interval) pair honoring Yahoo limits. */
function planFetch(interval: CandleInterval, limit: number): { range: string; yInterval: string; aggregateTo?: number } {
  switch (interval) {
    case "1m": return { range: limit <= 390 ? "1d" : "5d", yInterval: "1m" };
    case "3m": return { range: "5d", yInterval: "5m", aggregateTo: 3 };
    case "5m": return { range: "1mo", yInterval: "5m" };
    case "15m": return { range: "3mo", yInterval: "15m" };
    case "30m": return { range: "3mo", yInterval: "30m" };
    case "1h": return { range: "1y", yInterval: "60m" };
    case "2h": return { range: "1y", yInterval: "60m", aggregateTo: 2 };
    case "4h": return { range: "1y", yInterval: "60m", aggregateTo: 4 };
    case "6h": return { range: "2y", yInterval: "60m", aggregateTo: 6 };
    case "8h": return { range: "2y", yInterval: "60m", aggregateTo: 8 };
    case "12h": return { range: "2y", yInterval: "60m", aggregateTo: 12 };
    case "1d": return { range: limit > 500 ? "10y" : "5y", yInterval: "1d" };
    case "1w": return { range: "10y", yInterval: "1wk" };
    case "1M": return { range: "max", yInterval: "1mo" };
  }
}

function aggregateCandles(candles: Candle[], buckets: number): Candle[] {
  if (buckets <= 1) return candles;
  const out: Candle[] = [];
  for (let i = 0; i < candles.length; i += buckets) {
    const chunk = candles.slice(i, i + buckets);
    if (chunk.length === 0) continue;
    out.push({
      time: chunk[0].time,
      open: chunk[0].open,
      high: Math.max(...chunk.map((c) => c.high)),
      low: Math.min(...chunk.map((c) => c.low)),
      close: chunk[chunk.length - 1].close,
      volume: chunk.reduce((s, c) => s + (c.volume ?? 0), 0),
    });
  }
  return out;
}

interface ChartMeta {
  symbol: string;
  currency?: string;
  exchangeName?: string;
  instrumentType?: string;
  regularMarketPrice?: number;
  chartPreviousClose?: number;
  previousClose?: number;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  regularMarketVolume?: number;
  marketState?: string;
  currentTradingPeriod?: { regular?: { start?: number; end?: number } };
}

/* ------------------------------------------------------------------ */
/* Provider                                                             */
/* ------------------------------------------------------------------ */

export class YahooProvider implements MarketDataProvider {
  readonly id = PROVIDER;
  readonly label = "Yahoo Finance (unofficial — availability varies)";
  readonly assetClasses: AssetClass[] = ["stock", "etf", "index", "forex", "commodity", "bond", "future"];
  readonly capabilities = {
    quotes: true,
    historical: true,
    orderBook: false,
    trades: false,
    search: true,
    websocket: false,
    fundamentals: true,
  };

  canHandle(symbol: string): boolean {
    // Anything that is not a pure-crypto pair: tickers, ^IDX, XXX=X, XX=F, TICK-JK …
    if (/^[A-Z0-9]{5,20}$/.test(symbol) && (symbol.endsWith("USDT") || symbol.endsWith("USDC"))) return false;
    return /^[A-Z0-9.\-=^]{1,20}(=[A-Z]{3}|\.JK|\.I|\.K|\.S|\.T|\.HK)?$/.test(symbol) || symbol.startsWith("^");
  }

  /* ------------------------------- quotes ------------------------------- */

  /** Raw v7 quote fields (marketCap, trailingPE, priceToBook…) for screener/heatmap. */
  async getRawQuotes(symbols: string[]): Promise<Record<string, unknown>[]> {
    if (symbols.length === 0) return [];
    return tracked(PROVIDER, async () => {
      const path = `/v7/finance/quote?symbols=${encodeURIComponent(symbols.join(","))}`;
      const res = await yahooGet(path, true);
      const json = (await res.json()) as { quoteResponse: { result: Record<string, unknown>[] } };
      return json.quoteResponse?.result ?? [];
    });
  }

  async getQuotes(symbols: string[]): Promise<Quote[]> {
    if (symbols.length === 0) return [];
    return tracked(PROVIDER, async () => {
      try {
        return await this.quotesV7(symbols);
      } catch {
        // v7 blocked (crumb/region issues): fall back to chart-meta per symbol.
        return await this.quotesViaChart(symbols);
      }
    });
  }

  private async quotesV7(symbols: string[]): Promise<Quote[]> {
    const path = `/v7/finance/quote?symbols=${encodeURIComponent(symbols.join(","))}`;
    const res = await yahooGet(path, true);
    const json = (await res.json()) as {
      quoteResponse: {
        result: Array<{
          symbol: string;
          regularMarketPrice: number;
          regularMarketChange: number;
          regularMarketChangePercent: number;
          regularMarketOpen: number;
          regularMarketDayHigh: number;
          regularMarketDayLow: number;
          regularMarketPreviousClose: number;
          regularMarketVolume: number;
          marketState: string;
          bid: number;
          ask: number;
          marketCap: number;
          fullExchangeName: string;
          currency: string;
          quoteType: string;
          regularMarketTime: number;
          fiftyTwoWeekHigh: number;
          fiftyTwoWeekLow: number;
        }>;
      };
    };
    const results = json.quoteResponse?.result ?? [];
    if (results.length === 0) throw new ProviderError("yahoo: empty quote response", PROVIDER, undefined, true);
    const fetchedAt = Date.now();
    return results.map((r) => ({
      symbol: r.symbol,
      price: n(r.regularMarketPrice),
      change: n(r.regularMarketChange),
      changePercent: n(r.regularMarketChangePercent),
      open: n(r.regularMarketOpen),
      high: n(r.regularMarketDayHigh),
      low: n(r.regularMarketDayLow),
      previousClose: n(r.regularMarketPreviousClose),
      volume: n(r.regularMarketVolume),
      bid: n(r.bid),
      ask: n(r.ask),
      marketCap: n(r.marketCap),
      dayRange: n(r.regularMarketDayLow) != null && n(r.regularMarketDayHigh) != null
        ? ([r.regularMarketDayLow, r.regularMarketDayHigh] as [number, number])
        : null,
      marketState: mapMarketState(r.marketState),
      provenance: {
        provider: PROVIDER,
        timestamp: (r.regularMarketTime ?? fetchedAt / 1000) * 1000,
        fetchedAt,
        status: "live",
        // Yahoo's public feed is real-time for US majors, delayed for some
        // international venues; it reports exchange-level state instead.
        isDelayed: r.fullExchangeName?.includes("Delayed") ?? undefined,
      },
    }));
  }

  private async quotesViaChart(symbols: string[]): Promise<Quote[]> {
    const fetchedAt = Date.now();
    return mapLimit(symbols, 6, async (symbol) => {
      const { value } = await cachedFetch(
        `yh:meta:${symbol}`,
        async () => {
          const res = await yahooGet(
            `/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d&includePrePost=false`,
            false,
          );
          const json = (await res.json()) as { chart: { result: Array<{ meta: ChartMeta }> } };
          const meta = json.chart?.result?.[0]?.meta;
          if (!meta) throw new ProviderError(`yahoo: no chart meta for ${symbol}`, PROVIDER, undefined, false);
          return meta;
        },
        { ttlMs: 20_000 },
      );
      const price = n(value.regularMarketPrice);
      const prev = n(value.chartPreviousClose) ?? n(value.previousClose);
      const change = price != null && prev != null ? price - prev : null;
      const state = mapMarketState(value.marketState ?? "CLOSED");
      const regular = value.currentTradingPeriod?.regular;
      return {
        symbol,
        price,
        change,
        changePercent: change != null && prev ? (change / prev) * 100 : null,
        open: null,
        high: n(value.regularMarketDayHigh),
        low: n(value.regularMarketDayLow),
        previousClose: prev,
        volume: n(value.regularMarketVolume),
        marketState: state,
        provenance: {
          provider: PROVIDER,
          timestamp: regular?.end ? regular.end * 1000 : fetchedAt,
          fetchedAt,
          status: "live",
        },
      } satisfies Quote;
    }).then((quotes) => quotes.filter((q) => q.price != null));
  }

  /* ----------------------------- historical ----------------------------- */

  async getHistorical(symbol: string, interval: CandleInterval, limit = 500): Promise<Candle[]> {
    return tracked(PROVIDER, async () => {
      const plan = planFetch(interval, limit);
      const path =
        `/v8/finance/chart/${encodeURIComponent(symbol)}` +
        `?interval=${plan.yInterval}&range=${plan.range}&includePrePost=false&events=div%2Csplit`;
      const res = await yahooGet(path, false);
      const json = (await res.json()) as {
        chart: {
          error: { code: string; description: string } | null;
          result: Array<{
            timestamp?: number[];
            indicators: { quote: Array<{ open: number[]; high: number[]; low: number[]; close: number[]; volume: (number | null)[] }> };
          }>;
        };
      };
      const result = json.chart?.result?.[0];
      if (!result?.timestamp) {
        throw new ProviderError(
          `yahoo chart error for ${symbol}: ${json.chart?.error?.description ?? "no data"}`,
          PROVIDER,
          undefined,
          false,
        );
      }
      const q = result.indicators.quote[0];
      const candles: Candle[] = [];
      for (let i = 0; i < result.timestamp.length; i++) {
        const open = n(q.open[i]);
        const close = n(q.close[i]);
        if (open == null || close == null) continue; // skip holes
        candles.push({
          time: result.timestamp[i],
          open,
          high: n(q.high[i]) ?? Math.max(open, close),
          low: n(q.low[i]) ?? Math.min(open, close),
          close,
          volume: n(q.volume[i]),
        });
      }
      const aggregated = aggregateCandles(candles, plan.aggregateTo ?? 1);
      return aggregated.slice(-limit);
    });
  }

  /* ------------------------------- search ------------------------------- */

  async search(query: string): Promise<SearchHit[]> {
    const q = query.trim();
    if (!q) return [];
    return tracked(PROVIDER, async () => {
      const { value } = await cachedFetch(
        `yh:search:${q.toLowerCase()}`,
        async () => {
          const res = await yahooGet(
            `/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=12&newsCount=0&listsCount=0`,
            false,
          );
          return (await res.json()) as {
            quotes: Array<{ symbol: string; shortname?: string; longname?: string; exchange?: string; quoteType: string }>;
          };
        },
        { ttlMs: 6 * 60 * 60 * 1000 },
      );
      return (value.quotes ?? [])
        .filter((x) => x.symbol)
        .map((x) => ({
          symbol: x.symbol,
          name: x.shortname || x.longname || x.symbol,
          assetClass: quoteTypeToAssetClass(x.quoteType),
          exchange: x.exchange,
          provider: PROVIDER,
        }));
    });
  }

  /* ----------------------------- fundamentals ---------------------------- */

  async getProfile(symbol: string): Promise<CompanyProfile> {
    return tracked(PROVIDER, async () => {
      const modules = [
        "assetProfile", "summaryDetail", "defaultKeyStatistics", "financialData",
        "price", "earningsTrend",
      ].join(",");
      const { value } = await cachedFetch(
        `yh:profile:${symbol}`,
        async () => {
          const res = await yahooGet(
            `/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=${modules}`,
            true,
          );
          const json = (await res.json()) as { quoteSummary: { result: Array<Record<string, unknown>> } };
          const r = json.quoteSummary?.result?.[0];
          if (!r) throw new ProviderError(`yahoo: no quoteSummary for ${symbol}`, PROVIDER, undefined, false);
          return r;
        },
        { ttlMs: 30 * 60 * 1000, staleGraceMs: 6 * 60 * 60 * 1000 },
      );

      const raw = (o: unknown, k: string): number | null => {
        const rec = o as Record<string, { raw?: number }> | undefined;
        return n(rec?.[k]?.raw);
      };
      const profile = value.assetProfile as Record<string, unknown> | undefined;
      const summary = value.summaryDetail as Record<string, unknown> | undefined;
      const stats = value.defaultKeyStatistics as Record<string, unknown> | undefined;
      const fin = value.financialData as Record<string, unknown> | undefined;
      const price = value.price as Record<string, unknown> | undefined;
      const trend = (value.earningsTrend as { trend?: Array<{ targetPrice?: { raw?: number } }> })?.trend?.[0];
      const fetchedAt = Date.now();

      return {
        symbol,
        name: (price?.longName as string) ?? (price?.shortName as string) ?? symbol,
        description: (profile?.longBusinessSummary as string) ?? "",
        sector: profile?.sector as string | undefined,
        industry: profile?.industry as string | undefined,
        country: profile?.country as string | undefined,
        website: profile?.website as string | undefined,
        employees: (profile?.fullTimeEmployees as number) ?? undefined,
        exchange: (price?.exchangeName as string) ?? undefined,
        metrics: {
          marketCap: raw(price, "marketCap"),
          peRatio: raw(summary, "trailingPE") ?? raw(stats, "trailingPE"),
          forwardPe: raw(summary, "forwardPE"),
          pbRatio: raw(stats, "priceToBook"),
          eps: raw(stats, "trailingEps") ?? raw(fin, "earningsPerShare"),
          dividendYield: (() => {
            const d = raw(summary, "dividendYield");
            // Yahoo reports dividendYield in percent on some modules, fraction on others.
            return d != null ? (d > 1 ? d : d * 100) : null;
          })(),
          beta: raw(summary, "beta") ?? raw(stats, "beta"),
          revenueTtm: raw(fin, "totalRevenue"),
          grossMargin: pct(fin, "grossMargins"),
          operatingMargin: pct(fin, "operatingMargins"),
          profitMargin: pct(fin, "profitMargins") ?? pct(summary, "profitMargins"),
          returnOnEquity: pct(fin, "returnOnEquity"),
          debtToEquity: raw(fin, "debtToEquity"),
          currentRatio: raw(fin, "currentRatio"),
          freeCashFlow: raw(fin, "freeCashflow"),
          revenueGrowth: pct(fin, "revenueGrowth"),
          earningsGrowth: pct(fin, "earningsGrowth"),
          targetPrice: n(trend?.targetPrice?.raw ?? null) ?? raw(fin, "targetMeanPrice"),
          recommendation: (fin?.recommendationKey as string) ?? null,
          week52High: raw(summary, "fiftyTwoWeekHigh"),
          week52Low: raw(summary, "fiftyTwoWeekLow"),
          avgVolume: raw(summary, "averageVolume") ?? raw(stats, "avgVolume"),
          sharesOutstanding: raw(stats, "sharesOutstanding"),
          bookValue: raw(fin, "bookValue") ?? raw(stats, "bookValue"),
        },
        provenance: { provider: PROVIDER, timestamp: fetchedAt, fetchedAt, status: "live" },
      };
    });
  }

  async getStatements(symbol: string): Promise<FinancialStatements> {
    return tracked(PROVIDER, async () => {
      const modules = ["incomeStatementHistory", "balanceSheetHistory", "cashflowStatementHistory", "earningsHistory", "price"].join(",");
      const { value } = await cachedFetch(
        `yh:statements:${symbol}`,
        async () => {
          const res = await yahooGet(
            `/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=${modules}`,
            true,
          );
          const json = (await res.json()) as { quoteSummary: { result: Array<Record<string, unknown>> } };
          const r = json.quoteSummary?.result?.[0];
          if (!r) throw new ProviderError(`yahoo: no statements for ${symbol}`, PROVIDER, undefined, false);
          return r;
        },
        { ttlMs: 3 * 60 * 60 * 1000, staleGraceMs: 24 * 60 * 60 * 1000 },
      );

      const fetchedAt = Date.now();
      const raw = (o: unknown): number | null => n((o as { raw?: number } | undefined)?.raw);

      type HistEntry = { endDate?: { fmt?: string }; [key: string]: unknown };
      const extract = (
        moduleKey: string,
        listKey: string,
        fields: string[],
      ): { columns: string[]; rows: Record<string, Array<number | null>> } => {
        const mod = value[moduleKey] as Record<string, HistEntry[]> | undefined;
        const entries = (mod?.[listKey] ?? []).slice(0, 4); // 4 annual periods
        const columns = entries.map((e) => e.endDate?.fmt ?? "—");
        const rows: Record<string, Array<number | null>> = {};
        for (const f of fields) {
          rows[f] = entries.map((e) => raw(e[f]));
        }
        return { columns, rows };
      };

      return {
        symbol,
        incomeStatement: extract("incomeStatementHistory", "incomeStatementHistory", [
          "totalRevenue", "costOfRevenue", "grossProfit", "researchDevelopment",
          "sellingGeneralAdministrative", "operatingIncome", "interestExpense",
          "totalOtherIncomeExpenseNet", "incomeBeforeTax", "incomeTaxExpense",
          "netIncome", "basicEPS", "dilutedEPS", "ebitda",
        ]),
        balanceSheet: extract("balanceSheetHistory", "balanceSheetStatements", [
          "cash", "shortTermInvestments", "netReceivables", "inventory",
          "totalCurrentAssets", "propertyPlantEquipment", "goodWill",
          "intangibleAssets", "totalAssets", "accountsPayable", "shortLongTermDebt",
          "longTermDebt", "totalCurrentLiabilities", "totalLiab", "commonStock",
          "retainedEarnings", "totalStockholderEquity", "treasuryStock",
        ]),
        cashFlow: extract("cashflowStatementHistory", "cashflowStatements", [
          "netIncome", "depreciation", "changeToNetincome", "changeToOperatingActivities",
          "totalCashFromOperatingActivities", "capitalExpenditures", "investments",
          "totalCashflowsFromInvestingActivities", "dividendsPaid", "netBorrowings",
          "totalCashFromFinancingActivities", "changeInCash", "repurchaseOfStock",
        ]),
        provenance: { provider: PROVIDER, timestamp: fetchedAt, fetchedAt, status: "live" },
      };
    });
  }

  async getEarningsHistory(symbol: string): Promise<Array<{ date: string; epsEstimate: number | null; epsActual: number | null; surprisePercent: number | null }>> {
    return tracked(PROVIDER, async () => {
      const { value } = await cachedFetch(
        `yh:earnings:${symbol}`,
        async () => {
          const res = await yahooGet(
            `/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=earningsHistory`,
            true,
          );
          const json = (await res.json()) as { quoteSummary: { result: Array<Record<string, unknown>> } };
          return json.quoteSummary?.result?.[0];
        },
        { ttlMs: 3 * 60 * 60 * 1000 },
      );
      const raw = (o: unknown): number | null => n((o as { raw?: number } | undefined)?.raw);
      const history = (value?.earningsHistory as { history?: Array<{ quarter?: { fmt?: string }; epsEstimate?: unknown; epsActual?: unknown; surprisePercentage?: unknown }> })?.history ?? [];
      return history.map((h) => ({
        date: h.quarter?.fmt ?? "—",
        epsEstimate: raw(h.epsEstimate),
        epsActual: raw(h.epsActual),
        surprisePercent: raw(h.surprisePercentage),
      }));
    });
  }
}

function pct(o: unknown, k: string): number | null {
  const v = n((o as Record<string, { raw?: number }> | undefined)?.[k]?.raw);
  return v != null ? v * 100 : null;
}

function mapMarketState(s: string | undefined): Quote["marketState"] {
  switch (s) {
    case "REGULAR": return "open";
    case "PRE": return "pre";
    case "POST": case "POSTPOST": return "post";
    case "SUSPENDED": case "HILTED": return "halted";
    default: return "closed";
  }
}

export const yahooProvider = new YahooProvider();
