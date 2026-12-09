import { fetchWithRetry } from "../fetch";
import { cachedFetch } from "../cache";
import { tracked } from "./base-provider";
import { safeJson } from "@/lib/utils";
import type { CryptoGlobalData, CryptoMarket, SearchHit } from "../types";

const BASE = "https://api.coingecko.com/api/v3";
const PROVIDER = "coingecko";

interface CGMarket {
  id: string;
  symbol: string;
  name: string;
  current_price: number | null;
  market_cap: number | null;
  market_cap_rank: number | null;
  total_volume: number | null;
  circulating_supply: number | null;
  total_supply: number | null;
  fully_diluted_valuation: number | null;
  high_24h: number | null;
  low_24h: number | null;
  price_change_percentage_24h: number | null;
  price_change_percentage_7d_in_currency?: number | null;
  price_change_percentage_30d_in_currency?: number | null;
  last_updated: string;
}

/** CoinGecko free tier: keep every call behind a TTL cache. */
const TTL = { markets: 60_000, global: 120_000, fng: 300_000, search: 600_000 };

export class CoinGeckoProvider {
  readonly id = PROVIDER;
  readonly label = "CoinGecko";

  async getMarkets(page = 1, perPage = 100): Promise<CryptoMarket[]> {
    return tracked(PROVIDER, async () => {
      const url =
        `${BASE}/coins/markets?vs_currency=usd&order=market_cap_desc` +
        `&per_page=${perPage}&page=${page}&sparkline=false` +
        `&price_change_percentage=24h%2C7d%2C30d`;
      const { value } = await cachedFetch(
        `cg:markets:${page}:${perPage}`,
        async () => {
          const res = await fetchWithRetry(url, PROVIDER, {}, { timeoutMs: 15000 });
          return safeJson<CGMarket[]>(res);
        },
        { ttlMs: TTL.markets, staleGraceMs: 10 * 60_000 },
      );
      const fetchedAt = Date.now();
      return value.map((m) => ({
        id: m.id,
        symbol: m.symbol.toLowerCase(),
        name: m.name,
        price: m.current_price,
        changePercent24h: m.price_change_percentage_24h,
        changePercent7d: m.price_change_percentage_7d_in_currency ?? null,
        changePercent30d: m.price_change_percentage_30d_in_currency ?? null,
        marketCap: m.market_cap,
        marketCapRank: m.market_cap_rank,
        volume24h: m.total_volume,
        circulatingSupply: m.circulating_supply,
        totalSupply: m.total_supply,
        fdv: m.fully_diluted_valuation,
        high24h: m.high_24h,
        low24h: m.low_24h,
        provenance: {
          provider: PROVIDER,
          timestamp: m.last_updated ? new Date(m.last_updated).getTime() : fetchedAt,
          fetchedAt,
          status: "live",
        },
      }));
    });
  }

  async getGlobal(): Promise<CryptoGlobalData> {
    return tracked(PROVIDER, async () => {
      const { value } = await cachedFetch(
        "cg:global",
        async () => {
          const [globalRes, fngRes] = await Promise.all([
            fetchWithRetry(`${BASE}/global`, PROVIDER, {}, { timeoutMs: 15000 }),
            fetchWithRetry("https://api.alternative.me/fng/?limit=1", PROVIDER, {}, { retries: 1, timeoutMs: 8000 }).catch(
              () => null,
            ),
          ]);
          const global = await safeJson<{
            data: {
              total_market_cap: Record<string, number>;
              total_volume: Record<string, number>;
              market_cap_percentage: Record<string, number>;
              market_cap_change_percentage_24h_usd: number;
              active_cryptocurrencies: number;
            };
          }>(globalRes);
          let fng: { value: number; label: string } | null = null;
          if (fngRes?.ok) {
            try {
              const fngJson = await safeJson<{ data: Array<{ value: string; value_classification: string }> }>(fngRes);
              const first = fngJson.data?.[0];
              if (first) fng = { value: Number(first.value), label: first.value_classification };
            } catch {
              /* fear&greed optional */
            }
          }
          return { global: global.data, fng };
        },
        { ttlMs: TTL.global, staleGraceMs: 15 * 60_000 },
      );

      const g = value.global;
      const fetchedAt = Date.now();
      return {
        totalMarketCap: g.total_market_cap?.usd ?? 0,
        totalVolume24h: g.total_volume?.usd ?? 0,
        btcDominance: g.market_cap_percentage?.btc ?? 0,
        ethDominance: g.market_cap_percentage?.eth ?? 0,
        marketCapChange24h: g.market_cap_change_percentage_24h_usd ?? 0,
        activeCryptocurrencies: g.active_cryptocurrencies ?? 0,
        fearGreedValue: value.fng?.value ?? null,
        fearGreedLabel: value.fng?.label ?? null,
        provenance: { provider: PROVIDER, timestamp: fetchedAt, fetchedAt, status: "live" },
      };
    });
  }

  async search(query: string): Promise<SearchHit[]> {
    const q = query.trim();
    if (!q) return [];
    return tracked(PROVIDER, async () => {
      const { value } = await cachedFetch(
        `cg:search:${q.toLowerCase()}`,
        async () => {
          const res = await fetchWithRetry(`${BASE}/search?query=${encodeURIComponent(q)}`, PROVIDER, {}, { timeoutMs: 10000 });
          return safeJson<{ coins: Array<{ id: string; symbol: string; name: string; market_cap_rank: number | null }> }>(res);
        },
        { ttlMs: TTL.search },
      );
      return (value.coins ?? []).slice(0, 10).map((c) => ({
        symbol: c.symbol.toUpperCase(),
        name: `${c.name}${c.market_cap_rank ? ` · #${c.market_cap_rank}` : ""}`,
        assetClass: "crypto" as const,
        exchange: "CoinGecko",
        provider: PROVIDER,
      }));
    });
  }
}

export const coingeckoProvider = new CoinGeckoProvider();
