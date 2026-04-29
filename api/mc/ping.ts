import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;
  res.json({ pong: true, time: new Date().toISOString() });
}
