import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'crypto';
import { createClient } from '@supabase/supabase-js';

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


type AlertSeverity = 'critical' | 'warning' | 'info';
type AlertType = 'unmatched_critical' | 'unmatched_warning' | 'payment_failed' | 'geo_flag' | 'dispute' | 'provider_not_onboarded' | 'new_resident' | 'new_provider';

interface Alert {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  ref_id: string;
  created_at: string;
}

function relativeTime(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

type BookingRow = {
  id: string;
  created_at: string;
  updated_at: string | null;
  status: string;
  address: string | null;
  after_photo_geo_flagged: boolean | null;
  charged_at: string | null;
};

type ProviderRow = {
  id: string;
  gamertag: string | null;
  stripe_onboarded: boolean;
  created_at: string;
  completed_jobs?: number | null;
};

type ResidentRow = {
  id: string;
  first_name: string | null;
  created_at: string;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  const now = new Date();
  const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const thirtyMinAgo = new Date(now.getTime() - 30 * 60 * 1000).toISOString();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

  try {
    const [
      criticalUnmatchedRes,
      warningUnmatchedRes,
      pendingApprovalStuckRes,
      geoFlaggedRes,
      disputedRes,
      providerNotOnboardedRes,
      newResidentsRes,
      newProvidersRes,
    ] = await Promise.all([
      // Critical: pending > 2hrs
      supabase.from('bookings').select('id, created_at, address, status')
        .eq('status', 'pending')
        .lt('created_at', twoHoursAgo),
      // Warning: pending 1-2hrs
      supabase.from('bookings').select('id, created_at, address, status')
        .eq('status', 'pending')
        .lt('created_at', oneHourAgo)
        .gte('created_at', twoHoursAgo),
      // Critical: pending_approval stuck >30min with no charge
      supabase.from('bookings').select('id, created_at, updated_at, status, address, charged_at')
        .eq('status', 'pending_approval')
        .is('charged_at', null)
        .lt('updated_at', thirtyMinAgo),
      // Warning: geo flagged
      supabase.from('bookings').select('id, created_at, address, after_photo_geo_flagged, status')
        .eq('after_photo_geo_flagged', true)
        .not('status', 'in', '(cancelled)'),
      // Warning: disputed
      supabase.from('bookings').select('id, created_at, address, status')
        .eq('status', 'disputed'),
      // Warning: provider not onboarded with completed jobs
      supabase.from('provider_profiles').select('id, gamertag, stripe_onboarded, created_at, completed_jobs')
        .eq('stripe_onboarded', false)
        .gt('completed_jobs', 0),
      // Info: new residents
      supabase.from('resident_profiles').select('id, first_name, created_at')
        .gte('created_at', oneDayAgo),
      // Info: new providers
      supabase.from('provider_profiles').select('id, gamertag, created_at')
        .gte('created_at', oneDayAgo),
    ]);

    const alerts: Alert[] = [];

    // Critical unmatched
    for (const b of (criticalUnmatchedRes.data ?? []) as BookingRow[]) {
      const street = b.address?.split(',')[0] ?? 'unknown';
      alerts.push({
        id: `unmatched_critical_${b.id}`,
        type: 'unmatched_critical',
        severity: 'critical',
        message: `🔴 Unmatched >2hrs — ${street} (${relativeTime(b.created_at)})`,
        ref_id: b.id,
        created_at: b.created_at,
      });
    }

    // Warning unmatched
    for (const b of (warningUnmatchedRes.data ?? []) as BookingRow[]) {
      const street = b.address?.split(',')[0] ?? 'unknown';
      alerts.push({
        id: `unmatched_warning_${b.id}`,
        type: 'unmatched_warning',
        severity: 'warning',
        message: `🟡 Unmatched >1hr — ${street} (${relativeTime(b.created_at)})`,
        ref_id: b.id,
        created_at: b.created_at,
      });
    }

    // Payment stuck: pending_approval + no charge + >30min
    // Note: using updated_at as proxy for when status changed; payment_status column may not exist
    for (const b of (pendingApprovalStuckRes.data ?? []) as BookingRow[]) {
      const street = b.address?.split(',')[0] ?? 'unknown';
      alerts.push({
        id: `payment_failed_${b.id}`,
        type: 'payment_failed',
        severity: 'critical',
        message: `🔴 Charge not fired — ${street} in pending_approval >${30}min with no charged_at`,
        ref_id: b.id,
        created_at: b.created_at,
      });
    }

    // Geo flagged
    for (const b of (geoFlaggedRes.data ?? []) as BookingRow[]) {
      const street = b.address?.split(',')[0] ?? 'unknown';
      alerts.push({
        id: `geo_flag_${b.id}`,
        type: 'geo_flag',
        severity: 'warning',
        message: `🟡 Geo flag — after-photo taken >150m from job at ${street}`,
        ref_id: b.id,
        created_at: b.created_at,
      });
    }

    // Disputed
    for (const b of (disputedRes.data ?? []) as BookingRow[]) {
      const street = b.address?.split(',')[0] ?? 'unknown';
      alerts.push({
        id: `dispute_${b.id}`,
        type: 'dispute',
        severity: 'warning',
        message: `🟡 Disputed booking — ${street}`,
        ref_id: b.id,
        created_at: b.created_at,
      });
    }

    // Provider not onboarded
    for (const p of (providerNotOnboardedRes.data ?? []) as ProviderRow[]) {
      alerts.push({
        id: `provider_not_onboarded_${p.id}`,
        type: 'provider_not_onboarded',
        severity: 'warning',
        message: `🟡 Provider ${p.gamertag ?? p.id} has completed jobs but Stripe not onboarded`,
        ref_id: p.id,
        created_at: p.created_at,
      });
    }

    // New residents
    for (const r of (newResidentsRes.data ?? []) as ResidentRow[]) {
      alerts.push({
        id: `new_resident_${r.id}`,
        type: 'new_resident',
        severity: 'info',
        message: `⚪ New resident — ${r.first_name ?? 'unknown'} (${relativeTime(r.created_at)})`,
        ref_id: r.id,
        created_at: r.created_at,
      });
    }

    // New providers
    for (const p of (newProvidersRes.data ?? []) as ProviderRow[]) {
      alerts.push({
        id: `new_provider_${p.id}`,
        type: 'new_provider',
        severity: 'info',
        message: `⚪ New provider — ${p.gamertag ?? p.id} (${relativeTime(p.created_at)})`,
        ref_id: p.id,
        created_at: p.created_at,
      });
    }

    // Sort: critical → warning → info, then by created_at desc
    const severityOrder = { critical: 0, warning: 1, info: 2 };
    alerts.sort((a, b) =>
      severityOrder[a.severity] - severityOrder[b.severity] ||
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    return res.status(200).json({ alerts });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
