/**
 * api/mc/active-jobs.ts — Active (in-flight) bookings.
 * Auth: X-MC-Token (V2).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!);

  try {
    const { data, error } = await supabase
      .from('bookings')
      .select(`
        id, created_at, address, zip, service_type:service, price, status, provider_id,
        charged_at, approved_at, cancelled_at,
        before_photo_url, after_photo_url, after_photo_geo_flagged,
        provider_profiles!bookings_provider_id_fkey(gamertag),
        resident_profiles!bookings_resident_id_fkey(name)
      `)
      .in('status', ['pending', 'accepted', 'in_progress', 'pending_approval'])
      .order('created_at', { ascending: true });

    if (error) return res.status(500).json({ error: error.message });

    const sorted = (data ?? []).sort((a: { status: string; created_at: string }, b: { status: string; created_at: string }) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (a.status !== 'pending' && b.status === 'pending') return 1;
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    });

    return res.status(200).json({ jobs: sorted });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : JSON.stringify(err) });
  }
}
