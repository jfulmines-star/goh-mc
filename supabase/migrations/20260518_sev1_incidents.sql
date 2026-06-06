-- Migration: sev1_incidents table
-- Created: 2026-05-18
-- Purpose: Track Severity 1 operational incidents for GoH Mission Control Alerts tab.

CREATE TABLE IF NOT EXISTS sev1_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  detected_at TIMESTAMPTZ NOT NULL,
  resolved_at TIMESTAMPTZ,
  description TEXT NOT NULL,
  actions_taken TEXT,
  created_by TEXT DEFAULT 'kit',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sev1_incidents_detected_at ON sev1_incidents (detected_at DESC);
