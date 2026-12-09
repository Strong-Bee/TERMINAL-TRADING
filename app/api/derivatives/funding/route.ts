import { markDynamic, jsonOk, jsonErr, symbolList } from "@/lib/api-helpers";
import { binanceProvider } from "@/lib/market-data/providers/binance-provider";
import { MAJOR_CRYPTOS } from "@/lib/market-data/universe";
import { mapLimit } from "@/lib/market-data/fetch";

/** Perpetual futures funding / open interest / long-short ratio (Binance USDⓈ-M). */
export async function GET(req: Request) {
  try {
    await markDynamic();
    const url = new URL(req.url);
    let symbols = symbolList(url);
    if (symbols.length === 0) symbols = [...MAJOR_CRYPTOS];
    // Only Binance perp symbols are eligible.
    const eligible = symbols.filter((s) => /^[A-Z0-9]{2,20}USDT$/.test(s)).slice(0, 30);
    const funding = await binanceProvider.getFundingData(eligible);
    const withRatios = await mapLimit(funding, 4, async (f) => {
      const ratio = await binanceProvider.getLongShortRatio(f.symbol).catch(() => null);
      return { ...f, longShortRatio: ratio };
    });
    return jsonOk(withRatios);
  } catch (err) {
    return jsonErr(err);
  }
}
