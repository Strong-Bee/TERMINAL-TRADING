import { markDynamic, jsonOk, jsonErr, requiredParam, optionalParam } from "@/lib/api-helpers";
import { getProviderFor } from "@/lib/market-data/registry";

/**
 * Market depth — only served for symbols whose provider actually supports
 * order books (Binance). Everything else returns an explicit
 * "capability not supported" payload so the UI can say so honestly.
 */
export async function GET(req: Request) {
  try {
    await markDynamic();
    const url = new URL(req.url);
    const symbol = requiredParam(url, "symbol").toUpperCase();
    const limit = Math.min(Math.max(parseInt(optionalParam(url, "limit", "50"), 10) || 50, 5), 100);
    const provider = getProviderFor(symbol);
    if (!provider.getOrderBook) {
      return jsonOk({
        supported: false,
        reason: `Provider "${provider.id}" does not offer market depth for ${symbol}. Depth is shown only where the connected venue publishes it.`,
      });
    }
    const book = await provider.getOrderBook(symbol, limit);
    return jsonOk({ supported: true, book });
  } catch (err) {
    return jsonErr(err);
  }
}
