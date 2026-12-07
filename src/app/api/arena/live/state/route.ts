import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/arena/auth';
import { getOrCreateDuelState, toDuelPublicSnapshot } from '@/lib/arena/duelEngine';
import {
  getActiveMatchForPlayer,
  getActiveTournament,
  listBracketMatches,
} from '@/lib/arena/repository';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const [tournament, user] = await Promise.all([getActiveTournament(), getRequestUser(req)]);

  if (user && tournament.status === 'live') {
    const activeMatch = await getActiveMatchForPlayer(tournament.id, user.userId);
    if (activeMatch) {
      return NextResponse.json(
        { activePlayerMatchId: activeMatch.id },
        { status: 200, headers: { 'Cache-Control': 'private, no-store' } }
      );
    }
  }

  const matches = await listBracketMatches(tournament.id);
  const featuredId =
    tournament.featured_match_id ||
    matches.find((m) => m.status === 'live')?.id ||
    matches.find((m) => m.status === 'pending')?.id ||
    matches[0]?.id ||
    null;

  let featuredDuel = null;
  if (featuredId) {
    const loaded = await getOrCreateDuelState(featuredId);
    if (loaded) {
      featuredDuel = await toDuelPublicSnapshot(loaded.state);
    }
  }

  return NextResponse.json(
    {
      activePlayerMatchId: null,
      tournament: {
        id: tournament.id,
        title: tournament.title,
        status: tournament.status,
        current_round: tournament.current_round,
        featured_match_id: featuredId,
        chat_slow_mode_sec: tournament.config.chat_slow_mode_sec || 0,
        bracket_size: tournament.config.bracket_size,
      },
      featuredDuel,
      matches,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': user ? 'private, no-store' : 'public, s-maxage=2, stale-while-revalidate=5',
      },
    }
  );
}
