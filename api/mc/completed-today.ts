/**
 * api/mc/completed-today.ts — Bookings completed today (NY timezone).
 * Auth: X-MC-Token (V2).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';

function getTodayNYRange(): { start: string; end: string } {
  const now = new Date();
  const nyStr = now.toLocaleString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  const [m, d, y] = nyStr.split('/');
  const dateStr = `${y}-${m}-${d}`;
  return { start: `${dateStr}T00:00:00`, end: `${dateStr}T23:59:59` };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  const today = getTodayNYRange();

  try {
    const { data, error } = await supabase
      .from('bookings')
      .select(`
        id, address, service_type:service, price, approved_at,
        after_photo_geo_flagged, before_photo_url, after_photo_url,
        provider_profiles!bookings_provider_id_fkey(gamertag)
      `)
      .eq('status', 'completed')
      .gte('approved_at', today.start)
      .lte('approved_at', today.end)
      .order('approved_at', { ascending: false });

    if (error) throw error;

    return res.status(200).json({ completed: data ?? [] });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
