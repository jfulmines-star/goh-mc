/**
 * api/mc/map-pins.ts — Resident + provider map pins.
 * Auth: X-MC-Token (V2). Cache TTL: 15s.
 * LIMIT 500 per role, ORDER BY created_at DESC (SQL enforced).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';
import { withCache, cacheKey, TTL, redisGet, redisSet } from '../_lib/redis-cache.js';
import { createHash } from 'crypto';

// Geocode an address string via Google Maps Geocoding API (server-only key, Redis cached 30d)
async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  const key = process.env.GOOGLE_GEOCODING_API_KEY;
  if (!key) return null;
  const geocacheKey = 'mc:geocode:' + createHash('sha256').update(address.trim().toLowerCase()).digest('hex').slice(0, 32);
  // Redis cache hit
  try {
    const cached = await redisGet<{ lat: number; lng: number }>(geocacheKey);
    if (cached) return cached.data;
  } catch {}
  // Call Google Geocoding API
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${key}`;
    const resp = await fetch(url);
    const data = await resp.json() as { status: string; results: Array<{ geometry: { location: { lat: number; lng: number } } }> };
    if (data.status === 'OK' && data.results[0]) {
      const coords = data.results[0].geometry.location;
      await redisSet(geocacheKey, coords, 60 * 60 * 24 * 30); // 30 days
      return coords;
    }
  } catch {}
  return null;
}

const LIMIT_PER_ROLE = 500;
const MAP_CACHE_KEY = cacheKey('map-pins', 'v1');

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  const bustCache = req.headers['x-mc-bust'] === '1';

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  try {
    const envelope = await withCache(
      MAP_CACHE_KEY,
      TTL.LIVE,
      async () => {
        const [residentsRes, providersRes, activeJobsRes] = await Promise.all([
          // Fetch ALL residents (lat/lng nullable — we geocode missing ones below)
          // address is a single full-address string (e.g. "49 Honeysuckle Way, East Amherst, NY 14051, USA")
          supabase
            .from('resident_profiles')
            .select('id, name, lat, lng, address, created_at')
            .not('email', 'ilike', '%gameofhomes.app')
            .not('email', 'ilike', '%test%')
            .not('email', 'ilike', '%uat%')
            .not('email', 'ilike', '%reviewer%')
            .not('address', 'is', null)
            .order('created_at', { ascending: false })
            .limit(LIMIT_PER_ROLE),
          supabase
            .from('provider_profiles')
            .select('id, name, lat, lng, address, created_at, status')
            .not('address', 'is', null)
            .order('created_at', { ascending: false })
            .limit(LIMIT_PER_ROLE),
          // Active jobs — geocode from address
          supabase
            .from('bookings')
            .select('id, provider_id, address, service_type:service, status')
            .in('status', ['in_progress', 'accepted', 'requested'])
            .limit(50),
        ]);

        // Geocode residents/providers/jobs that are missing lat/lng
        const rawResidents = residentsRes.data ?? [];
        const rawProviders = providersRes.data ?? [];
        const rawJobs = activeJobsRes.data ?? [];

        const geocodeIfNeeded = async (item: { lat?: number|null; lng?: number|null; address?: string|null }) => {
          if (item.lat && item.lng) return { lat: item.lat, lng: item.lng };
          const addr = item.address?.trim();
          if (!addr) return null;
          return geocodeAddress(addr);
        };

        // Format name as "First L." for display
        function formatDisplayName(fullName: string | null): string {
          if (!fullName) return 'Resident';
          const parts = fullName.trim().split(/\s+/);
          const first = parts[0] ?? '';
          const lastInitial = parts.length > 1 ? ` ${parts[parts.length - 1][0].toUpperCase()}.` : '';
          return `${first}${lastInitial}`;
        }

        const [residents, providers, activeJobs] = await Promise.all([
          Promise.all(rawResidents.map(async r => {
            const coords = await geocodeIfNeeded(r);
            if (!coords) return null;
            return {
              ...r,
              lat: coords.lat,
              lng: coords.lng,
              displayName: formatDisplayName(r.name as string | null),
              // address already on r — passed through as-is
            };
          })).then(r => r.filter(Boolean)),
          Promise.all(rawProviders.map(async p => {
            const coords = await geocodeIfNeeded(p);
            if (!coords) return null;
            return {
              ...p,
              lat: coords.lat,
              lng: coords.lng,
              displayName: formatDisplayName(p.name as string | null),
            };
          })).then(p => p.filter(Boolean)),
          Promise.all(rawJobs.map(async j => {
            const coords = await geocodeIfNeeded(j);
            return coords ? { ...j, lat: coords.lat, lng: coords.lng } : null;
          })).then(j => j.filter(Boolean)),
        ]);

        return {
          residents,
          providers,
          activeJobs,
          capped: {
            residents: (residentsRes.data?.length ?? 0) >= LIMIT_PER_ROLE,
            providers: (providersRes.data?.length ?? 0) >= LIMIT_PER_ROLE,
          },
          cached_at: new Date().toISOString(),
        };
      },
      { bustCache }
    );

    return res.status(200).json(envelope);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg, data: null, cached: false, cacheAgeSeconds: null });
  }
}
