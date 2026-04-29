import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_auth';
import { createHmac } from 'crypto';
import { createClient } from '@supabase/supabase-js';

function getTodayNYRange(): { start: string; end: string } {
  const now = new Date();
  // Get today's date in NY timezone
  const nyStr = now.toLocaleString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  const [m, d, y] = nyStr.split('/');
  const dateStr = `${y}-${m}-${d}`;
  return {
    start: `${dateStr}T00:00:00`,
    end: `${dateStr}T23:59:59`,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  const today = getTodayNYRange();

  try {
    const [
      residentsRes,
      providersRes,
      providersOnboardedRes,
      bookingsTodayRes,
      gmvTodayRes,
      activeJobsRes,
      unmatchedRes,
    ] = await Promise.all([
      supabase.from('resident_profiles').select('*', { count: 'exact', head: true }),
      supabase.from('provider_profiles').select('*', { count: 'exact', head: true }),
      supabase
        .from('provider_profiles')
        .select('*', { count: 'exact', head: true })
        .eq('stripe_onboarded', true),
      // Bookings created today (NY time approximation via UTC range)
      supabase
        .from('bookings')
        .select('id', { count: 'exact' })
        .gte('created_at', today.start)
        .lte('created_at', today.end),
      // GMV today: charged bookings
      supabase
        .from('bookings')
        .select('price')
        .not('charged_at', 'is', null)
        .gte('charged_at', today.start)
        .lte('charged_at', today.end),
      supabase
        .from('bookings')
        .select('*', { count: 'exact', head: true })
        .in('status', ['accepted', 'in_progress', 'pending_approval']),
      supabase
        .from('bookings')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending'),
    ]);

    const gmvToday = (gmvTodayRes.data ?? []).reduce((sum: number, b: { price?: number | null }) => sum + (b.price ?? 0), 0);

    return res.status(200).json({
      residents: residentsRes.count ?? 0,
      providers: providersRes.count ?? 0,
      providersOnboarded: providersOnboardedRes.count ?? 0,
      bookingsToday: bookingsTodayRes.count ?? 0,
      gmvToday,
      takeToday: Math.round(gmvToday * 0.15 * 100) / 100,
      activeJobs: activeJobsRes.count ?? 0,
      unmatched: unmatchedRes.count ?? 0,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
