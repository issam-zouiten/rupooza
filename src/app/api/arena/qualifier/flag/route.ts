import { NextRequest, NextResponse } from 'next/server';
import { requireCompetitor } from '@/lib/arena/auth';
import { getActiveTournament, recordCheatFlag } from '@/lib/arena/repository';
import { isRateLimited } from '@/lib/arena/store';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireCompetitor(req);
  if ('error' in auth) return auth.error;
  const { user } = auth;

  if (await isRateLimited(`qflag:${user.userId}`, 6, 30)) {
    return NextResponse.json({ ok: true });
  }

  let body: { phase?: 'qualifier' | 'duel'; reason?: string; metadata?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const tournament = await getActiveTournament();
  await recordCheatFlag({
    tournamentId: tournament.id,
    userId: user.userId,
    phase: body.phase === 'duel' ? 'duel' : 'qualifier',
    reason: String(body.reason || 'تبديل التبويب أثناء اللعب').slice(0, 120),
    severity: 'soft',
    metadata: body.metadata || {},
  });

  return NextResponse.json({ recorded: true });
}
