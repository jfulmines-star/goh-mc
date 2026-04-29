import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.json({
    supabaseUrl: !!process.env.SUPABASE_URL,
    serviceKey: !!process.env.SUPABASE_SERVICE_KEY,
    pin: !!process.env.MC_PIN,
    sessionSecret: !!process.env.MC_SESSION_SECRET
  });
}
