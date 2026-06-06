/**
 * stripe-cache.ts — Fetch all GoH Stripe payment intents, cache in Redis 5 min.
 * Source of truth for all GMV figures. Supabase bookings.price is NOT used for revenue.
 */
import { withCache, cacheKey, TTL } from './redis-cache.js';

export interface StripePI {
  id: string;
  amount: number;       // cents
  amountDollars: number; // dollars
  status: string;
  created: number;      // unix timestamp
  createdAt: Date;
  bookingId: string | null;
  description: string;
}

async function fetchStripe(): Promise<StripePI[]> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY not set');

  const all: StripePI[] = [];
  let startingAfter: string | null = null;
  let hasMore = true;

  while (hasMore) {
    const params = new URLSearchParams({ limit: '100' });
    if (startingAfter) params.set('starting_after', startingAfter);

    const resp = await fetch(`https://api.stripe.com/v1/payment_intents?${params}`, {
      headers: { Authorization: `Basic ${Buffer.from(key + ':').toString('base64')}` },
    });
    if (!resp.ok) throw new Error(`Stripe ${resp.status}: ${await resp.text()}`);

    const data = await resp.json() as { data: Array<Record<string, unknown>>; has_more: boolean };
    for (const pi of data.data) {
      all.push({
        id: pi['id'] as string,
        amount: pi['amount'] as number,
        amountDollars: (pi['amount'] as number) / 100,
        status: pi['status'] as string,
        created: pi['created'] as number,
        createdAt: new Date((pi['created'] as number) * 1000),
        bookingId: ((pi['metadata'] as Record<string, string>)?.['booking_id']) ?? null,
        description: (pi['description'] as string) ?? '',
      });
    }

    hasMore = data.has_more;
    if (hasMore && data.data.length > 0) {
      startingAfter = (data.data[data.data.length - 1] as Record<string, string>)['id'];
    }
  }

  return all;
}

/** All payment intents from Stripe. Cached 5 min. Only succeeded PIs included. */
export async function getSucceededPIs(bustCache = false): Promise<StripePI[]> {
  const envelope = await withCache(
    cacheKey('stripe-pis', 'all'),
    TTL.AGGREGATE, // 5 min
    async () => {
      const all = await fetchStripe();
      return all.filter(pi => pi.status === 'succeeded');
    },
    { bustCache }
  );
  // envelope is { data: StripePI[], cached: bool, ... } or StripePI[] directly
  const raw = (envelope as { data?: StripePI[] }).data ?? (envelope as StripePI[]);
  return Array.isArray(raw) ? raw : [];
}

/** GMV for a date range (inclusive). Returns dollars. */
export function gmvForRange(pis: StripePI[], from: Date, to: Date): number {
  return pis
    .filter(pi => pi.createdAt >= from && pi.createdAt < to)
    .reduce((s, pi) => s + pi.amountDollars, 0);
}

/** GMV for today (midnight → now, ET). */
export function gmvToday(pis: StripePI[]): number {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  return gmvForRange(pis, todayStart, new Date(now.getTime() + 86400000));
}

/** GMV for last N days bucketed by day. Returns array of { date, gmv, take }. */
export function gmvByDay(pis: StripePI[], days: number, rate = 0.15): Array<{ date: string; gmv: number; take: number }> {
  const buckets: Array<{ date: string; gmv: number; take: number }> = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const next = new Date(d.getTime() + 86400000);
    const gmv = gmvForRange(pis, d, next);
    buckets.push({
      date: d.toISOString().slice(0, 10),
      gmv: Math.round(gmv * 100) / 100,
      take: Math.round(gmv * rate * 100) / 100,
    });
  }
  return buckets;
}
