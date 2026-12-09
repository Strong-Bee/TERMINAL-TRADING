import { binanceProvider } from "./providers/binance-provider";
import { yahooProvider } from "./providers/yahoo-provider";
import { coingeckoProvider } from "./providers/coingecko-provider";
import { rssNewsProvider } from "./providers/rss-news-provider";
import type { MarketDataProvider } from "./providers/base-provider";
import type { CandleInterval, Candle, NewsArticle, Quote, SearchHit } from "./types";
import { describeSymbol } from "./universe";

/**
 * Provider registry: routes canonical symbols to the best provider and
 * merges multi-provider results. Adding/removing providers happens here
 * only — no consumer code references concrete providers.
 */

const PROVIDERS: MarketDataProvider[] = [binanceProvider, yahooProvider];

export function getProviderFor(symbol: string): MarketDataProvider {
  for (const p of PROVIDERS) {
    if (p.canHandle(symbol)) return p;
  }
  return yahooProvider; // default fallback (broadest symbol coverage)
}

export function isCryptoSymbol(symbol: string): boolean {
  return getProviderFor(symbol).id === "binance";
}

/** Batch quotes: group symbols per provider, fetch in parallel, merge. */
export async function getQuotes(symbols: string[]): Promise<Quote[]> {
  const unique = Array.from(new Set(symbols.map((s) => s.toUpperCase())));
  const groups = new Map<MarketDataProvider, string[]>();
  for (const sym of unique) {
    const p = getProviderFor(sym);
    const list = groups.get(p) ?? [];
    list.push(sym);
    groups.set(p, list);
  }
  const results = await Promise.allSettled(
    Array.from(groups.entries()).map(([provider, syms]) => provider.getQuotes(syms)),
  );
  const quotes: Quote[] = [];
  const errors: string[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") quotes.push(...r.value);
    else errors.push((r.reason as Error)?.message ?? String(r.reason));
  }
  if (quotes.length === 0 && errors.length > 0) {
    throw new Error(`All quote providers failed: ${errors.join(" | ")}`);
  }
  return quotes;
}

export async function getHistorical(symbol: string, interval: CandleInterval, limit: number): Promise<Candle[]> {
  return getProviderFor(symbol).getHistorical(symbol.toUpperCase(), interval, limit);
}

export async function searchInstruments(query: string): Promise<SearchHit[]> {
  const [yahoo, binance, cg] = await Promise.allSettled([
    yahooProvider.search(query),
    binanceProvider.search(query),
    query.length >= 2 ? coingeckoProvider.search(query) : Promise.resolve([] as SearchHit[]),
  ]);
  const hits: SearchHit[] = [];
  const seen = new Set<string>();
  const push = (list: SearchHit[]) => {
    for (const h of list) {
      const key = `${h.provider}:${h.symbol}`;
      if (seen.has(key)) continue;
      seen.add(key);
      hits.push(h);
    }
  };
  if (yahoo.status === "fulfilled") push(yahoo.value);
  if (binance.status === "fulfilled") push(binance.value);
  if (cg.status === "fulfilled") push(cg.value);
  return hits.slice(0, 30);
}

export async function getNews(limit = 60): Promise<NewsArticle[]> {
  const all = await rssNewsProvider.getNews();
  return all.slice(0, limit);
}

/** Instrument metadata with provider routing info attached. */
export function instrumentFor(symbol: string) {
  const provider = getProviderFor(symbol);
  const desc = describeSymbol(symbol);
  return { symbol, ...desc, provider: provider.id };
}

export { binanceProvider, yahooProvider, coingeckoProvider, rssNewsProvider };
