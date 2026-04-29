/**
 * Shared session auth helper for all /api/mc/* routes.
 * Call requireAuth(req, res) at the top of each handler.
 * Returns true if authenticated, false if already responded with 401.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'crypto';

const SESSION_COOKIE = 'goh_mc_session';

function signPayload(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

function parseCookies(cookieHeader: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  cookieHeader.split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    cookies[key] = decodeURIComponent(val);
  });
  return cookies;
}

export function requireAuth(req: VercelRequest, res: VercelResponse): boolean {
  const secret = process.env.MC_SESSION_SECRET;
  if (!secret) {
    res.status(500).json({ error: 'Auth not configured' });
    return false;
  }

  const cookieHeader = req.headers['cookie'];
  if (!cookieHeader) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }

  const cookies = parseCookies(cookieHeader);
  const token = cookies[SESSION_COOKIE];
  if (!token) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }

  const lastDot = token.lastIndexOf('.');
  if (lastDot === -1) {
    res.status(401).json({ error: 'Invalid session' });
    return false;
  }

  const b64 = token.substring(0, lastDot);
  const sig = token.substring(lastDot + 1);

  let payload: string;
  try {
    payload = Buffer.from(b64, 'base64').toString('utf8');
  } catch {
    res.status(401).json({ error: 'Invalid session' });
    return false;
  }

  const expected = signPayload(payload, secret);
  if (expected !== sig) {
    res.status(401).json({ error: 'Invalid session' });
    return false;
  }

  const parts = payload.split(':');
  if (parts.length !== 2 || parts[0] !== 'authenticated') {
    res.status(401).json({ error: 'Invalid session' });
    return false;
  }

  const expires = parseInt(parts[1], 10);
  if (isNaN(expires) || Date.now() > expires) {
    res.status(401).json({ error: 'Session expired' });
    return false;
  }

  return true;
}
