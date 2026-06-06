import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import { createClient } from '@supabase/supabase-js';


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
  if (!await requireMCAuth(req, res)) return;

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

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const events = buildEvents((bookingsRes.data ?? []) as unknown as BookingRow[]);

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
