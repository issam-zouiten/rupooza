import { NextRequest, NextResponse } from 'next/server';
import { requireCompetitor } from '@/lib/arena/auth';
import {
  ensureProfileInMemOrDb,
  getActiveTournament,
  getMemDb,
  getRegistrationCount,
  getRegistrationForUser,
} from '@/lib/arena/repository';
import { isRateLimited } from '@/lib/arena/store';
import { getSupabaseServiceClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireCompetitor(req);
  if ('error' in auth) return auth.error;
  const { user } = auth;

  if (await isRateLimited(`reg:${user.userId}`, 5, 60)) {
    return NextResponse.json({ error: 'محاولات تسجيل كثيرة. انتظر قليلاً.' }, { status: 429 });
  }

  const tournament = await getActiveTournament();
  if (tournament.status !== 'registration') {
    return NextResponse.json(
      { error: 'التسجيل مغلق حالياً في هذه المرحلة من البطولة.' },
      { status: 400 }
    );
  }

  const existing = await getRegistrationForUser(tournament.id, user.userId);
  if (existing) {
    return NextResponse.json({ registration: existing, alreadyRegistered: true }, { status: 200 });
  }

  const count = await getRegistrationCount(tournament.id);
  if (count >= tournament.config.max_players) {
    return NextResponse.json(
      { error: `اكتمل العدد الأقصى للتسجيل (${tournament.config.max_players} متسابق).` },
      { status: 409 }
    );
  }

  await ensureProfileInMemOrDb(user.profile);

  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data, error } = await svc
      .from('arena_registrations')
      .insert({
        tournament_id: tournament.id,
        user_id: user.userId,
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ registration: data, alreadyRegistered: false }, { status: 201 });
  }

  const reg = {
    id: `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    tournament_id: tournament.id,
    user_id: user.userId,
    display_name: user.profile.display_name,
    country_flag: user.profile.country_flag,
    seed: null,
    qualifier_started_at: null,
    qualifier_completed_at: null,
    qualifier_score: 0,
    qualifier_time_ms: 0,
    qualifier_answers: [],
    qualified: false,
    disqualified: false,
    created_at: new Date().toISOString(),
  };
  getMemDb().registrations.push(reg);

  return NextResponse.json({ registration: reg, alreadyRegistered: false }, { status: 201 });
}
