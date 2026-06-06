/**
 * api/mc/kit-notice/regenerate.ts — Server-triggered Kit notice regeneration.
 * POST only. 10-min Redis gate (rate limiter). 503 if Redis down.
 * Generates notice via Anthropic API using live dashboard data.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from '../lib/auth.js';
import { createClient } from '@supabase/supabase-js';
import { redisGet, redisSet, redisDel, cacheKey, TTL } from '../../_lib/redis-cache.js';

if (!process.env.SUPABASE_SERVICE_KEY) throw new Error('MISSING SERVICE KEY');

const NOTICE_CACHE_KEY = cacheKey('kit-notice', 'current');
const REGEN_GATE_KEY = cacheKey('kit-notice', 'regen-gate');

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // 10-min gate: prevent spam regeneration
  const gate = await redisGet<boolean>(REGEN_GATE_KEY);
  if (gate) {
    return res.status(429).json({ error: 'Notice was recently regenerated. Try again in a few minutes.' });
  }

  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  if (!anthropicKey) {
    return res.status(503).json({ error: 'Anthropic API not configured' });
  }

  try {
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    // Gather live data for the notice
    const today = new Date().toISOString().split('T')[0];
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [bookingsTodayRes, unmatchedRes, activeJobsRes, residentsRes] = await Promise.all([
      supabase
        .from('bookings')
        .select('id, status, price, service_type:service')
        .gte('created_at', todayStart.toISOString()),
      supabase
        .from('bookings')
        .select('id, created_at')
        .eq('status', 'requested')
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
      supabase
        .from('bookings')
        .select('id, status')
        .in('status', ['in_progress', 'accepted']),
      supabase
        .from('resident_profiles')
        .select('id, created_at')
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
    ]);

    const bookingsToday = bookingsTodayRes.data ?? [];
    const unmatchedBookings = unmatchedRes.data ?? [];
    const activeJobs = activeJobsRes.data ?? [];
    const newResidents = residentsRes.data ?? [];

    const gmvToday = bookingsToday
      .filter(b => b.status === 'completed')
      .reduce((s: number, b: { price: number }) => s + (b.price ?? 0), 0);

    const contextSummary = [
      `Date: ${today}`,
      `Bookings today: ${bookingsToday.length} (GMV: $${gmvToday})`,
      `Active jobs right now: ${activeJobs.length}`,
      `Unmatched bookings (awaiting provider): ${unmatchedBookings.length}`,
      unmatchedBookings.length > 0 ? `Oldest unmatched: ${Math.round((Date.now() - new Date(unmatchedBookings[0].created_at).getTime()) / 60000)} min ago` : '',
      `New residents in last 24h: ${newResidents.length}`,
    ].filter(Boolean).join('\n');

    // Call Anthropic
    const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 200,
        messages: [{
          role: 'user',
          content: `You are Kit, an AI agent running GoH Mission Control for Game of Homes (lawn care marketplace in Buffalo, NY). Write a 2-3 sentence morning briefing for the operator dashboard. Be specific, data-driven, and direct. No fluff. Flag anything that needs attention. Use a calm, intelligent tone.

Live data:
${contextSummary}

Write the briefing note (2-3 sentences max, no greeting, no bullet points):`,
        }],
      }),
    });

    if (!anthropicRes.ok) {
      throw new Error(`Anthropic API error: ${anthropicRes.status}`);
    }

    const anthropicData = await anthropicRes.json() as {
      content: Array<{ type: string; text: string }>;
    };

    const noticeText = anthropicData.content
      .filter(c => c.type === 'text')
      .map(c => c.text)
      .join('')
      .trim();

    if (!noticeText) throw new Error('Empty response from Anthropic');

    // Save to mc_notices table
    const { error: insertError } = await supabase
      .from('mc_notices')
      .insert({
        notice_text: noticeText,
        triggered_by: 'manual',
        model: 'claude-sonnet-4-6',
      });

    if (insertError) {
      console.error('[kit-notice/regenerate] DB insert error:', insertError);
    }

    const noticeData = {
      notice_text: noticeText,
      generated_at: new Date().toISOString(),
      model: 'claude-sonnet-4-6',
    };

    // Cache in Redis (replace old notice)
    await redisDel(NOTICE_CACHE_KEY);
    void redisSet(NOTICE_CACHE_KEY, noticeData, TTL.KIT_NOTICE);

    // Set regen gate (10 min)
    void redisSet(REGEN_GATE_KEY, true, TTL.KIT_NOTICE);

    return res.status(200).json({
      notice: noticeText,
      generated_at: noticeData.generated_at,
      model: 'claude-sonnet-4-6',
      source: 'generated',
      cached: false,
      cacheAgeSeconds: null,
    });

  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    console.error('[kit-notice/regenerate] Error:', msg);
    return res.status(500).json({ error: `Failed to regenerate notice: ${msg}` });
  }
}
