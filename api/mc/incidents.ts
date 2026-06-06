/**
 * api/mc/incidents.ts — Sev1–Sev5 incident log from Supabase.
 * Auth: X-MC-Token (V2).
 * Returns { incidents: Sev1Incident[] }. Gracefully handles missing table.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  try {
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    const { data, error } = await supabase
      .from('sev1_incidents')
      .select('*')
      .order('detected_at', { ascending: false })
      .limit(50);

    if (error) {
      // Table may not exist yet — return empty rather than 500
      console.warn('[incidents] Supabase error:', error.message);
      return res.status(200).json({ incidents: [] });
    }

    return res.status(200).json({ incidents: data ?? [] });
  } catch (err) {
    const msg = err instanceof Error ? err.message : JSON.stringify(err);
    console.error('[incidents] Unexpected error:', msg);
    return res.status(200).json({ incidents: [] });
  }
}
