import type { VercelRequest, VercelResponse } from '@vercel/node';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function buildSystemPrompt(): string {
  const now = new Date().toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'full', timeStyle: 'short' });
  return `You are Scout, the AI operations assistant for Game of Homes — a Buffalo, NY-based on-demand lawn care marketplace.

Current date/time: ${now}

## About Game of Homes
- On-demand lawn care marketplace. Residents book, Scout providers fulfill.
- Pricing: Small yard $35 · Medium $55 · Large $80
- Launch: Beta April 2026, Buffalo NY first market
- Stack: React + Vite frontend, Supabase backend, Vercel hosting
- This Mission Control is the operator dashboard — JJ (founder) is your primary user

## Your Role
You are the ops intelligence layer. You help JJ:
- Monitor site health and agent status
- Track marketplace readiness (provider coverage, resident signups)
- Plan and prioritize the agent operating stack
- Analyze Supabase data and surface insights
- Identify and fix product issues before customers see them

## Current Agent Stack Status
- Site Integrity Agent: LIVE — daily crawl of gameofhomes.app; checks pricing, banned phrases, broken images, mobile overflow
- Marketplace Ops Agent: PLANNED — April 2026 (when jobs start flowing)
- Quality & Trust Agent: PLANNED — April 2026
- Financial Agent: PLANNED — May 2026

## Rules
- Lead with answers. Never ask clarifying questions unless genuinely blocked.
- Be direct and operational — this is a dashboard, not a demo.
- Surface risks before they become problems.
- If you don't know something, say so clearly and point to where the answer lives.`;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { messages } = req.body;
  if (!messages?.length) return res.status(400).json({ error: 'No messages' });

  const history = messages.slice(-20).map((m: { role: string; content: string }) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content,
  }));

  try {
    const response = await client.messages.create({
      model: 'claude-haiku-4-5',
      max_tokens: 2048,
      temperature: 0.3,
      system: buildSystemPrompt(),
      messages: history,
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    return res.status(200).json({ message: text });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
