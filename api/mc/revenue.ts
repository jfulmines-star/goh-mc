/**
 * api/mc/revenue.ts — Revenue analytics with Day/Week/Month toggle.
 * Auth: X-MC-Token (V2). Cache TTL: 5 min.
 * Revenue source: bookings.total_amount column (written by Stripe charge webhook).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';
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

function getPeriodRange(period: Period): { start: Date; buckets: Array<{ label: string; from: Date; to: Date }> } {
  const now = new Date();
  const buckets: Array<{ label: string; from: Date; to: Date }> = [];

  if (period === 'day') {
    // Last 24 hours, hourly
    const start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    for (let i = 0; i < 24; i++) {
      const from = new Date(start.getTime() + i * 60 * 60 * 1000);
      const to = new Date(from.getTime() + 60 * 60 * 1000);
      const label = from.toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: true });
      buckets.push({ label, from, to });
    }
    return { start, buckets };
  }

  if (period === 'week') {
    // Last 7 days, daily
    const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    for (let i = 6; i >= 0; i--) {
      const from = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      from.setHours(0, 0, 0, 0);
      const to = new Date(from.getTime() + 24 * 60 * 60 * 1000);
      const label = from.toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' });
      buckets.push({ label, from, to });
    }
    return { start, buckets };
  }

  // month: last 4 weeks, weekly
  const start = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000);
  for (let i = 3; i >= 0; i--) {
    const from = new Date(now.getTime() - (i + 1) * 7 * 24 * 60 * 60 * 1000);
    const to = new Date(from.getTime() + 7 * 24 * 60 * 60 * 1000);
    const label = `Wk ${4 - i}`;
    buckets.push({ label, from, to });
  }
  return { start, buckets };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  const period: Period = (['day', 'week', 'month'].includes(req.query['period'] as string)
    ? req.query['period'] as Period
    : 'week');

  const bustCache = req.headers['x-mc-bust'] === '1';
  const revCacheKey = cacheKey('revenue', period);

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  // Validate commission rate
  const rateRaw = process.env.GOH_COMMISSION_RATE ?? '';
  const rate = parseFloat(rateRaw);
  const rateValid = !isNaN(rate) && rate > 0;
  if (!rateValid) {
    console.warn('[revenue] GOH_COMMISSION_RATE missing or invalid:', rateRaw);
  }

  const { start, buckets } = getPeriodRange(period);

  try {
    const envelope = await withCache(
      revCacheKey,
      TTL.AGGREGATE,
      async () => {
    // Fetch bookings in range — using price column (total_amount not yet in schema)
    const { data: bookings, error } = await supabase
      .from('bookings')
      .select('charged_at, price, service_type:service, status')
      .not('charged_at', 'is', null)
      .gte('charged_at', start.toISOString())
      .order('charged_at', { ascending: true });

    if (error) throw error;

    const rows = bookings ?? [];
    const usingTotalAmount = false; // total_amount column not yet in schema

    function getRevenue(row: Record<string, unknown>): number {
      const v = row['price'];
      const n = typeof v === 'number' ? v : parseFloat(String(v ?? '0'));
      return isNaN(n) ? 0 : n;
    }

    // Aggregate into buckets
    const periodBuckets: PeriodBucket[] = buckets.map(b => ({
      label: b.label,
      total_revenue: 0,
      goh_margin: 0,
      lawn_cut_revenue: 0,
      landscaping_revenue: 0,
      booking_count: 0,
    }));

    for (const row of rows as Array<Record<string, unknown>>) {
      const chargedAt = new Date(row['charged_at'] as string);
      const bucketIdx = buckets.findIndex(b => chargedAt >= b.from && chargedAt < b.to);
      if (bucketIdx === -1) continue;

      const rev = getRevenue(row);
      const margin = rateValid ? rev * rate : 0;
      const svc = (row['service_type'] as string | null) ?? '';

      periodBuckets[bucketIdx].total_revenue += rev;
      periodBuckets[bucketIdx].goh_margin += margin;
      periodBuckets[bucketIdx].booking_count++;
      if (svc === 'lawn_cut' || svc === 'lawn') {
        periodBuckets[bucketIdx].lawn_cut_revenue += rev;
      } else if (svc === 'landscaping') {
        periodBuckets[bucketIdx].landscaping_revenue += rev;
      }
    }

    // Round to 2 decimal places
    for (const b of periodBuckets) {
      b.total_revenue = Math.round(b.total_revenue * 100) / 100;
      b.goh_margin = Math.round(b.goh_margin * 100) / 100;
      b.lawn_cut_revenue = Math.round(b.lawn_cut_revenue * 100) / 100;
      b.landscaping_revenue = Math.round(b.landscaping_revenue * 100) / 100;
    }

    // All-time summary
    const { data: allTimeData } = await supabase
      .from('bookings')
      .select('price')
      .not('charged_at', 'is', null);

    let allTimeRevenue = 0;
    for (const row of (allTimeData ?? []) as Array<Record<string, unknown>>) {
      allTimeRevenue += getRevenue(row);
    }
    const allTimePayout = rateValid ? allTimeRevenue * rate : 0;
    const allTimeMargin = allTimeRevenue - allTimePayout;

      return {
        period,
        buckets: periodBuckets,
        summary: {
          total_revenue_all_time: Math.round(allTimeRevenue * 100) / 100,
          total_payouts_all_time: Math.round(allTimePayout * 100) / 100,
          total_goh_margin_all_time: Math.round(allTimeMargin * 100) / 100,
          commission_rate: rateValid ? rate : null,
          commission_rate_warning: !rateValid,
        },
        revenue_source: usingTotalAmount ? 'total_amount' : 'price',
        cached_at: new Date().toISOString(),
      };
    },
    { bustCache }
  );
    return res.status(200).json(envelope);
  } catch (err) {
    const msg = err instanceof Error ? err.message : JSON.stringify(err);
    return res.status(500).json({ error: msg });
  }
}
