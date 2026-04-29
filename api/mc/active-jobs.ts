import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_auth';
import { createHmac } from 'crypto';
import { createClient } from '@supabase/supabase-js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  try {
    const { data, error } = await supabase
      .from('bookings')
      .select(`
        id,
        created_at,
        address,
        zip,
        service_type,
        price,
        status,
        provider_id,
        provider_profiles!bookings_provider_id_fkey(gamertag)
      `)
      .in('status', ['pending', 'accepted', 'in_progress', 'pending_approval'])
      .order('status', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) throw error;

    // Sort: pending first, then by created_at
    const sorted = (data ?? []).sort((a: { status: string; created_at: string }, b: { status: string; created_at: string }) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (a.status !== 'pending' && b.status === 'pending') return 1;
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    });

    return res.status(200).json({ jobs: sorted });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
