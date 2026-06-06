-- Migration: Performance indexes for growth queries
-- Applied: 2026-06-06

CREATE INDEX IF NOT EXISTS idx_resident_profiles_created_at ON resident_profiles(created_at);
CREATE INDEX IF NOT EXISTS idx_provider_profiles_created_at ON provider_profiles(created_at);
CREATE INDEX IF NOT EXISTS idx_bookings_charged_at ON bookings(charged_at) WHERE status = 'completed';
