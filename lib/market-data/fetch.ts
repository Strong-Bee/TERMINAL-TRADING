import { ProviderError } from "./types";

export interface RetryOptions {
  retries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  /** Only retry these HTTP statuses (plus network errors). */
  retryOnStatus?: number[];
}

const DEFAULT_RETRY_STATUS = [408, 425, 429, 500, 502, 503, 504];

/**
 * fetch() with timeout, bounded exponential backoff + jitter, and
 * rate-limit awareness (429 → honor Retry-After when present).
 */
export async function fetchWithRetry(
  url: string,
  provider: string,
  init: RequestInit = {},
  opts: RetryOptions = {},
): Promise<Response> {
  const { retries = 2, baseDelayMs = 400, timeoutMs = 12_000, retryOnStatus = DEFAULT_RETRY_STATUS } = opts;
  let lastErr: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        ...init,
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) terminal-trading/1.0",
          Accept: "application/json, text/plain, */*",
          ...(init.headers as Record<string, string> | undefined),
        },
      });
      if (res.ok) return res;

      const retryable = retryOnStatus.includes(res.status);
      if (!retryable) {
        throw new ProviderError(
          `${provider}: HTTP ${res.status} for ${url.replace(/key=[^&]+/i, "key=***")}`,
          provider,
          res.status,
          false,
        );
      }
      // rate limit: honor Retry-After when provided
      let delay = baseDelayMs * 2 ** attempt + Math.random() * 200;
      const retryAfter = res.headers.get("retry-after");
      if (retryAfter) {
        const secs = Number(retryAfter);
        if (Number.isFinite(secs)) delay = Math.max(delay, secs * 1000);
      }
      lastErr = new ProviderError(`${provider}: HTTP ${res.status} (retryable)`, provider, res.status, true);
      if (attempt < retries) await sleep(delay);
    } catch (err) {
      const isAbort = err instanceof Error && err.name === "AbortError";
      lastErr =
        err instanceof ProviderError
          ? err
          : new ProviderError(
              `${provider}: ${isAbort ? "timeout" : "network error"} — ${(err as Error)?.message ?? err}`,
              provider,
              undefined,
              true,
            );
      if (attempt < retries) await sleep(baseDelayMs * 2 ** attempt + Math.random() * 200);
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr instanceof ProviderError
    ? lastErr
    : new ProviderError(`${provider}: request failed`, provider, undefined, true);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Run promises with a concurrency cap (batch quote fetches, etc). */
export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const i = cursor++;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}
