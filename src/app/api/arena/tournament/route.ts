import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/arena/auth';
import {
  getActiveMatchForPlayer,
  getActiveTournament,
  getArchivedWinners,
  getCategories,
  getHallOfFame,
  getRegistrationCount,
  getRegistrationForUser,
} from '@/lib/arena/repository';
import { getNextPhaseTarget } from '@/lib/arena/schedule';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const [tournament, user, categories, hallOfFame, pastWinners] = await Promise.all([
    getActiveTournament(),
    getRequestUser(req),
    getCategories(),
    getHallOfFame(5),
    getArchivedWinners(),
  ]);

  const [registrationCount, registration, activeMatch] = await Promise.all([
    getRegistrationCount(tournament.id),
    user ? getRegistrationForUser(tournament.id, user.userId) : Promise.resolve(null),
    user && tournament.status === 'live'
      ? getActiveMatchForPlayer(tournament.id, user.userId)
      : Promise.resolve(null),
  ]);

  const nextPhase = getNextPhaseTarget(tournament);

  return NextResponse.json(
    {
      tournament,
      registrationCount,
      nextPhase,
      categories,
      hallOfFame,
      pastWinners: pastWinners.slice(0, 6),
      userState: user
        ? {
            userId: user.userId,
            isAnonymous: user.isAnonymous,
            isAdmin: user.profile.role === 'admin',
            registered: Boolean(registration),
            registration: registration
              ? {
                  id: registration.id,
                  seed: registration.seed,
                  qualifier_started_at: registration.qualifier_started_at,
                  qualifier_completed_at: registration.qualifier_completed_at,
                  qualifier_score: registration.qualifier_score,
                  qualifier_time_ms: registration.qualifier_time_ms,
                  qualified: registration.qualified,
                  disqualified: registration.disqualified,
                }
              : null,
            activeMatchId: activeMatch?.id || null,
          }
        : null,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': user ? 'private, no-store' : 'public, s-maxage=10, stale-while-revalidate=30',
      },
    }
  );
}
