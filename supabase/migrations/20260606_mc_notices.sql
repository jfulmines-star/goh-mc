-- Migration: mc_notices + mc_photo_audit tables with RLS
-- Applied: 2026-06-06

CREATE TABLE IF NOT EXISTS mc_notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notice_text text NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now(),
  triggered_by text NOT NULL DEFAULT 'scheduled',
  model text NOT NULL DEFAULT 'claude-sonnet-4-6',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE mc_notices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_only" ON mc_notices USING (auth.role() = 'service_role');

CREATE TABLE IF NOT EXISTS mc_photo_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('feature','hide','unfeature','unhide')),
  performed_at timestamptz DEFAULT now()
);
ALTER TABLE mc_photo_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_only" ON mc_photo_audit USING (auth.role() = 'service_role');
CREATE INDEX idx_mc_photo_audit_booking_id ON mc_photo_audit(booking_id);
