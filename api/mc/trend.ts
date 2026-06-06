/**
 * api/mc/trend.ts — 30-day booking trend data.
 * Auth: X-MC-Token (V2).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';
import { getSucceededPIs, gmvByDay, gmvForRange } from '../_lib/stripe-cache.js';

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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  try {
    const [bookingsRes, residentsRes, providersRes] = await Promise.all([
      supabase.from('bookings').select('created_at, status, price, provider_id, charged_at, cancelled_at').gte('created_at', thirtyDaysAgo),
      supabase.from('resident_profiles').select('created_at').gte('created_at', thirtyDaysAgo),
      supabase.from('provider_profiles').select('created_at').gte('created_at', thirtyDaysAgo),
    ]);

    const bookings = bookingsRes.data ?? [];
    const residents = residentsRes.data ?? [];
    const providers = providersRes.data ?? [];

    const dayMap = new Map<string, DayData>();

    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toLocaleString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
      const [m, day, y] = key.split('/');
      const dateStr = `${y}-${m}-${day}`;
      dayMap.set(dateStr, { date: dateStr, bookings: 0, gmv: 0, take: 0, matchRate: 0, completionRate: 0, newSignups: 0, cancelled: 0, disputed: 0 });
    }

    function getDateKey(iso: string): string {
      const d = new Date(iso);
      const key = d.toLocaleString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
      const [m, day, y] = key.split('/');
      return `${y}-${m}-${day}`;
    }

    const matched = new Map<string, number>();
    const total = new Map<string, number>();
    const completed = new Map<string, number>();

    for (const b of bookings as Array<{ created_at: string; status: string; price: number | null; provider_id: string | null; charged_at: string | null; cancelled_at: string | null }>) {
      const key = getDateKey(b.created_at);
      const entry = dayMap.get(key);
      if (!entry) continue;
      entry.bookings++;
      total.set(key, (total.get(key) ?? 0) + 1);
      if (b.provider_id) matched.set(key, (matched.get(key) ?? 0) + 1);
      if (b.status === 'completed') completed.set(key, (completed.get(key) ?? 0) + 1);
      if (b.status === 'cancelled' || b.cancelled_at) entry.cancelled++;
      if (b.status === 'disputed') entry.disputed++;
      // GMV populated from Stripe below — not from bookings.price
    }

    for (const [key, entry] of dayMap.entries()) {
      const t = total.get(key) ?? 0;
      entry.matchRate = t > 0 ? Math.round(((matched.get(key) ?? 0) / t) * 100) : 0;
      entry.completionRate = t > 0 ? Math.round(((completed.get(key) ?? 0) / t) * 100) : 0;
    }

    for (const r of residents as Array<{ created_at: string }>) {
      const entry = dayMap.get(getDateKey(r.created_at));
      if (entry) entry.newSignups++;
    }
    for (const p of providers as Array<{ created_at: string }>) {
      const entry = dayMap.get(getDateKey(p.created_at));
      if (entry) entry.newSignups++;
    }

    const days = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    const now = new Date();
    const nyStr = now.toLocaleString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit' });
    const [mtdM, , mtdY] = nyStr.split('/');
    const mtdPrefix = `${mtdY}-${mtdM}`;
    // Overlay Stripe GMV onto day buckets
    const rate = parseFloat(process.env.GOH_COMMISSION_RATE ?? '0.15');
    const stripePIs = await getSucceededPIs();
    const stripeByDay = gmvByDay(stripePIs, 30, rate);
    for (const sd of stripeByDay) {
      const entry = dayMap.get(sd.date);
      if (entry) { entry.gmv = sd.gmv; entry.take = sd.take; }
    }
    // Re-build days after Stripe overlay
    const daysWithStripe = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    const mtdDays = daysWithStripe.filter(d => d.date.startsWith(mtdPrefix));
    const mtdGmv = mtdDays.reduce((s, d) => s + d.gmv, 0);
    const mtdTake = mtdDays.reduce((s, d) => s + d.take, 0);
    const mtdBookings = mtdDays.reduce((s, d) => s + d.bookings, 0);
    const mtdCancelled = mtdDays.reduce((s, d) => s + d.cancelled, 0);
    const mtdDisputed = mtdDays.reduce((s, d) => s + d.disputed, 0);

    return res.status(200).json({
      days: daysWithStripe,
      summary: {
        mtdGmv,
        mtdTake,
        avgTimeToMatch: null,
        cancelRate: mtdBookings > 0 ? Math.round((mtdCancelled / mtdBookings) * 100) : 0,
        disputeRate: mtdBookings > 0 ? Math.round((mtdDisputed / mtdBookings) * 100) : 0,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
