-- Migration: Add accepted_at column to bookings (conditional — check first)
-- Applied: 2026-06-06
-- Purpose: Track time from booking posted to provider accepted — key for Provider Response Time metric

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS accepted_at timestamptz;

-- Index for response time queries
CREATE INDEX IF NOT EXISTS idx_bookings_accepted_at ON bookings(accepted_at) WHERE accepted_at IS NOT NULL;
