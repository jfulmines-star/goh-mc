/**
 * api/mc/lib/auth.ts
 * Central auth + rate-limit module for all /api/mc/* routes (V2).
 * Auth: X-MC-Token header checked against MC_API_SECRET env var.
 * Rate limit: 200 req/min per IP via Upstash Redis (fail-open if Redis unavailable).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'crypto';

const RATE_LIMIT_MAX = 200; // requests per window — dashboard makes ~15 concurrent requests per page load
const RATE_LIMIT_WINDOW = 60; // seconds

function getClientIP(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    const ips = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    return ips.split(',')[0].trim();
  }
  return req.socket?.remoteAddress ?? 'unknown';
}

export async function rateLimitCheck(req: VercelRequest, res: VercelResponse): Promise<boolean> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!redisUrl || !redisToken) {
    // Fail-open: no Redis configured
    return true;
  }

  const ip = getClientIP(req);
  const key = `mc_ratelimit:${ip}`;

  try {
    // INCR and EXPIRE atomically using pipeline
    const pipelineRes = await fetch(`${redisUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redisToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, RATE_LIMIT_WINDOW],
      ]),
    });

    if (!pipelineRes.ok) {
      // Redis error — fail-open
      console.warn('[auth] Redis pipeline error:', pipelineRes.status);
      return true;
    }

    const data = await pipelineRes.json() as Array<{ result: number }>;
    const count = data[0]?.result ?? 0;

    if (count > RATE_LIMIT_MAX) {
      res.status(429).json({ error: 'Rate limit exceeded. Max 200 req/min per IP.' });
      return false;
    }

    return true;
  } catch (err) {
    // Network error — fail-open
    console.warn('[auth] Redis unavailable, skipping rate limit:', err instanceof Error ? err.message : err);
    return true;
  }
}

const SESSION_COOKIE = 'goh_mc_session';

function parseCookies(req: VercelRequest): Record<string, string> {
  const raw = req.headers['cookie'] ?? '';
  return Object.fromEntries(
    (Array.isArray(raw) ? raw.join(';') : raw)
      .split(';')
      .map(c => c.trim().split('='))
      .filter(p => p.length === 2)
      .map(([k, v]) => [k.trim(), decodeURIComponent(v.trim())])
  );
}

function verifySessionCookie(token: string, secret: string): boolean {
  try {
    const [b64payload, sig] = token.split('.');
    if (!b64payload || !sig) return false;
    const payload = Buffer.from(b64payload, 'base64').toString('utf8');
    const [status, expiresStr] = payload.split(':');
    if (status !== 'authenticated') return false;
    if (Date.now() > parseInt(expiresStr, 10)) return false;
    const expected = createHmac('sha256', secret).update(payload).digest('hex');
    return sig === expected;
  } catch {
    return false;
  }
}

export async function validateMCToken(req: VercelRequest): Promise<boolean> {
  const sessionSecret = process.env.MC_SESSION_SECRET;
  const apiSecret = process.env.MC_API_SECRET;

  // 1. Check session cookie (PIN-based login)
  if (sessionSecret) {
    const cookies = parseCookies(req);
    const sessionToken = cookies[SESSION_COOKIE];
    if (sessionToken && verifySessionCookie(sessionToken, sessionSecret)) {
      return true;
    }
  }

  // 2. Fallback: x-mc-token header (direct API access, Vapi webhooks, etc.)
  if (apiSecret) {
    const token = req.headers['x-mc-token'];
    if (token) {
      const tokenStr = Array.isArray(token) ? token[0] : token;
      if (tokenStr === apiSecret) return true;
    }
  }

  return false;
}

/**
 * Full auth check: rate limit (async) then token validation.
 * Returns true if request is authorized.
 * On failure, sets appropriate HTTP response and returns false.
 */
export async function requireMCAuth(req: VercelRequest, res: VercelResponse): Promise<boolean> {
  // Rate limit runs first (async, fail-open)
  const withinLimit = await rateLimitCheck(req, res);
  if (!withinLimit) return false; // 429 already sent

  // Token validation
  const valid = await validateMCToken(req);
  if (!valid) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }

  return true;
}
