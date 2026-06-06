/**
 * api/mc/map-pins.ts — Resident + provider map pins.
 * Auth: X-MC-Token (V2). Cache TTL: 15s.
 * LIMIT 500 per role, ORDER BY created_at DESC (SQL enforced).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';
import { withCache, cacheKey, TTL } from '../_lib/redis-cache.js';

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
          supabase
            .from('resident_profiles')
            .select('id, first_name, lat, lng, created_at')
            .not('lat', 'is', null)
            .not('lng', 'is', null)
            .order('created_at', { ascending: false })
            .limit(LIMIT_PER_ROLE),
          supabase
            .from('provider_profiles')
            .select('id, first_name, lat, lng, created_at, status')
            .not('lat', 'is', null)
            .not('lng', 'is', null)
            .order('created_at', { ascending: false })
            .limit(LIMIT_PER_ROLE),
          // Active jobs — geocoded pins (bookings have address but no lat/lng — geocoding done client-side fallback)
          supabase
            .from('bookings')
            .select('id, provider_id, address, city, state, zip, service_type:service, status, lat, lng')
            .in('status', ['in_progress', 'accepted', 'requested'])
            .not('provider_id', 'is', null)
            .limit(50),
        ]);

        const residents = residentsRes.data ?? [];
        const providers = providersRes.data ?? [];
        const activeJobs = activeJobsRes.data ?? [];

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
