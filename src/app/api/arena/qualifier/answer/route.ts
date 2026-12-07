import { NextRequest, NextResponse } from 'next/server';
import { isAnswerMatch } from '@/lib/arena/arabicMatch';
import { requireCompetitor } from '@/lib/arena/auth';
import {
  deterministicShuffle,
  getActiveTournament,
  getItemsServer,
  getMemDb,
  getRegistrationForUser,
  recordCheatFlag,
  toPublicItem,
} from '@/lib/arena/repository';
import { getArenaStore, isRateLimited } from '@/lib/arena/store';
import type { QualifierAnswerLog } from '@/lib/arena/types';
import { getSupabaseServiceClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireCompetitor(req);
  if ('error' in auth) return auth.error;
  const { user } = auth;

  if (await isRateLimited(`qans:${user.userId}`, 3, 1)) {
    return NextResponse.json({ error: 'تجاوزت الحد المسموح لسرعة الإرسال.' }, { status: 429 });
  }

  let body: { index?: number; action?: 'answer' | 'pass'; answer?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بيانات غير صالحة.' }, { status: 400 });
  }

  const tournament = await getActiveTournament();
  if (tournament.status !== 'qualifier') {
    return NextResponse.json({ error: 'انتهت فترة التصفيات.' }, { status: 400 });
  }

  const reg = await getRegistrationForUser(tournament.id, user.userId);
  if (!reg || !reg.qualifier_started_at) {
    return NextResponse.json({ error: 'ابدأ جولة التصفيات أولاً.' }, { status: 400 });
  }
  if (reg.disqualified) {
    return NextResponse.json({ error: 'تم استبعاد هذا الحساب.' }, { status: 403 });
  }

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

  const reqIndex = Number(body.index);
  // Idempotent return if this question index was already submitted
  const alreadyLogged = reg.qualifier_answers.find((a) => a.index === reqIndex);
  if (alreadyLogged) {
    const nextIdx = reg.qualifier_answers.length;
    const limitMs = (tournament.config.qualifier_time_limit_sec || 420) * 1000;
    const startedMs = new Date(reg.qualifier_started_at).getTime();
    const remainingMs = Math.max(0, limitMs - (Date.now() - startedMs));
    const completed = Boolean(reg.qualifier_completed_at) || nextIdx >= orderedItems.length || remainingMs <= 0;
    return NextResponse.json({
      idempotent: true,
      outcome: alreadyLogged.outcome,
      score: reg.qualifier_score,
      completed,
      timeMs: reg.qualifier_time_ms,
      remainingMs,
      index: nextIdx,
      total: orderedItems.length,
      nextItem: completed ? null : toPublicItem(orderedItems[nextIdx]),
    });
  }

  const currentIdx = reg.qualifier_answers.length;
  if (reqIndex !== currentIdx || currentIdx >= orderedItems.length || reg.qualifier_completed_at) {
    return NextResponse.json({ error: 'ترتيب السؤال غير متزامن، أعد تحميل الجولة.' }, { status: 409 });
  }

  const nowMs = Date.now();
  const limitMs = (tournament.config.qualifier_time_limit_sec || 420) * 1000;
  const startedMs = new Date(reg.qualifier_started_at).getTime();
  const totalElapsedMs = nowMs - startedMs;
  const remainingMs = Math.max(0, limitMs - totalElapsedMs);

  const deliveryMeta = await getArenaStore().getJson<{ deliveredAtMs: number }>(
    `qitem_ts:${tournament.id}:${user.userId}:${currentIdx}`
  );
  const itemElapsedMs = deliveryMeta ? Math.max(0, nowMs - deliveryMeta.deliveredAtMs) : 2500;

  const item = orderedItems[currentIdx];
  const action = body.action === 'pass' ? 'pass' : 'answer';
  const submitted = String(body.answer || '').slice(0, 120);

  let outcome: QualifierAnswerLog['outcome'] = 'pass';
  if (action === 'answer') {
    const res = isAnswerMatch(submitted, item.answers);
    outcome = res.matched ? 'correct' : 'wrong';
  }

  // Anti-cheat flag for impossibly fast correct answers (< 600ms)
  if (outcome === 'correct' && itemElapsedMs < 600) {
    await recordCheatFlag({
      tournamentId: tournament.id,
      userId: user.userId,
      phase: 'qualifier',
      reason: `إجابة صحيحة بسرعة غير طبيعية (${itemElapsedMs}ms)`,
      severity: 'medium',
      metadata: { index: currentIdx, itemId: item.id, itemElapsedMs },
    });
  }

  const entry: QualifierAnswerLog = {
    index: currentIdx,
    item_id: item.id,
    submitted,
    outcome,
    elapsed_ms: itemElapsedMs,
    answered_at: nowMs,
  };

  const nextAnswers = [...reg.qualifier_answers, entry];
  const nextScore = reg.qualifier_score + (outcome === 'correct' ? 1 : 0);
  const nextIdx = nextAnswers.length;
  const completed = nextIdx >= orderedItems.length || remainingMs <= 0;
  const finalTimeMs = Math.min(limitMs, totalElapsedMs);
  const completedIso = completed ? new Date(nowMs).toISOString() : null;

  const svc = getSupabaseServiceClient();
  if (svc) {
    await svc
      .from('arena_registrations')
      .update({
        qualifier_answers: nextAnswers,
        qualifier_score: nextScore,
        qualifier_time_ms: finalTimeMs,
        qualifier_completed_at: completedIso,
      })
      .eq('id', reg.id);
  } else {
    const memReg = getMemDb().registrations.find((r) => r.id === reg.id);
    if (memReg) {
      memReg.qualifier_answers = nextAnswers;
      memReg.qualifier_score = nextScore;
      memReg.qualifier_time_ms = finalTimeMs;
      memReg.qualifier_completed_at = completedIso;
    }
  }

  if (!completed) {
    await getArenaStore().setJson(
      `qitem_ts:${tournament.id}:${user.userId}:${nextIdx}`,
      { deliveredAtMs: nowMs },
      600
    );
  }

  return NextResponse.json({
    outcome,
    revealedAnswer: outcome === 'correct' ? undefined : item.answers[0],
    score: nextScore,
    completed,
    timeMs: finalTimeMs,
    remainingMs,
    index: nextIdx,
    total: orderedItems.length,
    nextItem: completed ? null : toPublicItem(orderedItems[nextIdx]),
  });
}
