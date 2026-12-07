import { NextRequest, NextResponse } from 'next/server';
import { runSchedulerSweep } from '@/lib/arena/bracket';

export const dynamic = 'force-dynamic';

async function handleCron(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const authHeader = req.headers.get('authorization') || '';
    if (authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: 'Unauthorized cron call' }, { status: 401 });
    }
  }

  const result = await runSchedulerSweep();
  return NextResponse.json({ ok: true, ...result, ranAt: new Date().toISOString() });
}

export async function GET(req: NextRequest) {
  return handleCron(req);
}

export async function POST(req: NextRequest) {
  return handleCron(req);
}
