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


function getTodayNYRange(): { start: string; end: string } {
  const now = new Date();
  const nyStr = now.toLocaleString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  const [m, d, y] = nyStr.split('/');
  const dateStr = `${y}-${m}-${d}`;
  return { start: `${dateStr}T00:00:00`, end: `${dateStr}T23:59:59` };
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', {
    timeZone: 'America/New_York',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).toLowerCase().replace(' ', '');
}

function formatCurrency(n: number | null | undefined): string {
  if (!n) return '';
  if (n % 1 === 0) return `$${n}`;
  return `$${n.toFixed(2)}`;
}

type BookingRow = {
  id: string;
  created_at: string;
  updated_at: string;
  status: string;
  address: string;
  service_type: string;
  price: number | null;
  approved_at: string | null;
  charged_at: string | null;
  cancelled_at: string | null;
  provider_id: string | null;
  provider_profiles: { gamertag: string } | null;
};

type EventEntry = {
  time: string;
  timestamp: string;
  message: string;
  booking_id: string;
  type: string;
};

function buildEvents(bookings: BookingRow[]): EventEntry[] {
  const events: EventEntry[] = [];

  for (const b of bookings) {
    const streetAddr = b.address?.split(',')[0] ?? 'unknown';
    const svc = b.service_type ?? 'service';
    const price = formatCurrency(b.price);
    const provider = (b.provider_profiles as { gamertag?: string } | null)?.gamertag ?? 'unmatched';
    const take = b.price ? formatCurrency(b.price * 0.15) : '';

    // Booking created
    events.push({
      time: formatTime(b.created_at),
      timestamp: b.created_at,
      message: `Booking created — ${streetAddr}, ${svc} ${price}, ${provider !== 'unmatched' ? `provider ${provider}` : 'unmatched'}`,
      booking_id: b.id,
      type: 'created',
    });

    // Completed
    if (b.approved_at) {
      events.push({
        time: formatTime(b.approved_at),
        timestamp: b.approved_at,
        message: `Job completed — ${streetAddr}, ${svc} ${price}, provider ${provider}${take ? `, ${take} take` : ''}`,
        booking_id: b.id,
        type: 'completed',
      });
    }

    // Charged
    if (b.charged_at) {
      events.push({
        time: formatTime(b.charged_at),
        timestamp: b.charged_at,
        message: `Payment charged — ${streetAddr}, ${price}, provider ${provider}`,
        booking_id: b.id,
        type: 'charged',
      });
    }

    // Cancelled
    if (b.cancelled_at) {
      events.push({
        time: formatTime(b.cancelled_at),
        timestamp: b.cancelled_at,
        message: `Booking cancelled — ${streetAddr}, ${svc} ${price}`,
        booking_id: b.id,
        type: 'cancelled',
      });
    }
  }

  // Sort newest first
  events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return events;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  const today = getTodayNYRange();

  try {
    const [bookingsRes, residentsRes, providersRes] = await Promise.all([
      supabase
        .from('bookings')
        .select(`
          id, created_at, updated_at, status, address, service_type, price,
          approved_at, charged_at, cancelled_at, provider_id,
          provider_profiles!bookings_provider_id_fkey(gamertag)
        `)
        .gte('created_at', today.start)
        .lte('created_at', today.end),
      supabase
        .from('resident_profiles')
        .select('id, first_name, zip, created_at, stripe_customer_id')
        .gte('created_at', today.start)
        .lte('created_at', today.end)
        .order('created_at', { ascending: false }),
      supabase
        .from('provider_profiles')
        .select('id, gamertag, zip, stripe_onboarded, created_at')
        .gte('created_at', today.start)
        .lte('created_at', today.end)
        .order('created_at', { ascending: false }),
    ]);

    const events = buildEvents((bookingsRes.data ?? []) as BookingRow[]);

    return res.status(200).json({
      events,
      newResidents: residentsRes.data ?? [],
      newProviders: providersRes.data ?? [],
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
