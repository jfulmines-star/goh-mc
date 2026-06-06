/**
 * api/mc/photos/feature.ts — Feature/unfeature a photo.
 * POST only. Service role only. Rate-limited 10/min. Audit log write.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from '../lib/auth.js';
import { createClient } from '@supabase/supabase-js';
import { redisDel, cacheKey } from '../../_lib/redis-cache.js';

if (!process.env.SUPABASE_SERVICE_KEY) throw new Error('MISSING SERVICE KEY');

// Simple rate limiter: 10 mutations per minute via Redis
const RATE_KEY = cacheKey('photos-feature-rate', 'window');
const RATE_LIMIT = 10;

async function checkMutationRateLimit(): Promise<boolean> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return true; // fail-open if no Redis

  try {
    const incrRes = await fetch(`${url}/incr/${encodeURIComponent(RATE_KEY)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await incrRes.json() as { result: number };
    const count = data.result ?? 0;

    if (count === 1) {
      // Set TTL of 60s on first hit
      void fetch(`${url}/expire/${encodeURIComponent(RATE_KEY)}/60`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    }

    return count <= RATE_LIMIT;
  } catch {
    return true; // fail-open
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const allowed = await checkMutationRateLimit();
  if (!allowed) {
    return res.status(429).json({ error: 'Rate limit exceeded. Max 10 photo mutations per minute.' });
  }

  const { bookingId, featured } = req.body as { bookingId?: string; featured?: boolean };

  if (!bookingId || typeof featured !== 'boolean') {
    return res.status(400).json({ error: 'bookingId and featured (boolean) required' });
  }

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  try {
    // Update photo_featured flag
    const { error: updateError } = await supabase
      .from('bookings')
      .update({ photo_featured: featured })
      .eq('id', bookingId);

    if (updateError) throw updateError;

    // Write audit log
    const action = featured ? 'feature' : 'unfeature';
    const { error: auditError } = await supabase
      .from('mc_photo_audit')
      .insert({ booking_id: bookingId, action });

    if (auditError) {
      console.error('[photos/feature] Audit log write failed:', auditError);
      // Don't fail the request — log and continue
    }

    // Bust photo cache
    void redisDel(cacheKey('photos', 'p1-sallffalse'));
    void redisDel(cacheKey('photos', 'p1-salltrue'));

    return res.status(200).json({
      ok: true,
      bookingId,
      featured,
      action,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
