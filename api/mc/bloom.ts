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
