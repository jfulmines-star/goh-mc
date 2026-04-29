import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'crypto';

const SESSION_COOKIE = 'goh_mc_session';

function checkSession(req: VercelRequest): boolean {
  const secret = process.env.MC_SESSION_SECRET;
  if (!secret) return false;
  const cookieHeader = req.headers['cookie'];
  if (!cookieHeader) return false;
  let token = '';
  cookieHeader.split(';').forEach(p => {
    const idx = p.indexOf('=');
    if (idx === -1) return;
    if (p.slice(0, idx).trim() === SESSION_COOKIE) {
      token = decodeURIComponent(p.slice(idx + 1).trim());
    }
  });
  if (!token) return false;
  const lastDot = token.lastIndexOf('.');
  if (lastDot === -1) return false;
  const b64 = token.substring(0, lastDot);
  const sig = token.substring(lastDot + 1);
  let payload: string;
  try { payload = Buffer.from(b64, 'base64').toString('utf8'); } catch { return false; }
  const expected = createHmac('sha256', secret).update(payload).digest('hex');
  if (expected !== sig) return false;
  const parts = payload.split(':');
  if (parts.length !== 2 || parts[0] !== 'authenticated') return false;
  const expires = parseInt(parts[1], 10);
  if (isNaN(expires) || Date.now() > expires) return false;
  return true;
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (checkSession(req)) return res.status(200).json({ ok: true });
  return res.status(401).json({ error: 'Unauthorized' });
}
