import { NextRequest, NextResponse } from 'next/server';
import { requireCompetitor } from '@/lib/arena/auth';
import {
  deterministicShuffle,
  getActiveTournament,
  getItemsServer,
  getMemDb,
  getRegistrationForUser,
  toPublicItem,
} from '@/lib/arena/repository';
import { getArenaStore, isRateLimited } from '@/lib/arena/store';
import { getSupabaseServiceClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireCompetitor(req);
  if ('error' in auth) return auth.error;
  const { user } = auth;

  if (await isRateLimited(`qstart:${user.userId}`, 10, 60)) {
    return NextResponse.json({ error: 'طلبات متكررة، انتظر لحظة.' }, { status: 429 });
  }

  const tournament = await getActiveTournament();
  if (tournament.status !== 'qualifier') {
    return NextResponse.json(
      { error: 'جولة التصفيات غير مفتوحة الآن.' },
      { status: 400 }
    );
  }

  const reg = await getRegistrationForUser(tournament.id, user.userId);
  if (!reg) {
    return NextResponse.json(
      { error: 'يجب التسجيل في بطولة هذا الأسبوع أولاً للمشاركة في التصفيات.' },
      { status: 403 }
    );
  }
  if (reg.disqualified) {
    return NextResponse.json({ error: 'تم استبعاد هذا الحساب من البطولة.' }, { status: 403 });
  }

  if (reg.qualifier_completed_at) {
    return NextResponse.json({
      completed: true,
      score: reg.qualifier_score,
      timeMs: reg.qualifier_time_ms,
      answeredCount: reg.qualifier_answers.length,
    });
  }

  // Load week's 30 qualifier items
  const allItems = await getItemsServer(
    tournament.qualifier_item_ids.length > 0 ? { ids: tournament.qualifier_item_ids } : undefined
  );
  const byId = new Map(allItems.map((it) => [it.id, it]));
  let orderedItems = tournament.qualifier_item_ids
    .map((id) => byId.get(id))
    .filter((it): it is NonNullable<typeof it> => Boolean(it));

  if (orderedItems.length === 0) {
    orderedItems = allItems.slice(0, tournament.config.qualifier_question_count || 30);
  }

  if (tournament.config.randomize_qualifier_order) {
    orderedItems = deterministicShuffle(orderedItems, `${tournament.id}:${user.userId}`);
  }

  const nowMs = Date.now();
  const limitMs = (tournament.config.qualifier_time_limit_sec || 420) * 1000;

  let startedAtMs = reg.qualifier_started_at
    ? new Date(reg.qualifier_started_at).getTime()
    : nowMs;

  if (!reg.qualifier_started_at) {
    const startedIso = new Date(startedAtMs).toISOString();
    const svc = getSupabaseServiceClient();
    if (svc) {
      await svc
        .from('arena_registrations')
        .update({ qualifier_started_at: startedIso })
        .eq('id', reg.id)
        .is('qualifier_started_at', null);
    } else {
      const memReg = getMemDb().registrations.find((r) => r.id === reg.id);
      if (memReg && !memReg.qualifier_started_at) {
        memReg.qualifier_started_at = startedIso;
      }
    }
  }

  const elapsedMs = nowMs - startedAtMs;
  const remainingMs = Math.max(0, limitMs - elapsedMs);
  const currentIndex = reg.qualifier_answers.length;

  if (remainingMs <= 0 || currentIndex >= orderedItems.length) {
    const completedIso = new Date(nowMs).toISOString();
    const totalMs = Math.min(limitMs, elapsedMs);
    const svc = getSupabaseServiceClient();
    if (svc) {
      await svc
        .from('arena_registrations')
        .update({ qualifier_completed_at: completedIso, qualifier_time_ms: totalMs })
        .eq('id', reg.id);
    } else {
      const memReg = getMemDb().registrations.find((r) => r.id === reg.id);
      if (memReg) {
        memReg.qualifier_completed_at = completedIso;
        memReg.qualifier_time_ms = totalMs;
      }
    }
    return NextResponse.json({
      completed: true,
      score: reg.qualifier_score,
      timeMs: totalMs,
      answeredCount: currentIndex,
    });
  }

  // Track delivery timestamp server-side in hot store for sub-human anti-cheat timing checks
  await getArenaStore().setJson(
    `qitem_ts:${tournament.id}:${user.userId}:${currentIndex}`,
    { deliveredAtMs: nowMs },
    600
  );

  return NextResponse.json({
    completed: false,
    index: currentIndex,
    total: orderedItems.length,
    score: reg.qualifier_score,
    remainingMs,
    item: toPublicItem(orderedItems[currentIndex]),
  });
}
