/**
 * api/mc/scout.ts — Vapi Scout call analytics + theme synthesis.
 * Auth: X-MC-Token (V2). Call list cache: 5 min. Theme cache: 1 hr.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireMCAuth } from './lib/auth.js';
import Anthropic from '@anthropic-ai/sdk';

const CALL_CACHE_TTL_MS = 5 * 60 * 1000;
const THEME_CACHE_TTL_MS = 60 * 60 * 1000;

let callCache: { data: unknown; expiresAt: number } | null = null;
const themeCache = new Map<string, { themes: string | null; expiresAt: number }>();

interface VapiCall {
  id: string;
  startedAt?: string;
  endedAt?: string;
  durationSeconds?: number;
  transcript?: string;
  status?: string;
  assistantId?: string;
  endedReason?: string;
  summary?: string;
}

async function fetchVapiCalls(apiKey: string, assistantId: string): Promise<VapiCall[]> {
  const calls: VapiCall[] = [];
  let page = 1;
  const limit = 100;

  // Fetch up to 500 calls (5 pages)
  while (page <= 5) {
    const res = await fetch(
      `https://api.vapi.ai/call?assistantId=${encodeURIComponent(assistantId)}&limit=${limit}&page=${page}`,
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      if (res.status === 404 || res.status === 400) break; // no more pages or unsupported
      throw new Error(`Vapi API ${res.status}: ${res.statusText}`);
    }

    const data = await res.json() as VapiCall[] | { results?: VapiCall[] };

    let pageCalls: VapiCall[];
    if (Array.isArray(data)) {
      pageCalls = data;
    } else if (data.results && Array.isArray(data.results)) {
      pageCalls = data.results;
    } else {
      break;
    }

    if (pageCalls.length === 0) break;
    calls.push(...pageCalls);
    if (pageCalls.length < limit) break;
    page++;
  }

  return calls;
}

async function synthesizeThemes(transcript: string): Promise<string | null> {
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const msg = await anthropic.messages.create({
      model: 'claude-3-haiku-20240307',
      max_tokens: 500,
      messages: [
        {
          role: 'user',
          content: `Analyze this voice booking call transcript and extract 3-5 key themes or topics discussed. Be concise.\n\nTranscript:\n${transcript.slice(0, 3000)}`,
        },
      ],
    }, { signal: controller.signal });

    const text = msg.content[0];
    return text.type === 'text' ? text.text : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!await requireMCAuth(req, res)) return;

  const apiKey = process.env.VAPI_PRIVATE_KEY;
  const assistantId = process.env.VAPI_SCOUT_ASSISTANT_ID;

  if (!apiKey) {
    return res.status(500).json({ error: 'VAPI_PRIVATE_KEY not configured' });
  }
  if (!assistantId) {
    return res.status(500).json({ error: 'VAPI_SCOUT_ASSISTANT_ID not configured' });
  }

  const bustCache = req.headers['x-mc-bust'] === '1';
  const callId = (req.query['callId'] as string) ?? '';
  const now = Date.now();

  // If requesting a specific call's themes
  if (callId) {
    const cached = themeCache.get(callId);
    if (!bustCache && cached && now < cached.expiresAt) {
      return res.status(200).json({ themes: cached.themes });
    }

    // Fetch specific call
    try {
      const callRes = await fetch(`https://api.vapi.ai/call/${encodeURIComponent(callId)}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!callRes.ok) {
        return res.status(200).json({ themes: null });
      }
      const call = await callRes.json() as VapiCall;
      const transcript = call.transcript ?? '';

      let themes: string | null = null;
      if (transcript.length > 50) {
        themes = await synthesizeThemes(transcript);
      }

      themeCache.set(callId, { themes, expiresAt: now + THEME_CACHE_TTL_MS });
      return res.status(200).json({ themes, transcript });
    } catch {
      return res.status(200).json({ themes: null });
    }
  }

  // Return call list
  if (!bustCache && callCache && now < callCache.expiresAt) {
    return res.status(200).json(callCache.data);
  }

  try {
    const calls = await fetchVapiCalls(apiKey, assistantId);

    if (calls.length === 0) {
      const emptyData = { calls: [], stats: { total_calls: 0, avg_duration_seconds: null, calls_by_day: [] }, cached_at: new Date().toISOString() };
      callCache = { data: emptyData, expiresAt: now + CALL_CACHE_TTL_MS };
      return res.status(200).json(emptyData);
    }

    // Compute stats
    const totalCalls = calls.length;
    const durationsWithData = calls.filter(c => typeof c.durationSeconds === 'number');
    const avgDuration = durationsWithData.length > 0
      ? Math.round(durationsWithData.reduce((s, c) => s + (c.durationSeconds ?? 0), 0) / durationsWithData.length)
      : null;

    // Calls by day (last 30 days)
    const dayMap = new Map<string, number>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().split('T')[0];
      dayMap.set(key, 0);
    }
    for (const c of calls) {
      const started = c.startedAt ?? c.endedAt;
      if (!started) continue;
      const key = started.split('T')[0];
      if (dayMap.has(key)) {
        dayMap.set(key, (dayMap.get(key) ?? 0) + 1);
      }
    }
    const callsByDay = Array.from(dayMap.entries()).map(([date, count]) => ({ date, count }));

    // Return simplified call list (strip full transcript for listing)
    const callList = calls.map(c => ({
      id: c.id,
      startedAt: c.startedAt,
      endedAt: c.endedAt,
      durationSeconds: c.durationSeconds,
      status: c.status,
      endedReason: c.endedReason,
      summary: c.summary,
      hasTranscript: !!c.transcript && c.transcript.length > 0,
    }));

    const responseData = {
      calls: callList,
      stats: {
        total_calls: totalCalls,
        avg_duration_seconds: avgDuration,
        calls_by_day: callsByDay,
      },
      cached_at: new Date().toISOString(),
    };

    callCache = { data: responseData, expiresAt: now + CALL_CACHE_TTL_MS };
    return res.status(200).json(responseData);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
