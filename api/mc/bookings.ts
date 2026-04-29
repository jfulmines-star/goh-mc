import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_auth';
import { createHmac } from 'crypto';
import { createClient } from '@supabase/supabase-js';

function getTodayNYRange(): { start: string; end: string } {
  const now = new Date();
  const nyStr = now.toLocaleString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  const [m, d, y] = nyStr.split('/');
  const dateStr = `${y}-${m}-${d}`;
  return { start: `${dateStr}T00:00:00`, end: `${dateStr}T23:59:59` };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  const {
    status = 'all',
    dateRange = 'all',
    service = 'all',
    zip = '',
    search = '',
    page = '1',
    limit = '20',
  } = req.query as Record<string, string>;

  const pageNum = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const offset = (pageNum - 1) * limitNum;

  let query = supabase
    .from('bookings')
    .select(`
      id,
      created_at,
      address,
      zip,
      service_type,
      price,
      status,
      charged_at,
      approved_at,
      provider_id,
      provider_profiles!bookings_provider_id_fkey(gamertag),
      resident_profiles!bookings_resident_id_fkey(first_name)
    `, { count: 'exact' });

  // Status filter
  if (status !== 'all') {
    query = query.eq('status', status);
  }

  // Date range
  const today = getTodayNYRange();
  if (dateRange === 'today') {
    query = query.gte('created_at', today.start).lte('created_at', today.end);
  } else if (dateRange === 'week') {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    query = query.gte('created_at', weekAgo);
  } else if (dateRange === 'month') {
    const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    query = query.gte('created_at', monthAgo);
  }

  // Service filter
  if (service !== 'all') {
    query = query.eq('service_type', service);
  }

  // ZIP filter
  if (zip) {
    query = query.eq('zip', zip);
  }

  // Search: address ILIKE or last 8 of id
  if (search) {
    query = query.or(`address.ilike.%${search}%,id.ilike.%${search}%`);
  }

  query = query
    .order('created_at', { ascending: false })
    .range(offset, offset + limitNum - 1);

  try {
    const { data, error, count } = await query;
    if (error) throw error;

    return res.status(200).json({
      bookings: data ?? [],
      total: count ?? 0,
      page: pageNum,
      limit: limitNum,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
