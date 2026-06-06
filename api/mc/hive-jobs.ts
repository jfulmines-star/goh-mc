/**
 * api/mc/hive-jobs.ts — Stub endpoint for Agentic Hive job tracking.
 * Auth: X-MC-Token (V2).
 * Returns current seed jobs — real Kit job tracking comes later.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';

interface HiveJob {
  id: string;
  name: string;
  specialist: string;
  status: 'queued' | 'critic' | 'approved' | 'running' | 'verifying' | 'done' | 'failed';
  startedAt?: string;
  completedAt?: string;
  criticVerdict?: 'APPROVE' | 'REVISE' | 'REJECT';
}

const SEED_JOBS: HiveJob[] = [
  { id: '1', name: 'MC v2 Dashboard', specialist: 'goh-mc', status: 'running', startedAt: new Date().toISOString(), criticVerdict: 'APPROVE' },
  { id: '2', name: 'P0-005 Gamertag Audit', specialist: 'goh-frontend', status: 'done', completedAt: new Date(Date.now() - 3600000).toISOString(), criticVerdict: 'APPROVE' },
  { id: '3', name: 'P0-006 API Auth Audit', specialist: 'goh-frontend', status: 'done', completedAt: new Date(Date.now() - 7200000).toISOString(), criticVerdict: 'APPROVE' },
  { id: '4', name: 'iOS Sprint 3 — TestFlight', specialist: 'goh-native', status: 'queued' },
  { id: '5', name: 'Scout Push Notifications', specialist: 'goh-native', status: 'queued' },
];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  return res.status(200).json({ jobs: SEED_JOBS });
}
