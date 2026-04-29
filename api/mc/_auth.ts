import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'crypto';

const SESSION_COOKIE = 'goh_mc_session';

function parseCookies(header: string): Record<string, string> {
  const result: Record<string, string> = {};
  header.split(';').forEach(p => {
    const idx = p.indexOf('=');
    if (idx === -1) return;
    result[p.slice(0, idx).trim()] = decodeURIComponent(p.slice(idx + 1).trim());
  });
  return result;
}

export function requireAuth(req: VercelRequest, res: VercelResponse): boolean {
  const secret = process.env.MC_SESSION_SECRET;
  if (!secret) { res.status(500).json({ error: 'Auth not configured' }); return false; }
  const cookieHeader = req.headers['cookie'];
  if (!cookieHeader) { res.status(401).json({ error: 'Unauthorized' }); return false; }
  const cookies = parseCookies(cookieHeader as string);
  const token = cookies[SESSION_COOKIE];
  if (!token) { res.status(401).json({ error: 'Unauthorized' }); return false; }
  const lastDot = token.lastIndexOf('.');
  if (lastDot === -1) { res.status(401).json({ error: 'Invalid session' }); return false; }
  const b64 = token.substring(0, lastDot), sig = token.substring(lastDot + 1);
  let payload: string;
  try { payload = Buffer.from(b64, 'base64').toString('utf8'); } catch { res.status(401).json({ error: 'Invalid session' }); return false; }
  const expected = createHmac('sha256', secret).update(payload).digest('hex');
  if (expected !== sig) { res.status(401).json({ error: 'Invalid session' }); return false; }
  const parts = payload.split(':');
  if (parts.length !== 2 || parts[0] !== 'authenticated') { res.status(401).json({ error: 'Invalid session' }); return false; }
  const expires = parseInt(parts[1], 10);
  if (isNaN(expires) || Date.now() > expires) { res.status(401).json({ error: 'Session expired' }); return false; }
  return true;
}
