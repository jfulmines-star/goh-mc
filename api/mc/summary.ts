import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'crypto';
import { createClient } from '@supabase/supabase-js';

const _SC = 'goh_mc_session';
function _auth(req: import('@vercel/node').VercelRequest, res: import('@vercel/node').VercelResponse): boolean {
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
  const { createHmac } = require('crypto');
  if (createHmac('sha256', sec).update(pl).digest('hex') !== tok.slice(ld+1)) { res.status(401).json({ error: 'Bad sig' }); return false; }
  const parts = pl.split(':');
  if (parts[0] !== 'authenticated' || isNaN(+parts[1]) || Date.now() > +parts[1]) { res.status(401).json({ error: 'Expired' }); return false; }
  return true;
}


function getTodayNYRange(): { start: string; end: string; dateStr: string } {
  const now = new Date();
  const nyStr = now.toLocaleString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  const [m, d, y] = nyStr.split('/');
  const dateStr = `${y}-${m}-${d}`;
  return { start: `${dateStr}T00:00:00`, end: `${dateStr}T23:59:59`, dateStr };
}

function relativeMinutes(isoString: string): number {
  return Math.floor((Date.now() - new Date(isoString).getTime()) / 60000);
}

function formatCurrency(n: number): string {
  if (n % 1 === 0) return `$${n.toLocaleString()}`;
  return `$${n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

async function generateSummary(supabase: ReturnType<typeof createClient<any>>): Promise<string> {
  const today = getTodayNYRange();

  const [bookingsTodayRes, pendingRes, gmvRes, weekBookingsRes] = await Promise.all([
    supabase.from('bookings').select('id, status, created_at, address, price, provider_id')
      .gte('created_at', today.start).lte('created_at', today.end),
    supabase.from('bookings').select('id, created_at, address')
      .eq('status', 'pending'),
    supabase.from('bookings').select('price')
      .not('charged_at', 'is', null)
      .gte('charged_at', today.start).lte('charged_at', today.end),
    supabase.from('bookings').select('id, provider_id')
      .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
  ]);

  const bookingsToday = bookingsTodayRes.data ?? [];
  const pending = pendingRes.data ?? [];
  const gmvData = gmvRes.data ?? [];
  const weekBookings = weekBookingsRes.data ?? [];

  const gmvToday = gmvData.reduce((s: number, b: { price?: number | null }) => s + (b.price ?? 0), 0);
  const takeToday = gmvToday * 0.15;

  const matchedWeek = weekBookings.filter((b: { provider_id?: string | null }) => b.provider_id).length;
  const matchRateWeek = weekBookings.length > 0 ? Math.round((matchedWeek / weekBookings.length) * 100) : 100;

  let parts: string[] = [];

  if (bookingsToday.length === 0) {
    parts.push('No bookings yet today.');
  } else {
    parts.push(`${bookingsToday.length} job${bookingsToday.length !== 1 ? 's' : ''} booked today.`);
  }

  if (pending.length > 0) {
    const oldest = (pending as Array<{ created_at: string; address: string }>).sort((a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    )[0];
    const waitMin = relativeMinutes(oldest.created_at);
    const waitStr = waitMin >= 60 ? `${Math.floor(waitMin / 60)}h ${waitMin % 60}min` : `${waitMin} min`;
    const streetAddr = (oldest.address as string)?.split(',')[0] ?? 'unknown address';
    parts.push(`${pending.length} unmatched — oldest waiting ${waitStr} at ${streetAddr}.`);
  }

  if (gmvToday > 0) {
    parts.push(`GMV today: ${formatCurrency(gmvToday)}, take: ${formatCurrency(takeToday)}.`);
  }

  parts.push(`Match rate this week: ${matchRateWeek}%.`);

  return parts.join(' ');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  const today = getTodayNYRange();

  // Try to read from mc_summaries — create table if needed
  try {
    const { data: existing, error: readErr } = await supabase
      .from('mc_summaries')
      .select('*')
      .gte('generated_at', today.start)
      .order('generated_at', { ascending: false })
      .limit(1)
      .single();

    if (!readErr && existing) {
      return res.status(200).json({
        summary: existing.summary_text,
        generated_at: existing.generated_at,
        cached: true,
      });
    }
  } catch {
    // Table may not exist yet — fall through to generate
  }

  // Generate fresh
  try {
    const summary = await generateSummary(supabase);
    const generated_at = new Date().toISOString();

    // Try to persist — ignore error if table doesn't exist
    await supabase.from('mc_summaries').insert({ summary_text: summary, generated_at }).then(() => {});

    return res.status(200).json({ summary, generated_at, cached: false });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
