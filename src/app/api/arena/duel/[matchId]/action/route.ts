import { NextRequest, NextResponse } from 'next/server';
import { requireCompetitor } from '@/lib/arena/auth';
import { submitDuelAction } from '@/lib/arena/duelEngine';
import { isRateLimited } from '@/lib/arena/store';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await params;
  const auth = await requireCompetitor(req);
  if ('error' in auth) return auth.error;

  if (await isRateLimited(`duelact:${matchId}:${auth.user.userId}`, 4, 1)) {
    return NextResponse.json({ error: 'تمهل لحظة بين الإرساليات.' }, { status: 429 });
  }

  let body: { action?: 'answer' | 'pass'; answer?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بيانات غير صالحة.' }, { status: 400 });
  }

  const res = await submitDuelAction(matchId, auth.user.userId, {
    action: body.action === 'pass' ? 'pass' : 'answer',
    answer: body.answer,
  });

  if (res.error && res.status >= 400) {
    return NextResponse.json({ error: res.error, snapshot: res.snapshot }, { status: res.status });
  }
  return NextResponse.json({ snapshot: res.snapshot }, { status: res.status });
}
