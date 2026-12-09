import { markDynamic, jsonOk, jsonErr, requiredParam, optionalParam } from "@/lib/api-helpers";
import { getProviderFor } from "@/lib/market-data/registry";

export async function GET(req: Request) {
  try {
    await markDynamic();
    const url = new URL(req.url);
    const symbol = requiredParam(url, "symbol").toUpperCase();
    const limit = Math.min(Math.max(parseInt(optionalParam(url, "limit", "40"), 10) || 40, 5), 200);
    const provider = getProviderFor(symbol);
    if (!provider.getTrades) {
      return jsonOk({ supported: false, reason: `Tape not available from provider "${provider.id}" for ${symbol}.`, trades: [] });
    }
    const trades = await provider.getTrades(symbol, limit);
    return jsonOk({ supported: true, trades });
  } catch (err) {
    return jsonErr(err);
  }
}
