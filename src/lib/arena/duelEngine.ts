import { getSupabaseServiceClient } from '@/lib/supabase';
import { isAnswerMatch } from './arabicMatch';
import { advanceRoundIfReady } from './bracket';
import { arenaChannels, getRealtimeBus } from './realtime';
import {
  deterministicShuffle,
  getActiveTournament,
  getCategories,
  getItemsServer,
  getMemDb,
  listBracketMatches,
  toPublicItem,
} from './repository';
import { getArenaStore, withDuelLock } from './store';
import type {
  ArenaItemAdmin,
  ArenaTournament,
  DuelPublicSnapshot,
  LiveDuelState,
} from './types';

const DUEL_TTL_SEC = 7200;

async function getItemMap(): Promise<Map<string, ArenaItemAdmin>> {
  const all = await getItemsServer();
  return new Map(all.map((it) => [it.id, it]));
}

export function computeLiveClocks(
  state: LiveDuelState,
  nowMs: number
): { clockAMs: number; clockBMs: number; expiredTurn: 'a' | 'b' | null } {
  if (state.status !== 'active') {
    return { clockAMs: state.clockAMs, clockBMs: state.clockBMs, expiredTurn: null };
  }
  const elapsed = Math.max(0, nowMs - state.turnStartedAt);
  if (state.turn === 'a') {
    const remA = Math.max(0, state.clockAMs - elapsed);
    return { clockAMs: remA, clockBMs: state.clockBMs, expiredTurn: remA <= 0 ? 'a' : null };
  }
  const remB = Math.max(0, state.clockBMs - elapsed);
  return { clockAMs: state.clockAMs, clockBMs: remB, expiredTurn: remB <= 0 ? 'b' : null };
}

export async function toDuelPublicSnapshot(
  state: LiveDuelState,
  nowMs = Date.now()
): Promise<DuelPublicSnapshot> {
  const { clockAMs, clockBMs } = computeLiveClocks(state, nowMs);
  const itemMap = await getItemMap();
  const curId = state.itemIds[state.itemIndex % Math.max(1, state.itemIds.length)];
  const curItem = curId ? itemMap.get(curId) || null : null;

  const revealValid =
    state.pendingReveal && nowMs < state.pendingReveal.untilMs ? state.pendingReveal : null;

  return {
    matchId: state.matchId,
    tournamentId: state.tournamentId,
    round: state.round,
    categoryName: state.categoryName,
    categoryColor: state.categoryColor,
    playerA: state.playerA,
    playerB: state.playerB,
    status: state.status,
    connectedA: state.connectedA,
    connectedB: state.connectedB,
    openedAt: state.openedAt,
    startedAt: state.startedAt,
    turn: state.turn,
    turnStartedAt: state.turnStartedAt,
    serverNowMs: nowMs,
    clockAMs,
    clockBMs,
    scoreA: state.scoreA,
    scoreB: state.scoreB,
    itemIndex: state.itemIndex,
    currentItem: curItem ? toPublicItem(curItem) : null,
    pendingReveal: revealValid,
    lastAction: state.lastAction,
    winnerId: state.winnerId,
    winReason: state.winReason,
    walkoverRemainingMs:
      state.status === 'waiting'
        ? Math.max(0, state.walkoverMs - (nowMs - state.openedAt))
        : 0,
  };
}

async function initDuelState(
  matchId: string,
  tournament: ArenaTournament
): Promise<LiveDuelState | null> {
  const matches = await listBracketMatches(tournament.id);
  const match = matches.find((m) => m.id === matchId);
  if (!match) return null;

  const [cats, allItems] = await Promise.all([getCategories(true), getItemsServer()]);
  const cat = cats.find((c) => c.id === match.category_id) || cats[0];

  const catItems = allItems.filter((it) => it.category_id === cat?.id);
  const extraItems = allItems.filter((it) => it.category_id !== cat?.id);
  const ordered = [
    ...deterministicShuffle(catItems, `duel:${matchId}`),
    ...deterministicShuffle(extraItems, `duel-ext:${matchId}`),
  ];

  const clockMs = (tournament.config.duel_clock_sec || 45) * 1000;
  const nowMs = Date.now();
  const isAlreadyDone = match.status === 'finished' || match.status === 'walkover';

  const state: LiveDuelState = {
    matchId: match.id,
    tournamentId: tournament.id,
    round: match.round,
    categoryId: cat?.id || 'general',
    categoryName: match.category_name || cat?.name_ar || 'تحدي عام',
    categoryColor: cat?.accent_color || '#00E5FF',
    playerA: match.player_a_profile || {
      userId: match.player_a || 'p-a',
      displayName: 'اللاعب أ',
      flag: '🇲🇦',
      seed: 1,
    },
    playerB: match.player_b_profile || {
      userId: match.player_b || 'p-b',
      displayName: 'اللاعب ب',
      flag: '🇸🇦',
      seed: 2,
    },
    status: isAlreadyDone ? (match.status as 'finished' | 'walkover') : 'waiting',
    connectedA: false,
    connectedB: false,
    openedAt: nowMs,
    startedAt: null,
    turn: 'a',
    turnStartedAt: nowMs,
    clockAMs: match.clock_a_ms || clockMs,
    clockBMs: match.clock_b_ms || clockMs,
    scoreA: match.score_a || 0,
    scoreB: match.score_b || 0,
    itemIndex: 0,
    itemIds: ordered.map((it) => it.id),
    pendingReveal: null,
    lastAction: null,
    winnerId: match.winner_id,
    winReason: null,
    eventsSinceCheckpoint: 0,
    wrongPenaltyMs: (tournament.config.wrong_penalty_sec || 3) * 1000,
    walkoverMs: (tournament.config.walkover_sec || 60) * 1000,
    roundCapMs: (tournament.config.round_cap_sec || 360) * 1000,
  };

  await getArenaStore().setJson(`arena:duel:state:${matchId}`, state, DUEL_TTL_SEC);
  return state;
}

export async function getOrCreateDuelState(
  matchId: string
): Promise<{ state: LiveDuelState; tournament: ArenaTournament } | null> {
  const tournament = await getActiveTournament();
  const store = getArenaStore();
  let state = await store.getJson<LiveDuelState>(`arena:duel:state:${matchId}`);
  if (!state) {
    state = await initDuelState(matchId, tournament);
  }
  if (!state) return null;
  return { state, tournament };
}

async function flushCheckpoint(
  state: LiveDuelState,
  event?: { playerId: string | null; itemId: string | null; action: string; payload: Record<string, unknown> },
  force = false
): Promise<void> {
  const store = getArenaStore();
  if (event) {
    await store.enqueueBatch(`arena:duel:events:${state.matchId}`, {
      match_id: state.matchId,
      player_id: event.playerId,
      item_id: event.itemId,
      action: event.action,
      payload: event.payload,
      created_at: new Date().toISOString(),
    });
    state.eventsSinceCheckpoint += 1;
  }

  const shouldFlush = force || state.eventsSinceCheckpoint >= 5;
  if (!shouldFlush) return;

  const batched = await store.drainBatch<{
    match_id: string;
    player_id: string | null;
    item_id: string | null;
    action: string;
    payload: Record<string, unknown>;
    created_at: string;
  }>(`arena:duel:events:${state.matchId}`, 50);

  state.eventsSinceCheckpoint = 0;

  const svc = getSupabaseServiceClient();
  const dbStatus =
    state.status === 'active'
      ? 'live'
      : state.status === 'waiting'
      ? 'pending'
      : state.status;

  if (svc) {
    if (batched.length > 0) {
      await svc.from('arena_duel_events').insert(batched);
    }
    await svc
      .from('arena_bracket_matches')
      .update({
        status: dbStatus,
        winner_id: state.winnerId,
        score_a: state.scoreA,
        score_b: state.scoreB,
        clock_a_ms: state.clockAMs,
        clock_b_ms: state.clockBMs,
        started_at: state.startedAt ? new Date(state.startedAt).toISOString() : null,
        ended_at:
          state.status === 'finished' || state.status === 'walkover'
            ? new Date().toISOString()
            : null,
      })
      .eq('id', state.matchId);
  } else {
    const mem = getMemDb();
    if (batched.length > 0) {
      mem.duelEvents.push(...batched);
    }
    const m = mem.matches.find((x) => x.id === state.matchId);
    if (m) {
      m.status = dbStatus;
      m.winner_id = state.winnerId;
      m.score_a = state.scoreA;
      m.score_b = state.scoreB;
      m.clock_a_ms = state.clockAMs;
      m.clock_b_ms = state.clockBMs;
      m.started_at = state.startedAt ? new Date(state.startedAt).toISOString() : m.started_at;
      if (state.status === 'finished' || state.status === 'walkover') {
        m.ended_at = new Date().toISOString();
      }
    }
  }
}

async function updateRatingsOnDuelEnd(state: LiveDuelState): Promise<void> {
  if (!state.winnerId) return;
  const loserId =
    state.winnerId === state.playerA.userId ? state.playerB.userId : state.playerA.userId;
  const winnerSlot = state.winnerId === state.playerA.userId ? state.playerA : state.playerB;
  const loserSlot = state.winnerId === state.playerA.userId ? state.playerB : state.playerA;

  const svc = getSupabaseServiceClient();
  if (svc) {
    for (const [uid, slot, won] of [
      [state.winnerId, winnerSlot, true],
      [loserId, loserSlot, false],
    ] as const) {
      if (!uid || uid.startsWith('p-')) continue;
      const { data: cur } = await svc
        .from('arena_hall_of_fame')
        .select('*')
        .eq('user_id', uid)
        .maybeSingle();
      await svc.from('arena_hall_of_fame').upsert({
        user_id: uid,
        display_name: slot.displayName,
        country_flag: slot.flag,
        titles: cur?.titles || 0,
        wins: (cur?.wins || 0) + (won ? 1 : 0),
        duels_played: (cur?.duels_played || 0) + 1,
        rating: Math.max(800, (cur?.rating || 1200) + (won ? 24 : -14)),
        updated_at: new Date().toISOString(),
      });
    }
    return;
  }

  const mem = getMemDb();
  for (const [uid, slot, won] of [
    [state.winnerId, winnerSlot, true],
    [loserId, loserSlot, false],
  ] as const) {
    if (!uid) continue;
    const hof = mem.hallOfFame.find((h) => h.user_id === uid);
    if (hof) {
      hof.duels_played += 1;
      if (won) hof.wins += 1;
      hof.rating = Math.max(800, hof.rating + (won ? 24 : -14));
    } else {
      mem.hallOfFame.push({
        user_id: uid,
        display_name: slot.displayName,
        country_flag: slot.flag,
        titles: 0,
        wins: won ? 1 : 0,
        duels_played: 1,
        rating: won ? 1224 : 1186,
        last_title_week: null,
      });
    }
  }
}

async function broadcastDuelAndSpectator(
  state: LiveDuelState,
  tournament: ArenaTournament,
  snapshot: DuelPublicSnapshot,
  forceSpectator = false
): Promise<void> {
  const bus = getRealtimeBus();
  await bus.publish(arenaChannels.duelChannel(state.matchId), 'duel_state', snapshot);

  if (tournament.featured_match_id === state.matchId) {
    const store = getArenaStore();
    const throttleKey = `arena:spectate:lastpub:${tournament.id}`;
    const lastPub = await store.getJson<{ ts: number }>(throttleKey);
    const now = Date.now();
    if (forceSpectator || !lastPub || now - lastPub.ts >= 1500) {
      await store.setJson(throttleKey, { ts: now }, 30);
      await bus.publish(arenaChannels.spectatorChannel(tournament.id), 'featured_duel', snapshot);
    }
  }
}

function settleOnTimeout(
  state: LiveDuelState,
  expiredTurn: 'a' | 'b',
  nowMs: number,
  clockAMs: number,
  clockBMs: number
) {
  state.clockAMs = clockAMs;
  state.clockBMs = clockBMs;
  state.status = 'finished';
  state.winReason = 'timeout';
  const winnerSlot = expiredTurn === 'a' ? state.playerB : state.playerA;
  state.winnerId = winnerSlot.userId;
  state.lastAction = {
    actor: 'system',
    type: 'timeout',
    message: `انتهى وقت ${expiredTurn === 'a' ? state.playerA.displayName : state.playerB.displayName} — الفوز لـ ${winnerSlot.displayName}!`,
    atMs: nowMs,
  };
}

export async function connectDuelPlayer(
  matchId: string,
  userId: string
): Promise<DuelPublicSnapshot | null> {
  return await withDuelLock(matchId, async () => {
    const loaded = await getOrCreateDuelState(matchId);
    if (!loaded) return null;
    const { state, tournament } = loaded;
    const nowMs = Date.now();

    if (state.status === 'finished' || state.status === 'walkover') {
      return await toDuelPublicSnapshot(state, nowMs);
    }

    let role: 'a' | 'b' | null = null;
    if (state.playerA.userId === userId) {
      state.connectedA = true;
      role = 'a';
    } else if (state.playerB.userId === userId) {
      state.connectedB = true;
      role = 'b';
    }

    let checkpointForced = false;
    if (state.status === 'waiting' && state.connectedA && state.connectedB) {
      state.status = 'active';
      state.startedAt = nowMs;
      state.turnStartedAt = nowMs;
      state.turn = 'a';
      state.lastAction = {
        actor: 'system',
        type: 'connect',
        message: 'اكتمل دخول المتنافسين — بدأت المواجهة الآن!',
        atMs: nowMs,
      };
      checkpointForced = true;
    } else if (
      state.status === 'waiting' &&
      nowMs - state.openedAt >= state.walkoverMs &&
      (state.connectedA !== state.connectedB)
    ) {
      const winnerSlot = state.connectedA ? state.playerA : state.playerB;
      state.status = 'walkover';
      state.winnerId = winnerSlot.userId;
      state.winReason = 'walkover';
      state.lastAction = {
        actor: 'system',
        type: 'walkover',
        message: `تأهل ${winnerSlot.displayName} بالانسحاب بعد 60 ثانية.`,
        atMs: nowMs,
      };
      checkpointForced = true;
    }

    await getArenaStore().setJson(`arena:duel:state:${matchId}`, state, DUEL_TTL_SEC);
    if (checkpointForced) {
      await flushCheckpoint(
        state,
        {
          playerId: role ? userId : null,
          itemId: null,
          action: state.status === 'walkover' ? 'walkover' : 'connect',
          payload: { status: state.status },
        },
        true
      );
      if (state.status === 'walkover') {
        await updateRatingsOnDuelEnd(state);
        await advanceRoundIfReady(tournament);
      }
    }

    const snapshot = await toDuelPublicSnapshot(state, nowMs);
    await broadcastDuelAndSpectator(state, tournament, snapshot, checkpointForced);
    return snapshot;
  });
}

export async function submitDuelAction(
  matchId: string,
  userId: string,
  input: { action: 'answer' | 'pass'; answer?: string }
): Promise<{ status: number; snapshot?: DuelPublicSnapshot; error?: string }> {
  return await withDuelLock(matchId, async () => {
    const loaded = await getOrCreateDuelState(matchId);
    if (!loaded) return { status: 404, error: 'المباراة غير موجودة.' };
    const { state, tournament } = loaded;
    const nowMs = Date.now();

    if (state.status !== 'active') {
      return {
        status: 409,
        error: 'المباراة ليست نشطة حالياً.',
        snapshot: await toDuelPublicSnapshot(state, nowMs),
      };
    }

    const activeUserId = state.turn === 'a' ? state.playerA.userId : state.playerB.userId;
    if (userId !== activeUserId) {
      return { status: 403, error: 'الدور الآن عند خصمك!' };
    }

    const { clockAMs, clockBMs, expiredTurn } = computeLiveClocks(state, nowMs);
    if (expiredTurn) {
      settleOnTimeout(state, expiredTurn, nowMs, clockAMs, clockBMs);
      await getArenaStore().setJson(`arena:duel:state:${matchId}`, state, DUEL_TTL_SEC);
      await flushCheckpoint(
        state,
        { playerId: activeUserId, itemId: null, action: 'timeout', payload: { expiredTurn } },
        true
      );
      await updateRatingsOnDuelEnd(state);
      await advanceRoundIfReady(tournament);
      const snap = await toDuelPublicSnapshot(state, nowMs);
      await broadcastDuelAndSpectator(state, tournament, snap, true);
      return { status: 200, snapshot: snap };
    }

    // Apply elapsed time to active clock
    state.clockAMs = clockAMs;
    state.clockBMs = clockBMs;

    const itemMap = await getItemMap();
    const curId = state.itemIds[state.itemIndex % Math.max(1, state.itemIds.length)];
    const curItem = curId ? itemMap.get(curId) : undefined;
    const activeActor = state.turn;
    const activeName = activeActor === 'a' ? state.playerA.displayName : state.playerB.displayName;

    let forceFlush = false;
    let eventAction: 'correct' | 'wrong' | 'pass' = 'correct';

    if (input.action === 'pass') {
      eventAction = 'pass';
      const nextTurn = activeActor === 'a' ? 'b' : 'a';
      state.turn = nextTurn;
      state.turnStartedAt = nowMs;
      state.itemIndex += 1;
      state.pendingReveal = curItem
        ? { answer: curItem.answers[0], untilMs: nowMs + 2000, itemId: curItem.id }
        : null;
      state.lastAction = {
        actor: activeActor,
        type: 'pass',
        message: `${activeName} مرّر السؤال — الإجابة: ${curItem?.answers[0] || ''}`,
        atMs: nowMs,
      };
    } else {
      const matched = curItem
        ? isAnswerMatch(String(input.answer || ''), curItem.answers).matched
        : false;

      if (matched) {
        eventAction = 'correct';
        if (activeActor === 'a') state.scoreA += 1;
        else state.scoreB += 1;

        state.turn = activeActor === 'a' ? 'b' : 'a';
        state.turnStartedAt = nowMs;
        state.itemIndex += 1;
        state.pendingReveal = null;
        state.lastAction = {
          actor: activeActor,
          type: 'correct',
          message: `${activeName} أصاب! انتقل الدور الآن.`,
          atMs: nowMs,
        };
      } else {
        eventAction = 'wrong';
        // Wrong answer: 3s penalty, SAME item stays, same turn stays
        if (activeActor === 'a') {
          state.clockAMs = Math.max(0, state.clockAMs - state.wrongPenaltyMs);
        } else {
          state.clockBMs = Math.max(0, state.clockBMs - state.wrongPenaltyMs);
        }
        state.turnStartedAt = nowMs;
        state.pendingReveal = null;

        const depleted =
          (activeActor === 'a' && state.clockAMs <= 0) ||
          (activeActor === 'b' && state.clockBMs <= 0);

        if (depleted) {
          settleOnTimeout(state, activeActor, nowMs, state.clockAMs, state.clockBMs);
          forceFlush = true;
        } else {
          state.lastAction = {
            actor: activeActor,
            type: 'wrong',
            message: `خطأ على ${activeName}! خصم ${Math.round(state.wrongPenaltyMs / 1000)}s وبقي السؤال.`,
            atMs: nowMs,
          };
        }
      }
    }

    await getArenaStore().setJson(`arena:duel:state:${matchId}`, state, DUEL_TTL_SEC);
    await flushCheckpoint(
      state,
      {
        playerId: activeUserId,
        itemId: curItem?.id || null,
        action: forceFlush ? 'timeout' : eventAction,
        payload: { scoreA: state.scoreA, scoreB: state.scoreB },
      },
      forceFlush
    );

    if (forceFlush) {
      await updateRatingsOnDuelEnd(state);
      await advanceRoundIfReady(tournament);
    }

    const snapshot = await toDuelPublicSnapshot(state, nowMs);
    await broadcastDuelAndSpectator(state, tournament, snapshot, forceFlush);
    return { status: 200, snapshot };
  });
}

export async function tickDuelState(matchId: string): Promise<DuelPublicSnapshot | null> {
  return await withDuelLock(matchId, async () => {
    const loaded = await getOrCreateDuelState(matchId);
    if (!loaded) return null;
    const { state, tournament } = loaded;
    const nowMs = Date.now();
    let changed = false;

    if (state.status === 'waiting' && nowMs - state.openedAt >= state.walkoverMs) {
      if (state.connectedA !== state.connectedB) {
        const winnerSlot = state.connectedA ? state.playerA : state.playerB;
        state.status = 'walkover';
        state.winnerId = winnerSlot.userId;
        state.winReason = 'walkover';
        state.lastAction = {
          actor: 'system',
          type: 'walkover',
          message: `فوز بالانسحاب لصالح ${winnerSlot.displayName} (60s).`,
          atMs: nowMs,
        };
        changed = true;
      }
    } else if (state.status === 'active') {
      const { clockAMs, clockBMs, expiredTurn } = computeLiveClocks(state, nowMs);
      if (expiredTurn) {
        settleOnTimeout(state, expiredTurn, nowMs, clockAMs, clockBMs);
        changed = true;
      } else if (state.startedAt && nowMs - state.startedAt >= state.roundCapMs) {
        state.clockAMs = clockAMs;
        state.clockBMs = clockBMs;
        state.status = 'finished';
        state.winReason = 'tiebreak';
        const winnerSlot =
          state.scoreA > state.scoreB
            ? state.playerA
            : state.scoreB > state.scoreA
            ? state.playerB
            : clockAMs >= clockBMs
            ? state.playerA
            : state.playerB;
        state.winnerId = winnerSlot.userId;
        state.lastAction = {
          actor: 'system',
          type: 'tiebreak',
          message: `انتهى سقف الجولة — تأهل ${winnerSlot.displayName} بأفضلية النقاط.`,
          atMs: nowMs,
        };
        changed = true;
      }
    }

    if (changed) {
      await getArenaStore().setJson(`arena:duel:state:${matchId}`, state, DUEL_TTL_SEC);
      await flushCheckpoint(
        state,
        {
          playerId: state.winnerId,
          itemId: null,
          action: state.winReason || 'finish',
          payload: { scoreA: state.scoreA, scoreB: state.scoreB },
        },
        true
      );
      await updateRatingsOnDuelEnd(state);
      await advanceRoundIfReady(tournament);
    }

    const snap = await toDuelPublicSnapshot(state, nowMs);
    if (changed) {
      await broadcastDuelAndSpectator(state, tournament, snap, true);
    }
    return snap;
  });
}
