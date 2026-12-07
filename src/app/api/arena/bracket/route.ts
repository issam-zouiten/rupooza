import { NextResponse } from 'next/server';
import { getActiveTournament, listBracketMatches } from '@/lib/arena/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  const tournament = await getActiveTournament();
  const matches = await listBracketMatches(tournament.id);

  return NextResponse.json(
    {
      tournament: {
        id: tournament.id,
        title: tournament.title,
        week_start: tournament.week_start,
        status: tournament.status,
        current_round: tournament.current_round,
        featured_match_id: tournament.featured_match_id,
        bracket_size: tournament.config.bracket_size,
        winner_id: tournament.winner_id,
      },
      matches,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=15',
      },
    }
  );
}
