import { XMLParser } from "fast-xml-parser";
import { fetchWithRetry, mapLimit } from "../fetch";
import { cachedFetch } from "../cache";
import { tracked, type NewsProvider } from "./base-provider";
import type { NewsArticle, NewsCategory } from "../types";

/**
 * News is aggregated from public RSS feeds of established financial
 * publishers. Articles always keep their original source, timestamp and
 * link — nothing is generated or paraphrased.
 */

interface FeedDef {
  id: string;
  name: string;
  url: string;
  category: NewsCategory;
}

const FEEDS: FeedDef[] = [
  {
    id: "cnbc-top",
    name: "CNBC",
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114",
    category: "markets",
  },
  {
    id: "cnbc-economy",
    name: "CNBC Economy",
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
    category: "economy",
  },
  {
    id: "marketwatch",
    name: "MarketWatch",
    url: "https://feeds.content.dowjones.io/public/rss/mw_topstories",
    category: "markets",
  },
  {
    id: "marketwatch-fx",
    name: "MarketWatch FX",
    url: "https://feeds.content.dowjones.io/public/rss/mw_currencies",
    category: "forex",
  },
  {
    id: "coindesk",
    name: "CoinDesk",
    url: "https://www.coindesk.com/arc/outboundfeeds/rss/",
    category: "crypto",
  },
  {
    id: "cointelegraph",
    name: "Cointelegraph",
    url: "https://cointelegraph.com/rss",
    category: "crypto",
  },
  {
    id: "investing-commodities",
    name: "Investing.com Commodities",
    url: "https://www.investing.com/rss/commodities.rss",
    category: "commodities",
  },
  {
    id: "investing-stock",
    name: "Investing.com Stock Market",
    url: "https://www.investing.com/rss/stock.rss",
    category: "markets",
  },
];

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  // feeds are messy HTML-laden XML; be permissive
  parseTagValue: false,
  cdataPropName: "__cdata",
});

const text = (v: unknown): string => {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "object" && "__cdata" in (v as Record<string, unknown>)) {
    return String((v as Record<string, unknown>).__cdata);
  }
  if (typeof v === "object" && "#text" in (v as Record<string, unknown>)) {
    return String((v as Record<string, unknown>)["#text"]);
  }
  return "";
};

const stripHtml = (s: string): string =>
  s
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

/** Ticker extraction for "watchlist-related news" filtering. */
function extractSymbols(title: string, description: string): string[] {
  const out = new Set<string>();
  const both = `${title} ${description}`;
  for (const m of both.matchAll(/\$([A-Z]{1,5})\b/g)) out.add(m[1]);
  for (const m of both.matchAll(/\(([A-Z]{1,5})\)/g)) {
    // "(NASDAQ:TSLA)" or "(TSLA)"
    const t = m[1];
    if (!["NASDAQ", "NYSE", "NYSEAMERICAN"].includes(t)) out.add(t);
  }
  return Array.from(out).slice(0, 5);
}

async function parseFeed(feed: FeedDef): Promise<NewsArticle[]> {
  const res = await fetchWithRetry(
    feed.url,
    `rss:${feed.id}`,
    { headers: { Accept: "application/rss+xml, application/xml, text/xml, */*", "User-Agent": "Mozilla/5.0 terminal-trading/1.0" } },
    { retries: 1, timeoutMs: 10000 },
  );
  const xml = await res.text();
  const parsed = parser.parse(xml) as Record<string, unknown>;
  const channel = ((parsed.rss as Record<string, unknown>)?.channel ?? (parsed as Record<string, unknown>)) as Record<
    string,
    unknown
  >;
  const itemsRaw = channel.item;
  const items: unknown[] = Array.isArray(itemsRaw) ? itemsRaw : itemsRaw ? [itemsRaw] : [];
  const fetchedAt = Date.now();

  return items.slice(0, 25).flatMap((itemRaw) => {
    const item = itemRaw as Record<string, unknown>;
    const title = stripHtml(text(item.title));
    const link = text(item.link).trim();
    if (!title || !link) return [];
    const pubDate = Date.parse(text(item.pubDate) || text(item["dc:date"]) || "");
    const description = stripHtml(text(item.description)).slice(0, 400);
    const enclosure = item.enclosure as Record<string, unknown> | undefined;
    const mediaContent = (item["media:content"] ?? item["media:thumbnail"]) as Record<string, unknown> | undefined;
    const imageUrl =
      (enclosure?.["@_url"] as string) || (mediaContent?.["@_url"] as string) || null;
    return [
      {
        id: `${feed.id}:${link}`,
        title,
        summary: description,
        source: feed.name,
        url: link,
        publishedAt: Number.isFinite(pubDate) ? pubDate : fetchedAt,
        category: feed.category,
        symbols: extractSymbols(title, description),
        imageUrl: imageUrl && /^https?:/.test(imageUrl) ? imageUrl : null,
        provenance: {
          provider: `rss:${feed.id}`,
          timestamp: Number.isFinite(pubDate) ? pubDate : fetchedAt,
          fetchedAt,
          status: "live" as const,
        },
      } satisfies NewsArticle,
    ];
  });
}

export class RssNewsProvider implements NewsProvider {
  readonly id = "rss-news";

  /** Fetch all feeds in parallel; tolerate individual feed failures. */
  async getNews(): Promise<NewsArticle[]> {
    return tracked("rss-news", async () => {
      const { value } = await cachedFetch(
        "rss:all-feeds",
        async () => {
          const results = await mapLimit(FEEDS, 4, (feed) => parseFeed(feed).catch(() => [] as NewsArticle[]));
          const merged = results.flat();
          if (merged.length === 0) throw new Error("all RSS feeds failed");
          // dedupe by title similarity (exact title match)
          const seen = new Set<string>();
          return merged
            .filter((a) => {
              const key = a.title.toLowerCase().slice(0, 80);
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            })
            .sort((a, b) => b.publishedAt - a.publishedAt);
        },
        { ttlMs: 3 * 60 * 1000, staleGraceMs: 30 * 60 * 1000 },
      );
      return value;
    });
  }

  static get feeds() {
    return FEEDS;
  }
}

export const rssNewsProvider = new RssNewsProvider();
