import { fetchWithRetry } from "../fetch";
import { cachedFetch } from "../cache";
import { tracked } from "./base-provider";
import { safeJson } from "@/lib/utils";
import type { EconomicEvent, EventImportance, ScreenerRow } from "../types";

/**
 * Financial Modeling Prep — OPTIONAL premium provider.
 * Activates only when FMP_API_KEY is set in the server environment.
 * Supplies: economic calendar, stock screener, analyst estimates.
 * When unconfigured, dependent modules render an honest
 * "provider not configured" state (never fabricated data).
 */

const BASE = "https://financialmodelingprep.com/api/v3";
const PROVIDER = "fmp";

export function fmpConfigured(): boolean {
  return Boolean(process.env.FMP_API_KEY);
}

function key(): string {
  const k = process.env.FMP_API_KEY;
  if (!k) throw new Error("FMP_API_KEY not configured");
  return k;
}

interface FmpCalendarEvent {
  event: string;
  date: string;
  country: string;
  actual: number | null;
  estimate: number | null;
  previous: number | null;
  change: number | null;
  impact?: string;
}

export class FmpProvider {
  readonly id = PROVIDER;

  async getEconomicCalendar(fromISO: string, toISO: string): Promise<EconomicEvent[]> {
    return tracked(PROVIDER, async () => {
      const { value } = await cachedFetch(
        `fmp:calendar:${fromISO}:${toISO}`,
        async () => {
          const res = await fetchWithRetry(
            `${BASE}/economic_calendar?from=${fromISO}&to=${toISO}&apikey=${key()}`,
            PROVIDER,
            {},
            { timeoutMs: 15000 },
          );
          return safeJson<FmpCalendarEvent[]>(res);
        },
        { ttlMs: 10 * 60 * 1000, staleGraceMs: 60 * 60 * 1000 },
      );
      const fetchedAt = Date.now();
      return value
        .filter((e) => e.date && e.event)
        .map((e, i) => ({
          id: `fmp:${e.date}:${e.country}:${e.event}:${i}`,
          title: e.event,
          country: e.country ?? "",
          category: categorize(e.event),
          importance: impactToImportance(e.impact, e.event),
          time: new Date(e.date).getTime(),
          actual: e.actual ?? null,
          forecast: e.estimate ?? null,
          previous: e.previous ?? null,
          provenance: { provider: PROVIDER, timestamp: fetchedAt, fetchedAt, status: "live" as const },
        }))
        .sort((a, b) => a.time - b.time);
    });
  }

  async getScreener(params: {
    marketCapMoreThan?: number;
    marketCapLowerThan?: number;
    priceMoreThan?: number;
    priceLowerThan?: number;
    volumeMoreThan?: number;
    betaMoreThan?: number;
    sector?: string;
    exchange?: string;
    limit?: number;
  }): Promise<ScreenerRow[]> {
    return tracked(PROVIDER, async () => {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (v != null && v !== "") qs.set(k, String(v));
      }
      qs.set("apikey", key());
      qs.set("isFund", "false");
      qs.set("isEtf", "false");
      const url = `${BASE}/stock-screener?${qs.toString()}`;
      const { value } = await cachedFetch(
        `fmp:screener:${qs.toString().replace(/apikey=[^&]+/, "")}`,
        async () => {
          const res = await fetchWithRetry(url, PROVIDER, {}, { timeoutMs: 20000 });
          return safeJson<
            Array<{
              symbol: string;
              companyName: string;
              marketCap: number;
              sector: string;
              industry: string;
              exchange: string;
              price: number;
              volume: number;
              averageVolume: number;
              lastAnnualDividend: number;
              beta: number;
              isFund: boolean;
            }>
          >(res);
        },
        { ttlMs: 5 * 60 * 1000, staleGraceMs: 30 * 60 * 1000 },
      );
      const fetchedAt = Date.now();
      return value.map((r) => ({
        symbol: r.symbol,
        name: r.companyName,
        assetClass: "stock" as const,
        exchange: r.exchange,
        sector: r.sector,
        price: r.price ?? null,
        changePercent: null, // enrich via quotes when needed
        volume: r.volume ?? null,
        avgVolume: r.averageVolume ?? null,
        marketCap: r.marketCap ?? null,
        dividendYield: r.lastAnnualDividend && r.price ? (r.lastAnnualDividend / r.price) * 100 : null,
        provenance: { provider: PROVIDER, timestamp: fetchedAt, fetchedAt, status: "live" as const },
      }));
    });
  }
}

function impactToImportance(impact: string | undefined, event: string): EventImportance {
  const e = event.toLowerCase();
  const highKeywords = ["fomc", "interest rate", "cpi", "nonfarm", "non-farm", "unemployment rate", "gdp", "ppi"];
  if (impact === "High" || highKeywords.some((k) => e.includes(k))) return "high";
  if (impact === "Medium" || e.includes("pmi") || e.includes("retail") || e.includes("jobless")) return "medium";
  return "low";
}

function categorize(event: string): string {
  const e = event.toLowerCase();
  if (e.includes("cpi") || e.includes("ppi") || e.includes("inflation")) return "Inflation";
  if (e.includes("gdp")) return "Growth";
  if (e.includes("unemployment") || e.includes("nonfarm") || e.includes("jobless") || e.includes("payroll")) return "Employment";
  if (e.includes("fomc") || e.includes("interest rate") || e.includes("central bank")) return "Central Banks";
  if (e.includes("pmi")) return "Surveys";
  if (e.includes("retail") || e.includes("consumer")) return "Consumers";
  return "General";
}

export const fmpProvider = new FmpProvider();
