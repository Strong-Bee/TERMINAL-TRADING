import { markDynamic, jsonOk, jsonErr, requiredParam } from "@/lib/api-helpers";
import { yahooProvider } from "@/lib/market-data/providers/yahoo-provider";

/** Company profile + key metrics + valuation (Yahoo quoteSummary). */
export async function GET(req: Request) {
  try {
    await markDynamic();
    const url = new URL(req.url);
    const symbol = requiredParam(url, "symbol").toUpperCase();
    const profile = await yahooProvider.getProfile(symbol);
    return jsonOk(profile);
  } catch (err) {
    return jsonErr(err);
  }
}
