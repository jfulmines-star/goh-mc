import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from '../lib/auth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!await requireMCAuth(req, res)) return;

  // Bloom send endpoint TBD — placeholder
  return res.status(200).json({
    ok: false,
    message: 'Coming soon — Bloom send endpoint TBD',
  });
}
