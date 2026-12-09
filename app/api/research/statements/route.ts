import { markDynamic, jsonOk, jsonErr, requiredParam } from "@/lib/api-helpers";
import { yahooProvider } from "@/lib/market-data/providers/yahoo-provider";

/** Annual income statement / balance sheet / cash flow + earnings history. */
export async function GET(req: Request) {
  try {
    await markDynamic();
    const url = new URL(req.url);
    const symbol = requiredParam(url, "symbol").toUpperCase();
    const [statements, earnings] = await Promise.all([
      yahooProvider.getStatements(symbol),
      yahooProvider.getEarningsHistory(symbol).catch(() => []),
    ]);
    return jsonOk({ statements, earnings });
  } catch (err) {
    return jsonErr(err);
  }
}
