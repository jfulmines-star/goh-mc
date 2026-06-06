/**
 * api/mc/recent-charges.ts
 * GET /api/mc/recent-charges
 * Returns last 5 succeeded Stripe PIs with resident name lookup.
 * Cache: Redis 60s under mc:v1:recent-charges
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';
import { getSucceededPIs } from '../_lib/stripe-cache.js';
import { withCache, cacheKey, TTL } from '../_lib/redis-cache.js';

interface RecentCharge {
  amount: number;           // dollars
  displayName: string | null;
  timeAgo: string;
  description: string;
}

function formatTimeAgo(createdUnix: number): string {
  const diffMs = Date.now() - createdUnix * 1000;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function formatDisplayName(name: string | null): string | null {
  if (!name) return null;
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return null;
  const first = parts[0];
  const lastInitial = parts.length > 1 ? parts[parts.length - 1][0]?.toUpperCase() : null;
  return lastInitial ? `${first} ${lastInitial}.` : first;
}

async function fetchRecentCharges(): Promise<RecentCharge[]> {
  const pis = await getSucceededPIs();

  // Sort by created desc, take last 5
  const recent = [...pis]
    .sort((a, b) => b.created - a.created)
    .slice(0, 5);

  // Collect booking IDs for batch lookup
  const bookingIds = recent
    .map(pi => pi.bookingId)
    .filter((id): id is string => !!id);

  let residentIdByBookingId: Record<string, string> = {};
  let nameByResidentId: Record<string, string> = {};

  if (bookingIds.length > 0) {
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!,
    );

    // Batch fetch bookings → resident_id
    const { data: bookings } = await supabase
      .from('bookings')
      .select('id, resident_id')
      .in('id', bookingIds);

    if (bookings) {
      for (const b of bookings) {
        if (b.resident_id) residentIdByBookingId[b.id] = b.resident_id;
      }
    }

    const residentIds = Object.values(residentIdByBookingId).filter(Boolean);
    if (residentIds.length > 0) {
      // Batch fetch resident names
      const { data: residents } = await supabase
        .from('resident_profiles')
        .select('id, first_name, last_name')
        .in('id', residentIds);

      if (residents) {
        for (const r of residents) {
          const fullName = [r.first_name, r.last_name].filter(Boolean).join(' ');
          nameByResidentId[r.id] = fullName;
        }
      }
    }
  }

  return recent.map(pi => {
    // Resolve display name
    let displayName: string | null = null;
    if (pi.bookingId) {
      const residentId = residentIdByBookingId[pi.bookingId];
      if (residentId) {
        const fullName = nameByResidentId[residentId];
        displayName = formatDisplayName(fullName ?? null);
      }
    }

    // Description fallback
    let description = pi.description ?? '';
    if (!description && !displayName) description = 'Manual charge';
    if (description.length > 30) description = description.slice(0, 30) + '…';

    return {
      amount: pi.amountDollars,
      displayName,
      timeAgo: formatTimeAgo(pi.created),
      description,
    };
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  try {
    const envelope = await withCache<RecentCharge[]>(
      cacheKey('recent-charges'),
      TTL.LIVE, // 60s
      fetchRecentCharges,
    );

    const data = (envelope as { data?: RecentCharge[] }).data ?? (envelope as unknown as RecentCharge[]);
    return res.status(200).json({
      charges: Array.isArray(data) ? data : [],
      cached: (envelope as { cached?: boolean }).cached ?? false,
    });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
}
