/**
 * api/_lib/redis-cache.ts — Shared server-side Redis cache utility for GoH MC.
 * Key format: mc:v1:{metric}:{period}
 * Response envelope: { data: any, cached: boolean, cacheAgeSeconds: number|null, error?: boolean }
 *
 * IMPORTANT: Uses UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN env vars.
 * Namespace: mc:v1: (safe — ASG portals use usage: prefix, no collision)
 * Never import this in src/ (browser). Server-side only.
 */

export interface CacheEnvelope<T = unknown> {
  data: T;
  cached: boolean;
  cacheAgeSeconds: number | null;
  error?: boolean;
  stale?: boolean;
}

interface StoredEntry<T = unknown> {
  data: T;
  storedAt: number; // unix ms
}

/** TTLs in seconds — matches build brief */
export const TTL = {
  LIVE: 60,           // GMV today, bookings today, active jobs
  AGGREGATE: 5 * 60,  // Weekly/monthly aggregates
  GROWTH: 60 * 60,    // Growth curves (90d)
  POSTHOG: 15 * 60,   // PostHog
  APP_STORE: 24 * 60 * 60, // App Store / Play Console
  GEOCODE: 30 * 24 * 60 * 60, // Geocode results
  KIT_NOTICE: 10 * 60, // Kit notice minimum regen interval
} as const;

function getRedisCredentials(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url, token };
}

/** Get a cached value. Returns null if not found or expired. */
export async function redisGet<T>(key: string): Promise<{ data: T; ageSeconds: number } | null> {
  const creds = getRedisCredentials();
  if (!creds) return null;

  try {
    const res = await fetch(`${creds.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${creds.token}` },
    });
    if (!res.ok) return null;
    const body = await res.json() as { result: string | null };
    if (!body.result) return null;

    const entry = JSON.parse(body.result) as StoredEntry<T>;
    const ageSeconds = Math.floor((Date.now() - entry.storedAt) / 1000);
    return { data: entry.data, ageSeconds };
  } catch {
    return null;
  }
}

/** Set a cached value with TTL in seconds. Fail-open on error. */
export async function redisSet<T>(key: string, data: T, ttlSeconds: number): Promise<void> {
  const creds = getRedisCredentials();
  if (!creds) return;

  const entry: StoredEntry<T> = { data, storedAt: Date.now() };
  const serialized = JSON.stringify(entry);

  try {
    // Use pipeline SET with EX — the only reliable way to set value+TTL via Upstash REST.
    // Direct POST /set/{key} with JSON body stores the body object as the value (wrong).
    await fetch(`${creds.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${creds.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['SET', key, serialized, 'EX', String(ttlSeconds)],
      ]),
    });
  } catch {
    // fail-open: never crash on cache write
  }
}

/** Delete a key. Used for cache busting. */
export async function redisDel(key: string): Promise<void> {
  const creds = getRedisCredentials();
  if (!creds) return;
  try {
    await fetch(`${creds.url}/del/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creds.token}` },
    });
  } catch {
    // fail-open
  }
}

/**
 * Wraps a data-fetch function with Redis caching + envelope.
 * On fetch failure: returns stale Redis data if available, or error envelope.
 * Never throws.
 */
export async function withCache<T>(
  key: string,
  ttlSeconds: number,
  fetchFn: () => Promise<T>,
  options: { bustCache?: boolean; lastKnown?: T } = {}
): Promise<CacheEnvelope<T>> {
  const { bustCache = false, lastKnown } = options;

  // Check Redis cache first
  if (!bustCache) {
    const cached = await redisGet<T>(key);
    if (cached) {
      return {
        data: cached.data,
        cached: true,
        cacheAgeSeconds: cached.ageSeconds,
      };
    }
  }

  // Fetch fresh data
  try {
    const data = await fetchFn();
    // Cache async (fire-and-forget)
    void redisSet(key, data, ttlSeconds);
    return { data, cached: false, cacheAgeSeconds: null };
  } catch (err) {
    // Fetch failed — try stale cache
    const stale = await redisGet<T>(key);
    if (stale) {
      return {
        data: stale.data,
        cached: true,
        cacheAgeSeconds: stale.ageSeconds,
        error: true,
        stale: true,
      };
    }
    // No stale data — return lastKnown or error envelope
    if (lastKnown !== undefined) {
      return { data: lastKnown, cached: false, cacheAgeSeconds: null, error: true };
    }
    throw err; // Let caller handle if no fallback
  }
}

/** Build a cache key with mc:v1: prefix */
export function cacheKey(metric: string, period?: string): string {
  return period ? `mc:v1:${metric}:${period}` : `mc:v1:${metric}`;
}
