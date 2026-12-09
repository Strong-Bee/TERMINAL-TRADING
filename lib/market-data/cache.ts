/**
 * Server-side in-memory TTL cache.
 * Single Next.js server instance assumed (adequate for a workstation app);
 * deduplicates upstream bursts (many clients polling the same symbol) and
 * keeps us inside free-tier rate limits of CoinGecko / Yahoo / Binance.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const store = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

export interface CacheOptions {
  /** TTL in milliseconds. */
  ttlMs: number;
  /** Serve stale value while refreshing on error (grace period). */
  staleGraceMs?: number;
}

export function cacheGet<T>(key: string): { value: T; stale: boolean; expiresAt: number } | null {
  const entry = store.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (Date.now() < entry.expiresAt) return { value: entry.value, stale: false, expiresAt: entry.expiresAt };
  return { value: entry.value, stale: true, expiresAt: entry.expiresAt };
}

export function cacheSet<T>(key: string, value: T, ttlMs: number): void {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function cacheDelete(key: string): void {
  store.delete(key);
}

/**
 * Get-or-fetch with TTL cache + in-flight request deduplication.
 * On upstream failure, a stale entry within its grace period is returned
 * so the terminal degrades gracefully instead of blanking out.
 */
export async function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  opts: CacheOptions,
): Promise<{ value: T; fromCache: boolean; stale: boolean }> {
  const hit = cacheGet<T>(key);
  if (hit && !hit.stale) return { value: hit.value, fromCache: true, stale: false };

  const pending = inflight.get(key) as Promise<T> | undefined;
  const promise = pending ?? (async () => {
    try {
      const value = await fetcher();
      cacheSet(key, value, opts.ttlMs);
      return value;
    } catch (err) {
      if (hit?.stale && opts.staleGraceMs && Date.now() - hit.expiresAt < opts.staleGraceMs) {
        return hit.value; // graceful degradation
      }
      throw err;
    } finally {
      inflight.delete(key);
    }
  })();

  if (!pending) inflight.set(key, promise);
  const value = await promise;
  return { value, fromCache: hit != null, stale: Boolean(hit?.stale) };
}

export function cacheSize(): number {
  return store.size;
}

export function cacheClear(): void {
  store.clear();
}
