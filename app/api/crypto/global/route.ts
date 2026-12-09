import { markDynamic, jsonOk, jsonErr } from "@/lib/api-helpers";
import { coingeckoProvider } from "@/lib/market-data/providers/coingecko-provider";

export async function GET() {
  try {
    await markDynamic();
    const global = await coingeckoProvider.getGlobal();
    return jsonOk(global);
  } catch (err) {
    return jsonErr(err);
  }
}
