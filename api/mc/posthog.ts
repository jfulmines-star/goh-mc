import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'crypto';

const _SC = 'goh_mc_session';
function _auth(req: import('@vercel/node').VercelRequest, res: import('@vercel/node').VercelResponse): boolean {
  const sec = process.env.MC_SESSION_SECRET;
  if (!sec) { res.status(500).json({ error: 'Not configured' }); return false; }
  const ch = req.headers['cookie'] as string | undefined;
  if (!ch) { res.status(401).json({ error: 'Unauthorized' }); return false; }
  let tok = '';
  ch.split(';').forEach((p: string) => { const i = p.indexOf('='); if (i < 0) return; if (p.slice(0,i).trim() === _SC) tok = decodeURIComponent(p.slice(i+1).trim()); });
  if (!tok) { res.status(401).json({ error: 'Unauthorized' }); return false; }
  const ld = tok.lastIndexOf('.');
  if (ld < 0) { res.status(401).json({ error: 'Bad token' }); return false; }
  let pl: string;
  try { pl = Buffer.from(tok.slice(0,ld), 'base64').toString(); } catch { res.status(401).json({ error: 'Bad token' }); return false; }
  const { createHmac } = require('crypto');
  if (createHmac('sha256', sec).update(pl).digest('hex') !== tok.slice(ld+1)) { res.status(401).json({ error: 'Bad sig' }); return false; }
  const parts = pl.split(':');
  if (parts[0] !== 'authenticated' || isNaN(+parts[1]) || Date.now() > +parts[1]) { res.status(401).json({ error: 'Expired' }); return false; }
  return true;
}


const PH_HOST = 'https://us.i.posthog.com';
const PH_API_KEY = process.env.POSTHOG_API_KEY ?? 'phc_viDvHb8XaEWDnKA3kH8uMgBNC7cakeV7UoHpje5ear3F';

async function phGet(path: string): Promise<unknown> {
  const url = `${PH_HOST}${path}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${PH_API_KEY}`,
    },
  });
  if (!res.ok) throw new Error(`PostHog ${res.status}: ${res.statusText}`);
  return res.json();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;

  try {
    // Fetch project list to get project ID
    const projectsData = await phGet('/api/projects/') as { results?: Array<{ id: number; name: string }> };
    const project = projectsData.results?.[0];

    if (!project) {
      return res.status(200).json({
        available: false,
        message: 'No PostHog projects found',
      });
    }

    const projectId = project.id;

    // Build date range for today
    const today = new Date().toISOString().split('T')[0];
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // Fetch event counts for key events
    const eventNames = ['signup_complete', 'booking_created', 'photo_submitted', 'job_completed'];

    const eventCountsPromises = eventNames.map(event =>
      phGet(`/api/projects/${projectId}/insights/trend/?events=[{"id":"${event}","type":"events"}]&date_from=${today}&date_to=${today}`)
        .catch(() => null)
    );

    // Sessions today
    const sessionsPromise = phGet(
      `/api/projects/${projectId}/insights/trend/?events=[{"id":"$pageview","type":"events"}]&date_from=${today}&date_to=${today}&breakdown=$session_id`
    ).catch(() => null);

    const [eventCountsResults, _sessionsData] = await Promise.all([
      Promise.all(eventCountsPromises),
      sessionsPromise,
    ]);

    type PhTrendResult = {
      result?: Array<{ data: number[]; labels: string[]; count?: number }>;
    };

    const eventCounts: Record<string, number> = {};
    eventNames.forEach((name, i) => {
      const data = eventCountsResults[i] as PhTrendResult | null;
      const count = data?.result?.[0]?.data?.reduce((s: number, v: number) => s + v, 0) ?? 0;
      eventCounts[name] = count;
    });

    // Funnel conversion
    const steps = ['signup_complete', 'booking_created', 'photo_submitted', 'job_completed'];
    const funnel = steps.map((step, i) => {
      const count = eventCounts[step] ?? 0;
      const prevCount = i === 0 ? count : (eventCounts[steps[i - 1]] ?? count);
      const pct = prevCount > 0 ? Math.round((count / prevCount) * 100) : 0;
      return { step, count, conversionPct: pct };
    });

    // Fetch unique users (approximation via insight)
    let uniqueUsers = 0;
    let sessions = 0;
    try {
      const uniqRes = await phGet(
        `/api/projects/${projectId}/insights/trend/?events=[{"id":"$pageview","type":"events"}]&date_from=${today}&date_to=${today}&formula=unique_sessions`
      ) as PhTrendResult;
      uniqueUsers = uniqRes.result?.[0]?.data?.reduce((s: number, v: number) => s + v, 0) ?? 0;
      sessions = uniqueUsers; // close enough without session breakdown
    } catch {
      // ignore
    }

    return res.status(200).json({
      available: true,
      projectId,
      projectName: project.name,
      today: { sessions, uniqueUsers },
      eventCounts,
      funnel,
      retentionNote: 'Retention data available after 7+ days of tracking',
      dateRange: { from: sevenDaysAgo, to: today },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(200).json({
      available: false,
      message: `PostHog data unavailable — ${msg}`,
    });
  }
}
