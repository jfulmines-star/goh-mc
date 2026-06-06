import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from '../lib/auth.js';
import { createClient } from '@supabase/supabase-js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  const { id } = req.query as { id: string };
  if (!id) return res.status(400).json({ error: 'Missing booking ID' });

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  try {
    const { data, error } = await supabase
      .from('bookings')
      .select(`
        *,
        provider_profiles!bookings_provider_id_fkey(gamertag),
        resident_profiles!bookings_resident_id_fkey(first_name, last_name)
      `)
      .eq('id', id)
      .single();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Booking not found' });

    return res.status(200).json({ booking: data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
