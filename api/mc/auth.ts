import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'crypto';

const SESSION_COOKIE = 'goh_mc_session';
const COOKIE_MAX_AGE = 60 * 60 * 24; // 24 hours

function signPayload(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

function buildSetCookieHeader(name: string, value: string, opts: { httpOnly: boolean; secure: boolean; sameSite: string; maxAge: number; path: string }): string {
  let header = `${name}=${encodeURIComponent(value)}`;
  if (opts.httpOnly) header += '; HttpOnly';
  if (opts.secure) header += '; Secure';
  header += `; SameSite=${opts.sameSite}`;
  header += `; Max-Age=${opts.maxAge}`;
  header += `; Path=${opts.path}`;
  return header;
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

  const expires = Date.now() + COOKIE_MAX_AGE * 1000;
  const payload = `authenticated:${expires}`;
  const sig = signPayload(payload, secret);
  const token = `${Buffer.from(payload).toString('base64')}.${sig}`;

  const cookieHeader = buildSetCookieHeader(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE,
    path: '/',
  });

  res.setHeader('Set-Cookie', cookieHeader);
  return res.status(200).json({ ok: true });
}
