import { markDynamic, jsonOk, jsonErr } from "@/lib/api-helpers";
import { searchInstruments } from "@/lib/market-data/registry";

export async function GET(req: Request) {
  try {
    await markDynamic();
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    if (q.length === 0) return jsonOk([]);
    if (q.length > 64) return Response.json({ ok: false, error: "Query too long" }, { status: 400 });
    const hits = await searchInstruments(q);
    return jsonOk(hits);
  } catch (err) {
    return jsonErr(err);
  }
}
