import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Temporarily bypass auth for diagnosis
  try {
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [residentsRes, providersRes, activeRes, unmatchedRes, bookingsTodayRes] = await Promise.all([
      supabase.from('resident_profiles').select('*', { count: 'exact', head: true }),
      supabase.from('provider_profiles').select('*', { count: 'exact', head: true }),
      supabase.from('bookings').select('*', { count: 'exact', head: true }).in('status', ['accepted', 'in_progress', 'pending_approval']),
      supabase.from('bookings').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('bookings').select('id', { count: 'exact' }).gte('created_at', todayStart.toISOString()),
    ]);

    return res.status(200).json({
      residents: residentsRes.count ?? 0,
      providers: providersRes.count ?? 0,
      bookingsToday: bookingsTodayRes.count ?? 0,
      activeJobs: activeRes.count ?? 0,
      unmatched: unmatchedRes.count ?? 0,
      authBypassed: true
    });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
}
