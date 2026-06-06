/**
 * api/mc/growth.ts — Residents + providers + revenue 90-day growth data.
 * Auth: X-MC-Token (V2). Cache TTL: 1 hour (TTL.GROWTH).
 * Key metrics: cumulative residents/providers per day, supply/demand ratio, revenue per week.
 * 
 * Rule: price column = DOLLARS (confirmed). No cents conversion.
 * Rule: Providers Active(30d) = accepted ≥1 job in last 30 days.
 * Rule: Filter test emails from residents count.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';
import { withCache, cacheKey, TTL } from '../_lib/redis-cache.js';

if (!process.env.SUPABASE_SERVICE_KEY) throw new Error('MISSING SERVICE KEY');

const TEST_EMAIL_PATTERNS = ['gameofhomes.app', 'test', 'uat', 'reviewer', 'example.com'];

function isTestEmail(email: string | null): boolean {
  if (!email) return false;
  const lower = email.toLowerCase();
  return TEST_EMAIL_PATTERNS.some(p => lower.includes(p));
}

function generateDateRange(daysBack: number): string[] {
  const dates: string[] = [];
  for (let i = daysBack; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    dates.push(d.toISOString().split('T')[0]);
  }
  return dates;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  const bustCache = req.headers['x-mc-bust'] === '1';
  const days = 90; // always fetch 90d; client slices to 30d or 90d

  try {
    const envelope = await withCache(
      cacheKey('growth', '90d'),
      TTL.GROWTH,
      async () => {
        const supabase = createClient(
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_KEY!
        );

        const ninetyDaysAgo = new Date();
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - days);
        ninetyDaysAgo.setHours(0, 0, 0, 0);

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const [residentsRes, providersRes, bookingsRes, activeProvidersRes] = await Promise.all([
          // All residents (including created_at for growth curve)
          supabase
            .from('resident_profiles')
            .select('id, email, created_at')
            .order('created_at', { ascending: true }),

          // All providers with created_at
          supabase
            .from('provider_profiles')
            .select('id, created_at')
            .order('created_at', { ascending: true }),

          // Completed bookings for revenue + repeat booking rate
          supabase
            .from('bookings')
            .select('id, resident_id, provider_id, price, charged_at, service_type:service, created_at, accepted_at')
            .eq('status', 'completed')
            .not('charged_at', 'is', null)
            .order('charged_at', { ascending: true }),

          // Providers active in last 30 days (accepted ≥1 job)
          supabase
            .from('bookings')
            .select('provider_id')
            .gte('accepted_at', thirtyDaysAgo.toISOString())
            .not('provider_id', 'is', null),
        ]);

        // Real residents (filter test emails)
        const allResidents = (residentsRes.data ?? []) as Array<{ id: string; email: string | null; created_at: string }>;
        const realResidents = allResidents.filter(r => !isTestEmail(r.email));

        const allProviders = (providersRes.data ?? []) as Array<{ id: string; created_at: string }>;
        const allBookings = (bookingsRes.data ?? []) as Array<{
          id: string; resident_id: string; provider_id: string;
          price: number; charged_at: string; service_type: string; created_at: string; accepted_at: string | null;
        }>;

        // Active providers (30d) — unique provider IDs
        const activeProviderIds = new Set(
          (activeProvidersRes.data ?? []).map((b: { provider_id: string }) => b.provider_id)
        );
        const activeProviders30d = activeProviderIds.size;
        const registeredProviders = allProviders.length;

        // Build daily cumulative arrays
        const dateRange = generateDateRange(days);

        // Resident cumulative per day
        const residentCumulative = dateRange.map(dateStr => {
          const count = realResidents.filter(r => r.created_at.split('T')[0] <= dateStr).length;
          return { date: dateStr, count };
        });

        // Provider cumulative per day
        const providerCumulative = dateRange.map(dateStr => {
          const count = allProviders.filter(p => p.created_at.split('T')[0] <= dateStr).length;
          return { date: dateStr, count };
        });

        // Supply/Demand ratio per week (residents_cumulative / active_providers_30d)
        // Compute weekly snapshots for the 90d range
        const supplyDemandRatio = dateRange
          .filter((_, i) => i % 7 === 0 || i === dateRange.length - 1) // weekly snapshots
          .map(dateStr => {
            const resCount = realResidents.filter(r => r.created_at.split('T')[0] <= dateStr).length;
            // For historical ratio, use same active_providers_30d as proxy (best we have)
            const ratio = activeProviders30d > 0 ? Math.round((resCount / activeProviders30d) * 10) / 10 : null;
            return { date: dateStr, residents: resCount, activeProviders: activeProviders30d, ratio };
          });

        // Revenue per week (90d) — price = DOLLARS
        const weeklyRevenue: Array<{ weekStart: string; gmv: number; take: number; bookingCount: number }> = [];
        const commissionRate = parseFloat(process.env.GOH_COMMISSION_RATE ?? '0.15');

        for (let w = 12; w >= 0; w--) {
          const weekEnd = new Date();
          weekEnd.setDate(weekEnd.getDate() - w * 7);
          weekEnd.setHours(23, 59, 59, 999);
          const weekStart = new Date(weekEnd.getTime() - 6 * 24 * 60 * 60 * 1000);
          weekStart.setHours(0, 0, 0, 0);

          const weekBookings = allBookings.filter(b => {
            const ca = new Date(b.charged_at);
            return ca >= weekStart && ca <= weekEnd;
          });

          const gmv = weekBookings.reduce((s, b) => s + (b.price ?? 0), 0);
          weeklyRevenue.push({
            weekStart: weekStart.toISOString().split('T')[0],
            gmv: Math.round(gmv * 100) / 100,
            take: Math.round(gmv * commissionRate * 100) / 100,
            bookingCount: weekBookings.length,
          });
        }

        // Repeat booking rate
        const residentBookingCounts = new Map<string, number>();
        for (const b of allBookings) {
          residentBookingCounts.set(b.resident_id, (residentBookingCounts.get(b.resident_id) ?? 0) + 1);
        }
        const residentsWithAnyBooking = residentBookingCounts.size;
        const residentsWithRepeatBooking = [...residentBookingCounts.values()].filter(c => c > 1).length;

        // Provider response time (accepted_at - created_at in minutes)
        const responseTimes = allBookings
          .filter(b => b.accepted_at)
          .map(b => {
            const created = new Date(b.created_at).getTime();
            const accepted = new Date(b.accepted_at!).getTime();
            return Math.round((accepted - created) / 60000);
          })
          .filter(m => m >= 0 && m < 1440); // filter out data errors (>24h)

        const avgResponseTimeMin = responseTimes.length > 0
          ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
          : null;

        // Residents gone quiet (booked once >30 days ago, no future booking)
        const now = new Date();
        const residentsGoneQuiet: string[] = [];
        for (const [resId, count] of residentBookingCounts.entries()) {
          if (count >= 1) {
            const lastBooking = allBookings
              .filter(b => b.resident_id === resId)
              .sort((a, b) => new Date(b.charged_at).getTime() - new Date(a.charged_at).getTime())[0];
            if (lastBooking) {
              const daysSinceLastBooking = (now.getTime() - new Date(lastBooking.charged_at).getTime()) / (1000 * 60 * 60 * 24);
              if (daysSinceLastBooking > 30) {
                residentsGoneQuiet.push(resId);
              }
            }
          }
        }

        return {
          period: '90d',
          dateRange: { from: ninetyDaysAgo.toISOString().split('T')[0], to: new Date().toISOString().split('T')[0] },
          residents: {
            cumulative: residentCumulative,
            total: realResidents.length,
            totalIncludingTest: allResidents.length,
          },
          providers: {
            cumulative: providerCumulative,
            registered: registeredProviders,
            active30d: activeProviders30d,
            utilizationRate: registeredProviders > 0 ? Math.round((activeProviders30d / registeredProviders) * 100) / 100 : 0,
          },
          supplyDemandRatio,
          targetRatioBand: { low: 3, high: 5 }, // 3:1 to 5:1 target
          weeklyRevenue,
          metrics: {
            repeatBookingRate: {
              residentsWithAnyBooking,
              residentsWithRepeatBooking,
              // suppress % until N>=2 repeat bookings
              showRate: residentsWithRepeatBooking >= 2,
              fraction: `${residentsWithRepeatBooking} of ${residentsWithAnyBooking}`,
            },
            providerResponseTime: {
              avgMinutes: avgResponseTimeMin,
              sampleN: responseTimes.length,
              target: 30, // <30 min target
            },
            residentsGoneQuiet: {
              count: residentsGoneQuiet.length,
              ids: residentsGoneQuiet,
            },
          },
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
