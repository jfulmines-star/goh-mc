/**
 * api/mc/kit-notice.ts — Kit's morning operator briefing (GET).
 * 3-level fallback: Redis → mc_notices table → static string.
 * Never 500. Always returns something.
 * Cache TTL: 10 min minimum regen interval.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';
import { redisGet, redisSet, cacheKey, TTL } from '../_lib/redis-cache.js';

if (!process.env.SUPABASE_SERVICE_KEY) throw new Error('MISSING SERVICE KEY');

const NOTICE_CACHE_KEY = cacheKey('kit-notice', 'current');

const STATIC_FALLBACK = "GoH Mission Control is running. Check the Pulse tab for today's bookings and active jobs. Scout is live and ready to take calls.";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Level 1: Redis cache
    const cached = await redisGet<{ notice_text: string; generated_at: string; model: string }>(NOTICE_CACHE_KEY);
    if (cached) {
      return res.status(200).json({
        notice: cached.data.notice_text,
        generated_at: cached.data.generated_at,
        model: cached.data.model,
        source: 'redis',
        cached: true,
        cacheAgeSeconds: cached.ageSeconds,
      });
    }

    // Level 2: mc_notices table
    try {
      const supabase = createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_KEY!
      );

      const { data: notices } = await supabase
        .from('mc_notices')
        .select('notice_text, generated_at, model')
        .order('generated_at', { ascending: false })
        .limit(1);

      if (notices && notices.length > 0) {
        const notice = notices[0] as { notice_text: string; generated_at: string; model: string };

        // Re-cache in Redis
        void redisSet(NOTICE_CACHE_KEY, notice, TTL.KIT_NOTICE);

        return res.status(200).json({
          notice: notice.notice_text,
          generated_at: notice.generated_at,
          model: notice.model,
          source: 'db',
          cached: false,
          cacheAgeSeconds: null,
        });
      }
    } catch {
      // DB failed — fall through to static
    }

    // Level 3: Static fallback
    return res.status(200).json({
      notice: STATIC_FALLBACK,
      generated_at: new Date().toISOString(),
      model: 'static',
      source: 'static',
      cached: false,
      cacheAgeSeconds: null,
    });

  } catch {
    // Final safety net — never 500 on kit-notice
    return res.status(200).json({
      notice: STATIC_FALLBACK,
      generated_at: new Date().toISOString(),
      model: 'fallback',
      source: 'fallback',
      cached: false,
      cacheAgeSeconds: null,
    });
  }
}
