import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'crypto';

const SESSION_COOKIE = 'goh_mc_session';

function parseCookies(cookieHeader: string): Record<string, string> {
  const result: Record<string, string> = {};
  cookieHeader.split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    result[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  });
  return result;
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  const secret = process.env.MC_SESSION_SECRET;
  if (!secret) return res.status(500).json({ error: 'no secret' });

  const cookieHeader = req.headers['cookie'];
  if (!cookieHeader) return res.status(401).json({ error: 'no cookie header' });

  const cookies = parseCookies(cookieHeader);
  const token = cookies[SESSION_COOKIE];
  if (!token) return res.status(401).json({ error: 'no token in cookies', available: Object.keys(cookies) });

  const lastDot = token.lastIndexOf('.');
  if (lastDot === -1) return res.status(401).json({ error: 'malformed token' });

  const b64 = token.substring(0, lastDot);
  const sig = token.substring(lastDot + 1);

  let payload: string;
  try { payload = Buffer.from(b64, 'base64').toString('utf8'); }
  catch { return res.status(401).json({ error: 'decode failed' }); }

  const expected = createHmac('sha256', secret).update(payload).digest('hex');
  if (expected !== sig) return res.status(401).json({ error: 'sig mismatch' });

  res.json({ ok: true, payload });
}
