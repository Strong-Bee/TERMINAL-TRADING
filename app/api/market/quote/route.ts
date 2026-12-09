import { markDynamic, jsonOk, jsonErr, symbolList } from "@/lib/api-helpers";
import { getQuotes } from "@/lib/market-data/registry";
import { demoEnabled, demoQuotes } from "@/lib/market-data/fixtures";

export async function GET(req: Request) {
  try {
    await markDynamic();
    const symbols = symbolList(new URL(req.url));
    if (symbols.length === 0) return jsonOk([]);
    try {
      const quotes = await getQuotes(symbols);
      return jsonOk(quotes);
    } catch (err) {
      if (demoEnabled()) {
        // Offline development mode — payloads are stamped status:"demo".
        return jsonOk(demoQuotes(symbols));
      }
      throw err;
    }
  } catch (err) {
    return jsonErr(err);
  }
}
