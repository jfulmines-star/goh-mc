import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_auth';
import { createHmac } from 'crypto';
import { createClient } from '@supabase/supabase-js';

type DayData = {
  date: string;
  bookings: number;
  gmv: number;
  take: number;
  matchRate: number;
  completionRate: number;
  newSignups: number;
  cancelled: number;
  disputed: number;
};

type BookingRow = {
  created_at: string;
  status: string;
  price: number | null;
  provider_id: string | null;
  charged_at: string | null;
  cancelled_at: string | null;
};

type SignupRow = {
  created_at: string;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  try {
    const [bookingsRes, residentsRes, providersRes] = await Promise.all([
      supabase
        .from('bookings')
        .select('created_at, status, price, provider_id, charged_at, cancelled_at')
        .gte('created_at', thirtyDaysAgo),
      supabase
        .from('resident_profiles')
        .select('created_at')
        .gte('created_at', thirtyDaysAgo),
      supabase
        .from('provider_profiles')
        .select('created_at')
        .gte('created_at', thirtyDaysAgo),
    ]);

    const bookings: BookingRow[] = bookingsRes.data ?? [];
    const residents: SignupRow[] = residentsRes.data ?? [];
    const providers: SignupRow[] = providersRes.data ?? [];

    // Build 30-day map
    const dayMap = new Map<string, DayData>();

    // Initialize 30 days
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toLocaleString('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      const [m, day, y] = key.split('/');
      const dateStr = `${y}-${m}-${day}`;
      dayMap.set(dateStr, {
        date: dateStr,
        bookings: 0,
        gmv: 0,
        take: 0,
        matchRate: 0,
        completionRate: 0,
        newSignups: 0,
        cancelled: 0,
        disputed: 0,
      });
    }

    function getDateKey(iso: string): string {
      const d = new Date(iso);
      const key = d.toLocaleString('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      const [m, day, y] = key.split('/');
      return `${y}-${m}-${day}`;
    }

    // Aggregate bookings
    const matched = new Map<string, number>();
    const total = new Map<string, number>();
    const completed = new Map<string, number>();

    for (const b of bookings) {
      const key = getDateKey(b.created_at);
      const entry = dayMap.get(key);
      if (!entry) continue;

      entry.bookings++;
      total.set(key, (total.get(key) ?? 0) + 1);

      if (b.provider_id) matched.set(key, (matched.get(key) ?? 0) + 1);
      if (b.status === 'completed') completed.set(key, (completed.get(key) ?? 0) + 1);
      if (b.status === 'cancelled' || b.cancelled_at) entry.cancelled++;
      if (b.status === 'disputed') entry.disputed++;
      if (b.charged_at) {
        const chargeKey = getDateKey(b.charged_at);
        const chargeEntry = dayMap.get(chargeKey);
        if (chargeEntry) {
          chargeEntry.gmv += b.price ?? 0;
          chargeEntry.take += (b.price ?? 0) * 0.15;
        }
      }
    }

    // Compute rates
    for (const [key, entry] of dayMap.entries()) {
      const t = total.get(key) ?? 0;
      const m = matched.get(key) ?? 0;
      const c = completed.get(key) ?? 0;
      entry.matchRate = t > 0 ? Math.round((m / t) * 100) : 0;
      entry.completionRate = t > 0 ? Math.round((c / t) * 100) : 0;
    }

    // Count signups
    for (const r of residents) {
      const key = getDateKey(r.created_at);
      const entry = dayMap.get(key);
      if (entry) entry.newSignups++;
    }
    for (const p of providers) {
      const key = getDateKey(p.created_at);
      const entry = dayMap.get(key);
      if (entry) entry.newSignups++;
    }

    const days = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    // MTD stats
    const now = new Date();
    const nyStr = now.toLocaleString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit' });
    const [mtdM, mtdY] = nyStr.split('/').slice(0, 2).concat([nyStr.split('/')[2]]);
    const mtdPrefix = `${mtdY || nyStr.split('/')[2]}-${mtdM}`;

    const mtdDays = days.filter(d => d.date.startsWith(mtdPrefix));
    const mtdGmv = mtdDays.reduce((s, d) => s + d.gmv, 0);
    const mtdTake = mtdDays.reduce((s, d) => s + d.take, 0);
    const mtdBookings = mtdDays.reduce((s, d) => s + d.bookings, 0);
    const mtdCancelled = mtdDays.reduce((s, d) => s + d.cancelled, 0);
    const mtdDisputed = mtdDays.reduce((s, d) => s + d.disputed, 0);

    const cancelRate = mtdBookings > 0 ? Math.round((mtdCancelled / mtdBookings) * 100) : 0;
    const disputeRate = mtdBookings > 0 ? Math.round((mtdDisputed / mtdBookings) * 100) : 0;

    // Avg time-to-match (would need more data — placeholder)
    const avgTimeToMatch = null;

    return res.status(200).json({
      days,
      summary: {
        mtdGmv,
        mtdTake,
        avgTimeToMatch,
        cancelRate,
        disputeRate,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
