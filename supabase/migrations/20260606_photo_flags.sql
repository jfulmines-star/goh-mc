-- Migration: photo_featured + photo_hidden columns on bookings
-- Applied: 2026-06-06
-- Rollback: ALTER TABLE bookings DROP COLUMN IF EXISTS photo_featured; DROP COLUMN IF EXISTS photo_hidden;

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS photo_featured bool DEFAULT false;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS photo_hidden bool DEFAULT false;
