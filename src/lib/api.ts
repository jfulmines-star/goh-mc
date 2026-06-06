/**
 * Frontend API client for /api/mc/* routes (V2).
 * Auth: X-MC-Token header (set in env VITE_MC_API_SECRET or prompted at runtime).
 * Falls back to cookie-based session for backward compat with PIN flow.
 */

const BASE = '/api/mc';

// Token is set at login time and stored in sessionStorage
let _token: string | null = null;

export function setMCToken(token: string) {
  _token = token;
  sessionStorage.setItem('goh_mc_token', token);
}

export function getMCToken(): string | null {
  if (_token) return _token;
  const stored = sessionStorage.getItem('goh_mc_token');
  if (stored) { _token = stored; return stored; }
  return null;
}

export function clearMCToken() {
  _token = null;
  sessionStorage.removeItem('goh_mc_token');
  sessionStorage.removeItem('goh_mc_authenticated');
}

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(extra ?? {}),
  };
  const token = getMCToken();
  if (token) {
    headers['X-MC-Token'] = token;
  }
  return headers;
}

async function request<T>(path: string, options?: RequestInit & { bustCache?: boolean }): Promise<T> {
  const headers = buildHeaders({
    ...(options?.headers as Record<string, string> ?? {}),
    ...(options?.bustCache ? { 'X-MC-Bust': '1' } : {}),
  });

  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    ...options,
    headers,
  });

  if (res.status === 401) {
    if (path !== '/session-check' && path !== '/auth') {
      clearMCToken();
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

export function getSummary(bustCache?: boolean) {
  return request<{ summary: string; generated_at: string; cached: boolean; cached_at: string }>('/summary', { bustCache });
}

export function refreshSummary() {
  return request<{ summary: string; generated_at: string; cached: boolean; cached_at: string }>('/summary', { bustCache: true });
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
  service?: string;
  cursor?: string;
  limit?: number;
  period?: 'today' | 'month' | 'all';
}

export function getBookings(params: BookingsParams = {}) {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.service) qs.set('service', params.service);
  if (params.cursor) qs.set('cursor', params.cursor);
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.period) qs.set('period', params.period);
  return request<{
    bookings: import('../types/mc').Booking[];
    total: number;
    nextCursor: string | null;
    limit: number;
    totals?: { count: number; gmv: number; gohtake: number };
  }>(`/bookings?${qs.toString()}`);
}

export function getIncidents() {
  return request<{ incidents: import('../types/mc').Sev1Incident[] }>('/incidents');
}

export function getBooking(id: string) {
  return request<{ booking: import('../types/mc').Booking }>(`/booking/${id}`);
}

export function getAlerts() {
  return request<{
    alerts: import('../types/mc').Alert[];
    incidents: import('../types/mc').Sev1Incident[];
    incidentNextCursor: string | null;
  }>('/alerts');
}

export function getMapPins(bustCache?: boolean) {
  return request<{
    residents: Array<{ id: string; first_name: string | null; lat: number; lng: number; created_at: string }>;
    providers: Array<{ id: string; first_name: string | null; lat: number; lng: number; created_at: string; status?: string }>;
    activeJobs: Array<{ provider_id: string; address: string; service_type: string; status: string }>;
    capped: { residents: boolean; providers: boolean };
    cached_at: string;
  }>('/map-pins', { bustCache });
}

export async function getRevenue(period: 'day' | 'week' | 'month' = 'week', bustCache?: boolean) {
  const env = await request<{ data: import('../types/mc').RevenueData; cached?: boolean }>(`/revenue?period=${period}`, { bustCache });
  return env.data;
}

export function getScout(bustCache?: boolean) {
  return request<import('../types/mc').ScoutData>('/scout', { bustCache });
}

export function getScoutCallThemes(callId: string) {
  return request<{ themes: string | null; transcript?: string }>(`/scout?callId=${encodeURIComponent(callId)}`);
}

export async function getAnalytics(bustCache?: boolean) {
  const env = await request<{ data: import('../types/mc').AnalyticsData; cached?: boolean }>('/posthog', { bustCache });
  // Some endpoints return unwrapped, handle both
  return (env as unknown as { data?: import('../types/mc').AnalyticsData }).data ?? (env as unknown as import('../types/mc').AnalyticsData);
}

export function getPostHog() {
  return getAnalytics();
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

// ─── New endpoints (GoH MC BI build 2026-06-06) ───────────────────────────────

export function getKitNotice() {
  return request<{
    notice: string;
    generated_at: string;
    model: string;
    source: string;
    cached: boolean;
    cacheAgeSeconds: number | null;
  }>('/kit-notice');
}

export function regenerateKitNotice() {
  return request<{
    notice: string;
    generated_at: string;
    model: string;
    source: string;
    cached: boolean;
  }>('/kit-notice/regenerate', { method: 'POST' });
}

export function getGrowthData(bustCache?: boolean) {
  return request<{
    period: string;
    dateRange: { from: string; to: string };
    residents: {
      cumulative: Array<{ date: string; count: number }>;
      total: number;
      totalIncludingTest: number;
    };
    providers: {
      cumulative: Array<{ date: string; count: number }>;
      registered: number;
      active30d: number;
      utilizationRate: number;
    };
    supplyDemandRatio: Array<{ date: string; residents: number; activeProviders: number; ratio: number | null }>;
    targetRatioBand: { low: number; high: number };
    weeklyRevenue: Array<{ weekStart: string; gmv: number; take: number; bookingCount: number }>;
    metrics: {
      repeatBookingRate: {
        residentsWithAnyBooking: number;
        residentsWithRepeatBooking: number;
        showRate: boolean;
        fraction: string;
      };
      providerResponseTime: {
        avgMinutes: number | null;
        sampleN: number;
        target: number;
      };
      residentsGoneQuiet: { count: number; ids: string[] };
    };
    cached: boolean;
    cacheAgeSeconds: number | null;
  }>('/growth', { bustCache });
}

export function getPhotos(params?: { page?: number; service?: string; featured?: boolean; bustCache?: boolean }) {
  const p = params ?? {};
  const qs = new URLSearchParams();
  if (p.page) qs.set('page', String(p.page));
  if (p.service) qs.set('service', p.service);
  if (p.featured) qs.set('featured', 'true');
  return request<{
    data: {
      photos: Array<{
        bookingId: string; address: string; city: string; state: string;
        serviceType: string; chargedAt: string; yardSize: string; price: number;
        beforeUrl: string | null; afterUrl: string | null;
        featured: boolean; hidden: boolean;
      }>;
      pagination: { page: number; pageSize: number; totalCount: number; hasMore: boolean };
      availableServiceTypes: string[];
      filters: { service: string; featured: boolean };
    };
    cached: boolean; cacheAgeSeconds: number | null;
  }>(`/photos${qs.toString() ? '?' + qs.toString() : ''}`, { bustCache: p.bustCache });
}

export function featurePhoto(bookingId: string, featured: boolean) {
  return request<{ ok: boolean; bookingId: string; featured: boolean; action: string }>('/photos/feature', {
    method: 'POST',
    body: JSON.stringify({ bookingId, featured }),
  });
}

export function hidePhoto(bookingId: string, hidden: boolean) {
  return request<{ ok: boolean; bookingId: string; hidden: boolean; action: string }>('/photos/hide', {
    method: 'POST',
    body: JSON.stringify({ bookingId, hidden }),
  });
}

// Re-export request for internal use by components
export { request };
