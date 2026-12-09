import { markDynamic, jsonOk, jsonErr } from "@/lib/api-helpers";
import { getNews } from "@/lib/market-data/registry";
import type { NewsCategory } from "@/lib/market-data/types";

const CATEGORIES = new Set(["markets", "crypto", "economy", "company", "commodities", "forex"]);

export async function GET(req: Request) {
  try {
    await markDynamic();
    const url = new URL(req.url);
    const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") ?? "80", 10) || 80, 1), 200);
    const category = url.searchParams.get("category");
    const q = url.searchParams.get("q")?.toLowerCase().trim();
    const symbol = url.searchParams.get("symbol")?.toUpperCase().trim();

    let articles = await getNews(200);
    if (category && CATEGORIES.has(category)) {
      articles = articles.filter((a) => a.category === (category as NewsCategory));
    }
    if (q) {
      articles = articles.filter(
        (a) => a.title.toLowerCase().includes(q) || a.summary.toLowerCase().includes(q) || a.source.toLowerCase().includes(q),
      );
    }
    if (symbol) {
      const bare = symbol.replace(".JK", "");
      articles = articles.filter((a) => a.symbols.some((s) => s === symbol || s === bare));
    }
    return jsonOk(articles.slice(0, limit));
  } catch (err) {
    return jsonErr(err);
  }
}
