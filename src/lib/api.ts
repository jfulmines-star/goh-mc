/**
 * Frontend API client for /api/mc/* routes.
 * All requests go server-side; cookie is sent automatically.
 */

const BASE = '/api/mc';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });

  if (res.status === 401) {
    // Only force-reload to PIN screen if we're already authenticated
    // (i.e. not during the initial session-check)
    if (path !== '/session-check' && path !== '/auth') {
      sessionStorage.removeItem('goh_mc_authenticated');
      window.location.reload();
    }
    throw new Error('Unauthorized');
  }

  const data = await res.json() as T;

  if (!res.ok) {
    const err = data as { error?: string };
    throw new Error(err.error ?? `HTTP ${res.status}`);
  }

  return data;
}

export function checkSession(): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/session-check');
}

export function login(pin: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/auth', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
}

export function getCommandStrip() {
  return request<import('../types/mc').CommandStripData>('/command-strip');
}

export function getSummary() {
  return request<{ summary: string; generated_at: string; cached: boolean }>('/summary');
}

export function refreshSummary() {
  return request<{ summary: string; generated_at: string; cached: boolean }>('/summary/refresh', {
    method: 'POST',
  });
}

export function getActiveJobs() {
  return request<{ jobs: import('../types/mc').Booking[] }>('/active-jobs');
}

export function getCompletedToday() {
  return request<{ completed: import('../types/mc').Booking[] }>('/completed-today');
}

export function getEventStream() {
  return request<{
    events: Array<{ time: string; timestamp: string; message: string; booking_id: string; type: string }>;
    newResidents: Array<{ id: string; first_name: string | null; zip: string | null; created_at: string; stripe_customer_id?: string | null }>;
    newProviders: Array<{ id: string; gamertag: string | null; zip: string | null; stripe_onboarded: boolean; created_at: string }>;
  }>('/event-stream');
}

export function getTrend() {
  return request<{
    days: Array<{
      date: string;
      bookings: number;
      gmv: number;
      take: number;
      matchRate: number;
      completionRate: number;
      newSignups: number;
      cancelled: number;
      disputed: number;
    }>;
    summary: {
      mtdGmv: number;
      mtdTake: number;
      avgTimeToMatch: null | number;
      cancelRate: number;
      disputeRate: number;
    };
  }>('/trend');
}

export interface BookingsParams {
  status?: string;
  dateRange?: string;
  service?: string;
  zip?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export function getBookings(params: BookingsParams = {}) {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.dateRange) qs.set('dateRange', params.dateRange);
  if (params.service) qs.set('service', params.service);
  if (params.zip) qs.set('zip', params.zip);
  if (params.search) qs.set('search', params.search);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  return request<{
    bookings: import('../types/mc').Booking[];
    total: number;
    page: number;
    limit: number;
  }>(`/bookings?${qs.toString()}`);
}

export function getBooking(id: string) {
  return request<{ booking: import('../types/mc').Booking }>(`/booking/${id}`);
}

export function getAlerts() {
  return request<{ alerts: import('../types/mc').Alert[] }>('/alerts');
}

export function getPostHog() {
  return request<{
    available: boolean;
    message?: string;
    projectId?: number;
    projectName?: string;
    today?: { sessions: number; uniqueUsers: number };
    eventCounts?: Record<string, number>;
    funnel?: Array<{ step: string; count: number; conversionPct: number }>;
    retentionNote?: string;
  }>('/posthog');
}

export function getBloom() {
  return request<{
    bookings: import('../types/mc').Booking[];
    bloomSentThisWeek: number;
    bloomColumnExists: boolean;
    note?: string;
  }>('/bloom');
}

export function sendBloom(bookingId: string) {
  return request<{ ok: boolean; message: string }>('/bloom/send', {
    method: 'POST',
    body: JSON.stringify({ bookingId }),
  });
}
