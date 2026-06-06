/**
 * api/mc/alerts.ts — Operational alerts from bookings + provider state.
 * Auth: X-MC-Token (V2). Includes sev1_incidents keyset pagination.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';

const ISO_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/;
const PAGE_SIZE = 25;

type AlertSeverity = 'critical' | 'warning' | 'info';
type AlertType =
  | 'unmatched_critical' | 'unmatched_warning' | 'payment_failed'
  | 'geo_flag' | 'dispute' | 'provider_not_onboarded'
  | 'new_resident' | 'new_provider';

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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  // Validate incident cursor if provided
  const incidentCursor = (req.query['incidentCursor'] as string) ?? '';
  if (incidentCursor && !ISO_REGEX.test(incidentCursor)) {
    return res.status(400).json({ error: 'Invalid incidentCursor — must be ISO 8601 timestamp' });
  }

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
      criticalUnmatchedRes, warningUnmatchedRes, pendingApprovalStuckRes,
      geoFlaggedRes, disputedRes, providerNotOnboardedRes,
      newResidentsRes, newProvidersRes,
    ] = await Promise.all([
      supabase.from('bookings').select('id, created_at, address, status').eq('status', 'pending').lt('created_at', twoHoursAgo),
      supabase.from('bookings').select('id, created_at, address, status').eq('status', 'pending').lt('created_at', oneHourAgo).gte('created_at', twoHoursAgo),
      supabase.from('bookings').select('id, created_at, updated_at, status, address, charged_at').eq('status', 'pending_approval').is('charged_at', null).lt('updated_at', thirtyMinAgo),
      supabase.from('bookings').select('id, created_at, address, after_photo_geo_flagged, status').eq('after_photo_geo_flagged', true).not('status', 'in', '(cancelled)'),
      supabase.from('bookings').select('id, created_at, address, status').eq('status', 'disputed'),
      supabase.from('provider_profiles').select('id, gamertag, stripe_onboarded, created_at, completed_jobs').eq('stripe_onboarded', false).gt('completed_jobs', 0),
      supabase.from('resident_profiles').select('id, first_name, created_at').gte('created_at', oneDayAgo),
      supabase.from('provider_profiles').select('id, gamertag, created_at').gte('created_at', oneDayAgo),
    ]);

    const alerts: Alert[] = [];

    for (const b of (criticalUnmatchedRes.data ?? []) as Array<{ id: string; created_at: string; address: string | null }>) {
      const street = b.address?.split(',')[0] ?? 'unknown';
      alerts.push({ id: `unmatched_critical_${b.id}`, type: 'unmatched_critical', severity: 'critical', message: `🔴 Unmatched >2hrs — ${street} (${relativeTime(b.created_at)})`, ref_id: b.id, created_at: b.created_at });
    }
    for (const b of (warningUnmatchedRes.data ?? []) as Array<{ id: string; created_at: string; address: string | null }>) {
      const street = b.address?.split(',')[0] ?? 'unknown';
      alerts.push({ id: `unmatched_warning_${b.id}`, type: 'unmatched_warning', severity: 'warning', message: `🟡 Unmatched >1hr — ${street} (${relativeTime(b.created_at)})`, ref_id: b.id, created_at: b.created_at });
    }
    for (const b of (pendingApprovalStuckRes.data ?? []) as Array<{ id: string; created_at: string; address: string | null }>) {
      const street = b.address?.split(',')[0] ?? 'unknown';
      alerts.push({ id: `payment_failed_${b.id}`, type: 'payment_failed', severity: 'critical', message: `🔴 Charge not fired — ${street} in pending_approval >30min with no charged_at`, ref_id: b.id, created_at: b.created_at });
    }
    for (const b of (geoFlaggedRes.data ?? []) as Array<{ id: string; created_at: string; address: string | null }>) {
      const street = b.address?.split(',')[0] ?? 'unknown';
      alerts.push({ id: `geo_flag_${b.id}`, type: 'geo_flag', severity: 'warning', message: `🟡 Geo flag — after-photo taken >150m from job at ${street}`, ref_id: b.id, created_at: b.created_at });
    }
    for (const b of (disputedRes.data ?? []) as Array<{ id: string; created_at: string; address: string | null }>) {
      const street = b.address?.split(',')[0] ?? 'unknown';
      alerts.push({ id: `dispute_${b.id}`, type: 'dispute', severity: 'warning', message: `🟡 Disputed booking — ${street}`, ref_id: b.id, created_at: b.created_at });
    }
    for (const p of (providerNotOnboardedRes.data ?? []) as Array<{ id: string; gamertag: string | null; created_at: string }>) {
      alerts.push({ id: `provider_not_onboarded_${p.id}`, type: 'provider_not_onboarded', severity: 'warning', message: `🟡 Provider ${p.gamertag ?? p.id} has completed jobs but Stripe not onboarded`, ref_id: p.id, created_at: p.created_at });
    }
    for (const r of (newResidentsRes.data ?? []) as Array<{ id: string; first_name: string | null; created_at: string }>) {
      alerts.push({ id: `new_resident_${r.id}`, type: 'new_resident', severity: 'info', message: `⚪ New resident — ${r.first_name ?? 'unknown'} (${relativeTime(r.created_at)})`, ref_id: r.id, created_at: r.created_at });
    }
    for (const p of (newProvidersRes.data ?? []) as Array<{ id: string; gamertag: string | null; created_at: string }>) {
      alerts.push({ id: `new_provider_${p.id}`, type: 'new_provider', severity: 'info', message: `⚪ New provider — ${p.gamertag ?? p.id} (${relativeTime(p.created_at)})`, ref_id: p.id, created_at: p.created_at });
    }

    const severityOrder: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };
    alerts.sort((a, b) =>
      severityOrder[a.severity] - severityOrder[b.severity] ||
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    // Fetch sev1_incidents with keyset pagination
    let incidentsQuery = supabase
      .from('sev1_incidents')
      .select('id, detected_at, resolved_at, description, actions_taken, created_by, created_at')
      .order('detected_at', { ascending: false })
      .limit(PAGE_SIZE);

    if (incidentCursor) {
      incidentsQuery = incidentsQuery.lt('detected_at', incidentCursor);
    }

    const incidentsRes = await incidentsQuery;
    const incidents = incidentsRes.data ?? [];
    const incidentNextCursor = incidents.length === PAGE_SIZE
      ? incidents[incidents.length - 1].detected_at
      : null;

    return res.status(200).json({
      alerts,
      incidents,
      incidentNextCursor,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
