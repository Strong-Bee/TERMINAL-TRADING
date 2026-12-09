import { connection } from "next/server";
import { ProviderError, type ApiResult } from "@/lib/market-data/types";

/**
 * Helpers for market-data route handlers.
 * Under Cache Components every GET handler must explicitly opt into
 * dynamic rendering (these proxy live upstream data), so each handler
 * starts with `await connection()`.
 */

export async function markDynamic(): Promise<void> {
  await connection();
}

export function jsonOk<T>(data: T, init?: ResponseInit): Response {
  const body: ApiResult<T> = { ok: true, data };
  return Response.json(body, {
    ...init,
    headers: {
      // Live market data must never be cached by the browser/CDN.
      "Cache-Control": "no-store, max-age=0",
      ...(init?.headers as Record<string, string> | undefined),
    },
  });
}

export function jsonErr(error: unknown, fallbackStatus = 502): Response {
  const err = error as Error;
  const isProviderErr = err instanceof ProviderError;
  const status = isProviderErr ? (err.retryable ? 502 : (err as ProviderError).status ?? 502) : fallbackStatus;
  const body: ApiResult<never> = {
    ok: false,
    error: safeMessage(err),
    code: isProviderErr ? (err as ProviderError).provider : "internal",
    status,
  };
  return Response.json(body, { status: Math.min(Math.max(status, 400), 599), headers: { "Cache-Control": "no-store" } });
}

/** Never leak internals (URLs with keys, stack traces) to clients. */
function safeMessage(err: Error): string {
  const msg = err?.message ?? "Unknown error";
  return msg.replace(/apikey=[^&\s]+/gi, "apikey=***").replace(/key=[^&\s]+/gi, "key=***").slice(0, 300);
}

export function requiredParam(url: URL, name: string): string {
  const v = url.searchParams.get(name);
  if (!v) throw new ProviderError(`Missing required parameter: ${name}`, "api", 400, false);
  return v;
}

export function optionalParam(url: URL, name: string, fallback: string): string {
  return url.searchParams.get(name) ?? fallback;
}

export function symbolList(url: URL, name = "symbols", max = 120): string[] {
  const raw = url.searchParams.get(name);
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter((s) => s.length > 0 && s.length <= 24 && /^[\w.\-=^]+$/.test(s)),
    ),
  ).slice(0, max);
}
