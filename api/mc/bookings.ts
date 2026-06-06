/**
 * api/mc/bookings.ts — Bookings list with keyset pagination.
 * Auth: X-MC-Token (V2). Cache TTL: 30s.
 * Cursor = created_at (ISO 8601). Parameterized queries throughout.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';

const CACHE_TTL = 30;
const PAGE_SIZE = 25;

const ISO_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/;

function validateCursor(cursor: string): boolean {
  return ISO_REGEX.test(cursor);
}

function getTodayNYRange(): { start: string; end: string } {
  const now = new Date();
  const nyStr = now.toLocaleString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  const [m, d, y] = nyStr.split('/');
  const dateStr = `${y}-${m}-${d}`;
  return { start: `${dateStr}T00:00:00`, end: `${dateStr}T23:59:59` };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  const {
    status = 'all',
    service = 'all',
    cursor = '',
    limit: limitParam = String(PAGE_SIZE),
    period = 'all',
  } = req.query as Record<string, string>;

  // Validate cursor if provided
  if (cursor && !validateCursor(cursor)) {
    return res.status(400).json({ error: 'Invalid cursor — must be ISO 8601 timestamp' });
  }

  const limitNum = Math.min(100, Math.max(1, parseInt(limitParam, 10) || PAGE_SIZE));

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  const today = getTodayNYRange();

  try {
    // Build base query with filters (reused for both listing + totals)
    function applyFilters<T>(q: T): T {
      let qb = q as unknown as ReturnType<typeof supabase.from>;

      // Status filter
      if (status === 'active') {
        qb = qb.in('status', ['pending', 'accepted', 'in_progress', 'pending_approval']);
      } else if (status === 'completed') {
        qb = qb.eq('status', 'completed');
      } else if (status === 'pending') {
        qb = qb.eq('status', 'pending');
      } else if (status !== 'all') {
        qb = qb.eq('status', status);
      }

      // Service filter
      if (service === 'lawn_cut' || service === 'lawn') {
        qb = qb.eq('service', 'lawn_cut');
      } else if (service === 'landscaping') {
        qb = qb.eq('service', 'landscaping');
      }

      // Period filter
      if (period === 'today') {
        const todayRange = getTodayNYRange();
        qb = qb.gte('created_at', todayRange.start).lte('created_at', todayRange.end);
      } else if (period === 'month') {
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        qb = qb.gte('created_at', monthStart);
      }

      return qb as unknown as T;
    }

    // Main list query
    let query = supabase
      .from('bookings')
      .select(`
        id,
        created_at,
        address,
        zip,
        service_type:service,
        price,
        status,
        charged_at,
        approved_at,
        cancelled_at,
        provider_id,
        before_photo_url,
        after_photo_url,
        after_photo_geo_flagged,
        provider_profiles!bookings_provider_id_fkey(gamertag),
        resident_profiles!bookings_resident_id_fkey(name)
      `, { count: 'exact' });

    query = applyFilters(query);

    // Keyset pagination: cursor = created_at of last item (exclusive)
    if (cursor) {
      query = query.lt('created_at', cursor);
    }

    query = query
      .order('created_at', { ascending: false })
      .limit(limitNum);

    const { data, error, count } = await query;

    if (error) throw error;

    const bookings = data ?? [];
    const nextCursor = bookings.length === limitNum
      ? bookings[bookings.length - 1].created_at
      : null;

    // Totals query (price + count for the same filters, no pagination)
    let totals = { count: 0, gmv: 0, gohtake: 0 };
    try {
      let totalsQuery = supabase
        .from('bookings')
        .select('price, total_amount', { count: 'exact' });
      totalsQuery = applyFilters(totalsQuery);
      const { data: totalsData, count: totalsCount } = await totalsQuery;
      const rows = totalsData ?? [];
      const gmv = rows.reduce((sum: number, r: { price: number | null; total_amount?: number | null }) => {
        return sum + (r.total_amount ?? r.price ?? 0);
      }, 0);
      // GoH take = ~20% commission (approximate; real rate lives in commission table)
      totals = { count: totalsCount ?? 0, gmv, gohtake: Math.round(gmv * 0.2 * 100) / 100 };
    } catch { /* non-fatal */ }

    return res.status(200).json({
      bookings,
      total: count ?? 0,
      nextCursor,
      limit: limitNum,
      totals,
      cached_at: new Date().toISOString(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : JSON.stringify(err);
    return res.status(500).json({ error: msg });
  }
}
