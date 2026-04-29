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

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  try {
    // Check if bloom_sent_at column exists by trying a query
    let bloomColumnExists = true;
    let pendingBloomData: unknown[] = [];
    let bloomSentThisWeek = 0;

    try {
      const { data: test, error: testErr } = await supabase
        .from('bookings')
        .select('bloom_sent_at')
        .limit(1);

      if (testErr && testErr.message.includes('bloom_sent_at')) {
        bloomColumnExists = false;
      } else {
        // Column exists — query pending blooms
        const { data: pending, error: pendingErr } = await supabase
          .from('bookings')
          .select(`
            id,
            address,
            zip,
            service_type,
            price,
            approved_at,
            bloom_sent_at,
            resident_profiles!bookings_resident_id_fkey(first_name)
          `)
          .eq('status', 'completed')
          .is('bloom_sent_at', null)
          .order('approved_at', { ascending: false });

        if (pendingErr) throw pendingErr;
        pendingBloomData = pending ?? [];

        // Count sent this week
        const { count } = await supabase
          .from('bookings')
          .select('*', { count: 'exact', head: true })
          .not('bloom_sent_at', 'is', null)
          .gte('bloom_sent_at', sevenDaysAgo);

        bloomSentThisWeek = count ?? 0;

        // Ignore test result
        void test;
      }
    } catch {
      bloomColumnExists = false;
    }

    if (!bloomColumnExists) {
      // Return all completed bookings with a note
      const { data: allCompleted } = await supabase
        .from('bookings')
        .select(`
          id,
          address,
          zip,
          service_type,
          price,
          approved_at,
          resident_profiles!bookings_resident_id_fkey(first_name)
        `)
        .eq('status', 'completed')
        .order('approved_at', { ascending: false })
        .limit(100);

      return res.status(200).json({
        bookings: allCompleted ?? [],
        bloomSentThisWeek: 0,
        bloomColumnExists: false,
        note: 'bloom_sent_at column not yet added — showing all completed bookings',
      });
    }

    return res.status(200).json({
      bookings: pendingBloomData,
      bloomSentThisWeek,
      bloomColumnExists: true,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
