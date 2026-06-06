/**
 * api/mc/revenue.ts — Revenue from Stripe (source of truth) + Supabase booking detail.
 * Auth: session cookie. Cache: 5 min Redis.
 * Stripe charges are the ground truth. Supabase bookings used for service-type breakdown only.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { withCache, cacheKey, TTL } from '../_lib/redis-cache.js';

type Period = 'day' | 'week' | 'month';

interface PeriodBucket {
  label: string;
  total_revenue: number;
  goh_margin: number;
  lawn_cut_revenue: number;
  landscaping_revenue: number;
  booking_count: number;
}

interface StripeCharge {
  id: string;
  amount: number; // cents
  created: number; // unix ts
  paid: boolean;
  refunded: boolean;
  description: string | null;
  metadata: Record<string, string>;
}

async function fetchAllStripeCharges(): Promise<StripeCharge[]> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY not set');

  const charges: StripeCharge[] = [];
  let startingAfter: string | null = null;
  let hasMore = true;

  while (hasMore) {
    const params = new URLSearchParams({ limit: '100' });
    if (startingAfter) params.set('starting_after', startingAfter);

    const resp = await fetch(`https://api.stripe.com/v1/charges?${params}`, {
      headers: {
        Authorization: `Basic ${Buffer.from(key + ':').toString('base64')}`,
      },
    });
    if (!resp.ok) throw new Error(`Stripe error: ${resp.status}`);

    const data = await resp.json() as { data: StripeCharge[]; has_more: boolean };
    charges.push(...data.data);
    hasMore = data.has_more;
    if (hasMore && data.data.length > 0) {
      startingAfter = data.data[data.data.length - 1].id;
    }
  }

  return charges.filter(c => c.paid && !c.refunded);
}

function getPeriodBuckets(period: Period): Array<{ label: string; from: Date; to: Date }> {
  const now = new Date();

  if (period === 'day') {
    const start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    return Array.from({ length: 24 }, (_, i) => {
      const from = new Date(start.getTime() + i * 60 * 60 * 1000);
      const to = new Date(from.getTime() + 60 * 60 * 1000);
      return { label: from.toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: true }), from, to };
    });
  }

  if (period === 'week') {
    return Array.from({ length: 7 }, (_, i) => {
      const from = new Date(now.getTime() - (6 - i) * 24 * 60 * 60 * 1000);
      from.setHours(0, 0, 0, 0);
      const to = new Date(from.getTime() + 24 * 60 * 60 * 1000);
      return { label: from.toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' }), from, to };
    });
  }

  // month: last 4 weeks
  return Array.from({ length: 4 }, (_, i) => {
    const from = new Date(now.getTime() - (3 - i + 1) * 7 * 24 * 60 * 60 * 1000);
    const to = new Date(from.getTime() + 7 * 24 * 60 * 60 * 1000);
    return { label: `Wk ${i + 1}`, from, to };
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  const period: Period = (['day', 'week', 'month'].includes(req.query['period'] as string)
    ? req.query['period'] as Period : 'week');

  const bustCache = req.headers['x-mc-bust'] === '1';
  const revCacheKey = cacheKey('revenue-v2', period);

  const rate = parseFloat(process.env.GOH_COMMISSION_RATE ?? '0.15');

  try {
    const envelope = await withCache(revCacheKey, TTL.AGGREGATE, async () => {
      // Stripe is source of truth for revenue
      const charges = await fetchAllStripeCharges();

      // All-time totals from Stripe
      const allTimeGross = charges.reduce((s, c) => s + c.amount / 100, 0);
      const allTimeTake = allTimeGross * rate;
      const allTimeCount = charges.length;

      // Period buckets
      const bucketDefs = getPeriodBuckets(period);
      const periodBuckets: PeriodBucket[] = bucketDefs.map(b => ({
        label: b.label, total_revenue: 0, goh_margin: 0,
        lawn_cut_revenue: 0, landscaping_revenue: 0, booking_count: 0,
      }));

      for (const charge of charges) {
        const chargedAt = new Date(charge.created * 1000);
        const idx = bucketDefs.findIndex(b => chargedAt >= b.from && chargedAt < b.to);
        if (idx === -1) continue;

        const rev = charge.amount / 100;
        const desc = (charge.description ?? '').toLowerCase();
        const isLawn = desc.includes('lawn') || desc.includes('mow');
        const isLandscape = desc.includes('landscap') || desc.includes('consult');

        periodBuckets[idx].total_revenue += rev;
        periodBuckets[idx].goh_margin += rev * rate;
        periodBuckets[idx].booking_count++;
        if (isLawn) periodBuckets[idx].lawn_cut_revenue += rev;
        else if (isLandscape) periodBuckets[idx].landscaping_revenue += rev;
      }

      // Round
      const round = (n: number) => Math.round(n * 100) / 100;
      periodBuckets.forEach(b => {
        b.total_revenue = round(b.total_revenue);
        b.goh_margin = round(b.goh_margin);
        b.lawn_cut_revenue = round(b.lawn_cut_revenue);
        b.landscaping_revenue = round(b.landscaping_revenue);
      });

      return {
        period,
        buckets: periodBuckets,
        summary: {
          total_revenue_all_time: round(allTimeGross),
          total_payouts_all_time: round(allTimeGross - allTimeTake),
          total_goh_margin_all_time: round(allTimeTake),
          commission_rate: rate,
          commission_rate_warning: false,
        },
        allTime: {
          gross: round(allTimeGross),
          take: round(allTimeTake),
          count: allTimeCount,
        },
        revenue_source: 'stripe',
        source: 'stripe',
      };
    }, { bustCache });

    return res.status(200).json(envelope);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown';
    console.error('[revenue] Error:', msg);
    return res.status(500).json({ error: msg, data: null, cached: false });
  }
}
