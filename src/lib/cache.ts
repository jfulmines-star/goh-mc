/**
 * src/lib/cache.ts — Client-side in-memory cache module.
 * Keys: goh_mc:{endpoint}:{params_hash}
 * On unavailable (network error): log warning, return null (fail-open).
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const store = new Map<string, CacheEntry<unknown>>();

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const entry = store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      store.delete(key);
      return null;
    }
    return entry.value as T;
  } catch (err) {
    console.warn('[cache] cacheGet error:', err instanceof Error ? err.message : err);
    return null;
  }
}

export async function cacheSet<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
  try {
    store.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  } catch (err) {
    console.warn('[cache] cacheSet error:', err instanceof Error ? err.message : err);
  }
}

export function cacheClear(keyPrefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(keyPrefix)) {
      store.delete(key);
    }
  }
}

/** Generate a cache key for an endpoint + params */
export function makeCacheKey(endpoint: string, params?: Record<string, string | number | boolean | undefined>): string {
  const hash = params
    ? Object.entries(params)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}=${v}`)
        .join('&')
    : '';
  return `goh_mc:${endpoint}:${hash}`;
}
