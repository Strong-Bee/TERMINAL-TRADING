import { markDynamic, jsonOk, jsonErr } from "@/lib/api-helpers";
import { coingeckoProvider } from "@/lib/market-data/providers/coingecko-provider";

export async function GET(req: Request) {
  try {
    await markDynamic();
    const url = new URL(req.url);
    const page = Math.min(Math.max(parseInt(url.searchParams.get("page") ?? "1", 10) || 1, 1), 10);
    const perPage = Math.min(Math.max(parseInt(url.searchParams.get("perPage") ?? "100", 10) || 100, 10), 250);
    const markets = await coingeckoProvider.getMarkets(page, perPage);
    return jsonOk(markets);
  } catch (err) {
    return jsonErr(err);
  }
}
