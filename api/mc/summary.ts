/**
 * api/mc/summary.ts — Kit AI summary of current GoH state.
 * Auth: X-MC-Token (V2). Cache: 5 min server-side via mc_summaries table.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';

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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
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

  const parts: string[] = [];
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
  if (!await requireMCAuth(req, res)) return;

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  const today = getTodayNYRange();
  const bustCache = req.headers['x-mc-bust'] === '1';

  if (!bustCache) {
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
          cached_at: existing.generated_at,
        });
      }
    } catch {
      // Fall through to generate
    }
  }

  try {
    const summary = await generateSummary(supabase);
    const generated_at = new Date().toISOString();
    await supabase.from('mc_summaries').insert({ summary_text: summary, generated_at }).then(() => {});
    return res.status(200).json({ summary, generated_at, cached: false, cached_at: generated_at });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
