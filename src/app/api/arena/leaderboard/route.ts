import { NextResponse } from 'next/server';
import {
  getActiveTournament,
  getArchivedWinners,
  getHallOfFame,
  listRegistrationsRanked,
} from '@/lib/arena/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [tournament, hallOfFame, pastWinners] = await Promise.all([
    getActiveTournament(),
    getHallOfFame(50),
    getArchivedWinners(),
  ]);

  const qualifiers = await listRegistrationsRanked(tournament.id, 100);

  return NextResponse.json(
    {
      tournament: {
        id: tournament.id,
        title: tournament.title,
        status: tournament.status,
        bracket_size: tournament.config.bracket_size,
      },
      hallOfFame,
      qualifiers: qualifiers.map((q, idx) => ({
        rank: idx + 1,
        user_id: q.user_id,
        display_name: q.display_name || 'متحدي',
        country_flag: q.country_flag || '🇲🇦',
        qualifier_score: q.qualifier_score,
        qualifier_time_ms: q.qualifier_time_ms,
        qualified: q.qualified || idx < tournament.config.bracket_size,
        seed: q.seed,
      })),
      pastWinners,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60',
      },
    }
  );
}
