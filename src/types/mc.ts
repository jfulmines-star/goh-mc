// Shared MC type definitions (V2)

export interface CommandStripData {
  residents: number;
  providers: number;
  providersOnboarded: number;
  bookingsToday: number;
  gmvToday: number;
  takeToday: number;
  activeJobs: number;
  unmatched: number;
  gmvAllTime?: number;
  gohTakeAllTime?: number;
}

export interface Booking {
  id: string;
  created_at: string;
  updated_at?: string;
  address: string;
  zip?: string;
  service_type: string;
  price: number | null;
  total_amount?: number | null;
  status: BookingStatus;
  provider_id: string | null;
  charged_at: string | null;
  approved_at: string | null;
  cancelled_at?: string | null;
  before_photo_url?: string | null;
  after_photo_url?: string | null;
  before_photo_taken_at?: string | null;
  after_photo_taken_at?: string | null;
  before_lat?: number | null;
  before_lng?: number | null;
  after_lat?: number | null;
  after_lng?: number | null;
  after_photo_geo_flagged?: boolean | null;
  stripe_payment_intent_id?: string | null;
  dispute_reason?: string | null;
  bloom_sent_at?: string | null;
  provider_profiles?: { gamertag: string } | null;
  resident_profiles?: { first_name: string; last_name?: string } | null;
}

export type BookingStatus =
  | 'pending'
  | 'accepted'
  | 'in_progress'
  | 'pending_approval'
  | 'completed'
  | 'disputed'
  | 'cancelled';

export interface Alert {
  id: string;
  type: AlertType;
  severity: 'critical' | 'warning' | 'info';
  message: string;
  ref_id: string;
  created_at: string;
}

export interface Sev1Incident {
  id: string;
  detected_at: string;
  resolved_at: string | null;
  description: string;
  actions_taken: string | null;
  created_by: string;
  created_at: string;
}

export type AlertType =
  | 'unmatched_critical'
  | 'unmatched_warning'
  | 'payment_failed'
  | 'geo_flag'
  | 'dispute'
  | 'provider_not_onboarded'
  | 'new_resident'
  | 'new_provider'
  | 'sev1'
  | 'sev2'
  | 'sev3'
  | 'sev4'
  | 'sev5';

export type Lens = 'now' | 'today' | 'trend';

export type Tab =
  | 'pulse'
  | 'bookings'
  | 'revenue'
  | 'scout'
  | 'analytics'
  | 'bloom'
  | 'alerts';

// Revenue types
export interface RevenueBucket {
  label: string;
  total_revenue: number;
  goh_margin: number;
  lawn_cut_revenue: number;
  landscaping_revenue: number;
  booking_count: number;
}

export interface RevenueData {
  period: 'day' | 'week' | 'month';
  buckets: RevenueBucket[];
  summary: {
    total_revenue_all_time: number;
    total_payouts_all_time: number;
    total_goh_margin_all_time: number;
    commission_rate: number | null;
    commission_rate_warning: boolean;
  };
  revenue_source: string;
  cached_at: string;
}

// Scout types
export interface ScoutCall {
  id: string;
  startedAt?: string;
  endedAt?: string;
  durationSeconds?: number;
  status?: string;
  endedReason?: string;
  summary?: string;
  hasTranscript: boolean;
}

export interface ScoutData {
  calls: ScoutCall[];
  stats: {
    total_calls: number;
    avg_duration_seconds: number | null;
    calls_by_day: Array<{ date: string; count: number }>;
  };
  cached_at: string;
}

// Analytics types
export interface AnalyticsData {
  available: boolean;
  message?: string;
  projectId?: string;
  dau?: number;
  wau?: number;
  mau?: number;
  webSessions?: number;
  appSessions?: number;
  webVsApp?: { web: number; app: number };
  eventCounts?: Record<string, number>;
  funnel?: Array<{ step: string; count: number; conversionPct: number }>;
  topPages?: Array<{ page: string; views: number }>;
  dateRange?: { from: string; to: string };
  cached_at?: string;
}
