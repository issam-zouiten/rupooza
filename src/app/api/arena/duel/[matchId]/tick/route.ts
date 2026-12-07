import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/arena/auth';
import { tickDuelState } from '@/lib/arena/duelEngine';
import { isRateLimited } from '@/lib/arena/store';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await params;
  const user = await getRequestUser(req);
  const key = user ? user.userId : 'anon';

  if (await isRateLimited(`dueltick:${matchId}:${key}`, 3, 2)) {
    return NextResponse.json({ ok: true });
  }

  const snapshot = await tickDuelState(matchId);
  if (!snapshot) {
    return NextResponse.json({ error: 'المباراة غير موجودة.' }, { status: 404 });
  }
  return NextResponse.json({ snapshot });
}
