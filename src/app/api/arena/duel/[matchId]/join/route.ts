import { NextRequest, NextResponse } from 'next/server';
import { requireCompetitor } from '@/lib/arena/auth';
import { connectDuelPlayer, getOrCreateDuelState } from '@/lib/arena/duelEngine';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await params;
  const auth = await requireCompetitor(req);
  if ('error' in auth) return auth.error;

  const loaded = await getOrCreateDuelState(matchId);
  if (!loaded) {
    return NextResponse.json({ error: 'المباراة غير موجودة.' }, { status: 404 });
  }

  const snapshot = await connectDuelPlayer(matchId, auth.user.userId);
  if (!snapshot) {
    return NextResponse.json({ error: 'تعذر الانضمام للمباراة.' }, { status: 500 });
  }
  return NextResponse.json({ snapshot });
}
