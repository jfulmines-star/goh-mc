import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_auth';
import { createClient } from '@supabase/supabase-js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;

  try {
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    const [residentsRes, providersRes, activeRes, unmatchedRes] = await Promise.all([
      supabase.from('resident_profiles').select('*', { count: 'exact', head: true }),
      supabase.from('provider_profiles').select('*', { count: 'exact', head: true }),
      supabase.from('bookings').select('*', { count: 'exact', head: true }).in('status', ['accepted', 'in_progress', 'pending_approval']),
      supabase.from('bookings').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    ]);

    // Today's bookings and GMV using simple date filter
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayStr = todayStart.toISOString();

    const bookingsTodayRes = await supabase.from('bookings').select('id', { count: 'exact' }).gte('created_at', todayStr);
    const gmvRes = await supabase.from('bookings').select('price').not('charged_at', 'is', null).gte('charged_at', todayStr);

    const gmvToday = ((gmvRes.data ?? []) as Array<{price?: number | null}>).reduce((sum, b) => sum + (b.price ?? 0), 0);

    return res.status(200).json({
      residents: residentsRes.count ?? 0,
      providers: providersRes.count ?? 0,
      providersOnboarded: 0,
      bookingsToday: bookingsTodayRes.count ?? 0,
      gmvToday,
      takeToday: Math.round(gmvToday * 0.15 * 100) / 100,
      activeJobs: activeRes.count ?? 0,
      unmatched: unmatchedRes.count ?? 0,
    });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
}
