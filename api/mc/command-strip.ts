import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'crypto';
import { createClient } from '@supabase/supabase-js';

const _SC = 'goh_mc_session';
function _auth(req: VercelRequest, res: VercelResponse): boolean {
  const sec = process.env.MC_SESSION_SECRET;
  if (!sec) { res.status(500).json({ error: 'Not configured' }); return false; }
  const ch = req.headers['cookie'] as string | undefined;
  if (!ch) { res.status(401).json({ error: 'Unauthorized' }); return false; }
  let tok = '';
  ch.split(';').forEach((p: string) => { const i = p.indexOf('='); if (i < 0) return; if (p.slice(0,i).trim() === _SC) tok = decodeURIComponent(p.slice(i+1).trim()); });
  if (!tok) { res.status(401).json({ error: 'Unauthorized' }); return false; }
  const ld = tok.lastIndexOf('.');
  if (ld < 0) { res.status(401).json({ error: 'Bad token' }); return false; }
  let pl: string;
  try { pl = Buffer.from(tok.slice(0,ld), 'base64').toString(); } catch { res.status(401).json({ error: 'Bad token' }); return false; }
  if (createHmac('sha256', sec).update(pl).digest('hex') !== tok.slice(ld+1)) { res.status(401).json({ error: 'Bad sig' }); return false; }
  const parts = pl.split(':');
  if (parts[0] !== 'authenticated' || isNaN(+parts[1]) || Date.now() > +parts[1]) { res.status(401).json({ error: 'Expired' }); return false; }
  return true;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!_auth(req, res)) return;
  try {
    const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!);
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const [rRes, pRes, pOnRes, aRes, uRes, btRes, gmvRes] = await Promise.all([
      supabase.from('resident_profiles').select('*', { count: 'exact', head: true }),
      supabase.from('provider_profiles').select('*', { count: 'exact', head: true }),
      supabase.from('provider_profiles').select('*', { count: 'exact', head: true }).eq('stripe_onboarded', true),
      supabase.from('bookings').select('*', { count: 'exact', head: true }).in('status', ['accepted','in_progress','pending_approval']),
      supabase.from('bookings').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('bookings').select('id', { count: 'exact' }).gte('created_at', todayStart.toISOString()),
      supabase.from('bookings').select('price').not('charged_at', 'is', null).gte('charged_at', todayStart.toISOString()),
    ]);
    const gmvToday = ((gmvRes.data ?? []) as Array<{price?: number|null}>).reduce((s, b) => s + (b.price ?? 0), 0);
    return res.status(200).json({
      residents: rRes.count ?? 0, providers: pRes.count ?? 0, providersOnboarded: pOnRes.count ?? 0,
      bookingsToday: btRes.count ?? 0, gmvToday, takeToday: Math.round(gmvToday * 0.15 * 100) / 100,
      activeJobs: aRes.count ?? 0, unmatched: uRes.count ?? 0,
    });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
}
