import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/arena/auth';
import { getOrCreateDuelState, toDuelPublicSnapshot } from '@/lib/arena/duelEngine';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await params;
  const user = await getRequestUser(req);
  const loaded = await getOrCreateDuelState(matchId);

  if (!loaded) {
    return NextResponse.json({ error: 'المباراة غير موجودة.' }, { status: 404 });
  }

  const { state } = loaded;
  const isParticipant =
    user &&
    (user.userId === state.playerA.userId ||
      user.userId === state.playerB.userId ||
      user.profile.role === 'admin');

  if (!isParticipant) {
    return NextResponse.json(
      { error: 'هذه القناة مخصصة للاعبي المواجهة فقط. تابع عبر شاشة البث المباشر.' },
      { status: 403 }
    );
  }

  const snapshot = await toDuelPublicSnapshot(state);
  return NextResponse.json({ snapshot }, { headers: { 'Cache-Control': 'no-store' } });
}
