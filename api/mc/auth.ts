import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'crypto';
import { serialize } from 'cookie';

const SESSION_COOKIE = 'goh_mc_session';
const COOKIE_MAX_AGE = 60 * 60 * 24; // 24 hours

function signPayload(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const pin = process.env.MC_PIN;
  const secret = process.env.MC_SESSION_SECRET;

  if (!pin || !secret) {
    return res.status(500).json({ error: 'Auth not configured' });
  }

  const { pin: submitted } = req.body as { pin?: string };
  if (!submitted || submitted !== pin) {
    return res.status(401).json({ error: 'Invalid PIN' });
  }

  // Build signed session token: timestamp.hmac
  const expires = Date.now() + COOKIE_MAX_AGE * 1000;
  const payload = `authenticated:${expires}`;
  const sig = signPayload(payload, secret);
  const token = `${Buffer.from(payload).toString('base64')}.${sig}`;

  const cookie = serialize(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE,
    path: '/',
  });

  res.setHeader('Set-Cookie', cookie);
  return res.status(200).json({ ok: true });
}
