/**
 * api/mc/posthog.ts — PostHog analytics data.
 * Auth: X-MC-Token (V2). Cache TTL: 15 min.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { withCache, cacheKey, TTL } from '../_lib/redis-cache.js';

const PH_APP_HOST = 'https://app.posthog.com';

async function phGet(path: string, apiKey: string): Promise<unknown> {
  const url = `${PH_APP_HOST}${path}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) throw new Error(`PostHog ${res.status}: ${res.statusText}`);
  return res.json();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  const bustCache = req.headers['x-mc-bust'] === '1';

  const apiKey = process.env.POSTHOG_PERSONAL_API_KEY;
  const projectId = process.env.POSTHOG_PROJECT_ID;

  if (!apiKey || !projectId) {
    return res.status(200).json({ available: false, message: 'PostHog not configured' });
  }

  try {
    const result = await withCache(
      cacheKey('posthog', 'combined'),
      TTL.POSTHOG,
      async () => {
    const today = new Date().toISOString().split('T')[0];
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const eventNames = ['signup_complete', 'booking_created', 'photo_submitted', 'job_completed'];

    const eventCountsResults = await Promise.all(
      eventNames.map(event =>
        phGet(
          `/api/projects/${projectId}/insights/trend/?events=[{"id":"${event}","type":"events"}]&date_from=${today}&date_to=${today}`,
          apiKey
        ).catch(() => null)
      )
    );

    type PhTrendResult = { result?: Array<{ data: number[] }> };

    const eventCounts: Record<string, number> = {};
    eventNames.forEach((name, i) => {
      const data = eventCountsResults[i] as PhTrendResult | null;
      eventCounts[name] = data?.result?.[0]?.data?.reduce((s: number, v: number) => s + v, 0) ?? 0;
    });

    // DAU/WAU/MAU approximations
    let dau = 0, wau = 0, mau = 0;
    try {
      const dauRes = await phGet(
        `/api/projects/${projectId}/insights/trend/?events=[{"id":"$pageview","type":"events"}]&date_from=${today}&date_to=${today}`,
        apiKey
      ) as PhTrendResult;
      dau = dauRes.result?.[0]?.data?.reduce((s: number, v: number) => s + v, 0) ?? 0;

      const wauRes = await phGet(
        `/api/projects/${projectId}/insights/trend/?events=[{"id":"$pageview","type":"events"}]&date_from=${sevenDaysAgo}&date_to=${today}`,
        apiKey
      ) as PhTrendResult;
      wau = wauRes.result?.[0]?.data?.reduce((s: number, v: number) => s + v, 0) ?? 0;
    } catch { /* ignore */ }

    mau = wau; // approximation without 30d breakdown

    const funnel = eventNames.map((step, i) => {
      const count = eventCounts[step] ?? 0;
      const prevCount = i === 0 ? count : (eventCounts[eventNames[i - 1]] ?? count);
      const pct = prevCount > 0 ? Math.round((count / prevCount) * 100) : 0;
      return { step, count, conversionPct: pct };
    });

    // Top pages
    let topPages: Array<{ page: string; views: number }> = [];
    try {
      type PgRes = { result?: Array<{ breakdown_value: string; count: number }> };
      const pagesRes = await phGet(
        `/api/projects/${projectId}/insights/trend/?events=[{"id":"$pageview","type":"events"}]&date_from=${sevenDaysAgo}&date_to=${today}&breakdown=$current_url`,
        apiKey
      ) as PgRes;
      topPages = (pagesRes.result ?? []).slice(0, 5).map(p => ({ page: p.breakdown_value, views: p.count }));
    } catch { /* ignore */ }

    // Web vs App split — breakdown $lib property
    let webVsApp: { web: number; app: number } = { web: 0, app: 0 };
    try {
      type LibRes = { result?: Array<{ breakdown_value: string; data: number[] }> };
      const libRes = await phGet(
        `/api/projects/${projectId}/insights/trend/?events=[{"id":"$pageview","type":"events"}]&date_from=${sevenDaysAgo}&date_to=${today}&breakdown=$lib`,
        apiKey
      ) as LibRes;
      const results = libRes.result ?? [];
      for (const bucket of results) {
        const total = (bucket.data ?? []).reduce((s: number, v: number) => s + v, 0);
        if (bucket.breakdown_value === 'web') {
          webVsApp.web += total;
        } else if (bucket.breakdown_value === 'posthog-react-native') {
          webVsApp.app += total;
        }
      }
    } catch { /* ignore — return zero counts */ }

      return {
        available: true,
        projectId,
        dau,
        wau,
        mau,
        webSessions: webVsApp.web,
        appSessions: webVsApp.app,
        webVsApp,
        eventCounts,
        funnel,
        topPages,
        dateRange: { from: sevenDaysAgo, to: today },
        retentionNote: 'Retention data available after 7+ days of tracking',
        cached_at: new Date().toISOString(),
      };
    },
    { bustCache }
  );
    return res.status(200).json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(200).json({ available: false, message: `PostHog data unavailable — ${msg}` });
  }
}
