// Shared MC type definitions

export interface CommandStripData {
  residents: number;
  providers: number;
  providersOnboarded: number;
  bookingsToday: number;
  gmvToday: number;
  takeToday: number;
  activeJobs: number;
  unmatched: number;
}

export interface Booking {
  id: string;
  created_at: string;
  updated_at?: string;
  address: string;
  zip?: string;
  service_type: string;
  price: number | null;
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

export type AlertType =
  | 'unmatched_critical'
  | 'unmatched_warning'
  | 'payment_failed'
  | 'geo_flag'
  | 'dispute'
  | 'provider_not_onboarded'
  | 'new_resident'
  | 'new_provider';

export type Lens = 'now' | 'today' | 'trend';

export type Tab =
  | 'pulse'
  | 'bookings'
  | 'alerts'
  | 'posthog'
  | 'bloom'
  | 'glossary'
  | 'scout'
  | 'providers'
  | 'residents';
