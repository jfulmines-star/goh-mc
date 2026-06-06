/**
 * api/mc/photos.ts — Before/after photo grid (paginated, 24 pairs per page).
 * Auth: X-MC-Token (V2). Cache TTL: 5 min.
 * Rule: service_type is filterable. Never hardcoded.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';
import { withCache, cacheKey, TTL } from '../_lib/redis-cache.js';

if (!process.env.SUPABASE_SERVICE_KEY) throw new Error('MISSING SERVICE KEY');

const PAGE_SIZE = 24;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const bustCache = req.headers['x-mc-bust'] === '1';
  const page = Math.max(1, parseInt(String(req.query['page'] ?? '1'), 10));
  const serviceFilter = (req.query['service'] as string) ?? 'all';
  const featuredOnly = req.query['featured'] === 'true';
  const offset = (page - 1) * PAGE_SIZE;

  const photoCacheKey = cacheKey('photos', `p${page}-s${serviceFilter}-f${featuredOnly}`);

  try {
    const envelope = await withCache(
      photoCacheKey,
      TTL.AGGREGATE,
      async () => {
        const supabase = createClient(
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_KEY!
        );

        let query = supabase
          .from('bookings')
          .select([
            'id',
            'address',
            'city',
            'state',
            'service_type:service',
            'charged_at',
            'before_photo_url',
            'after_photo_url',
            'before_photo_urls',
            'after_photo_urls',
            'photo_featured',
            'photo_hidden',
            'yard_size',
            'price',
          ].join(','))
          .eq('status', 'completed')
          .or('before_photo_url.not.is.null,after_photo_url.not.is.null')
          .eq('photo_hidden', false)
          .order('charged_at', { ascending: false })
          .range(offset, offset + PAGE_SIZE - 1);

        if (serviceFilter !== 'all') {
          query = query.eq('service', serviceFilter);
        }

        if (featuredOnly) {
          query = query.eq('photo_featured', true);
        }

        const { data: bookings, error, count } = await query;

        if (error) throw error;

        // Get distinct service types for filter dropdown
        const { data: serviceTypes } = await supabase
          .from('bookings')
          .select('service_type:service')
          .eq('status', 'completed')
          .not('service', 'is', null);

        const distinctServiceTypes = [...new Set(
          (serviceTypes ?? []).map((b: { service_type: string }) => b.service_type).filter(Boolean)
        )].sort();

        return {
          photos: (bookings ?? []).map(b => {
            const booking = b as Record<string, unknown>;
            return {
              bookingId: booking['id'],
              address: booking['address'],
              city: booking['city'],
              state: booking['state'],
              serviceType: booking['service_type'],
              chargedAt: booking['charged_at'],
              yardSize: booking['yard_size'],
              price: booking['price'],
              beforeUrl: booking['before_photo_url'] ?? (booking['before_photo_urls'] as string[] | null)?.[0] ?? null,
              afterUrl: booking['after_photo_url'] ?? (booking['after_photo_urls'] as string[] | null)?.[0] ?? null,
              beforeUrls: booking['before_photo_urls'] ?? null,
              afterUrls: booking['after_photo_urls'] ?? null,
              featured: Boolean(booking['photo_featured']),
              hidden: Boolean(booking['photo_hidden']),
            };
          }),
          pagination: {
            page,
            pageSize: PAGE_SIZE,
            totalCount: count ?? (bookings ?? []).length,
            hasMore: (bookings ?? []).length === PAGE_SIZE,
          },
          availableServiceTypes: distinctServiceTypes,
          filters: { service: serviceFilter, featured: featuredOnly },
          cached_at: new Date().toISOString(),
        };
      },
      { bustCache }
    );

    return res.status(200).json(envelope);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg, data: null, cached: false, cacheAgeSeconds: null });
  }
}
