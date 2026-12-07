import { getSupabaseServiceClient } from '@/lib/supabase';
import { getArenaStore } from './store';
import {
  getAllTournaments,
  getCategories,
  getItemsServer,
  getMemDb,
  getProfilesMap,
  listBracketMatches,
  listRegistrationsRanked,
} from './repository';
import { getWeekScheduleDates } from './schedule';
import {
  DEFAULT_TOURNAMENT_CONFIG,
  type ArenaCategory,
  type ArenaPlayerSlot,
  type ArenaRegistration,
  type ArenaTournament,
  type BracketMatch,
  type LiveDuelState,
} from './types';

/**
 * Generates standard knockout seed pairings so #1 and #2 only meet in the final.
 * e.g. size=8 -> [[1,8],[4,5],[2,7],[3,6]]
 */
export function generateSeedOrder(size: number): [number, number][] {
  let order = [1, 2];
  while (order.length < size) {
    const nextSum = order.length * 2 + 1;
    const expanded: number[] = [];
    for (const seed of order) {
      expanded.push(seed, nextSum - seed);
    }
    order = expanded;
  }
  const pairs: [number, number][] = [];
  for (let i = 0; i < order.length; i += 2) {
    pairs.push([order[i], order[i + 1]]);
  }
  return pairs;
}

export function totalRoundsForBracket(size: 32 | 64 | 128): number {
  return Math.round(Math.log2(size));
}

export async function buildKnockoutBracket(
  tournament: ArenaTournament
): Promise<BracketMatch[]> {
  const bracketSize = ([32, 64, 128].includes(tournament.config.bracket_size)
    ? tournament.config.bracket_size
    : 64) as 32 | 64 | 128;

  const ranked = await listRegistrationsRanked(tournament.id, bracketSize);
  const categories = await getCategories();
  const seedMap = new Map<number, ArenaRegistration>();

  ranked.forEach((reg, idx) => {
    reg.seed = idx + 1;
    reg.qualified = true;
    seedMap.set(idx + 1, reg);
  });

  const svc = getSupabaseServiceClient();
  if (svc) {
    await svc
      .from('arena_registrations')
      .update({ qualified: false, seed: null })
      .eq('tournament_id', tournament.id);

    await Promise.all(
      ranked.map((reg) =>
        svc
          .from('arena_registrations')
          .update({ qualified: true, seed: reg.seed })
          .eq('id', reg.id)
      )
    );
  } else {
    const mem = getMemDb();
    for (const r of mem.registrations) {
      if (r.tournament_id === tournament.id) {
        const matched = ranked.find((x) => x.id === r.id);
        r.qualified = Boolean(matched);
        r.seed = matched ? matched.seed : null;
      }
    }
  }

  const pairings = generateSeedOrder(bracketSize);
  const clockMs = (tournament.config.duel_clock_sec || 45) * 1000;
  const activeCats: ArenaCategory[] =
    categories.length > 0
      ? categories
      : [
          {
            id: '10000000-0000-4000-8000-000000000001',
            slug: 'general',
            name_ar: 'تحدي عام',
            description_ar: '',
            accent_color: '#00E5FF',
            is_active: true,
          },
        ];

  const createdMatches: BracketMatch[] = [];

  for (let i = 0; i < pairings.length; i++) {
    const [seedA, seedB] = pairings[i];
    const regA = seedMap.get(seedA) || null;
    const regB = seedMap.get(seedB) || null;
    const cat = activeCats[i % activeCats.length];

    const isBye = (regA && !regB) || (!regA && regB) || (!regA && !regB);
    const autoWinner = regA && !regB ? regA.user_id : !regA && regB ? regB.user_id : null;

    const match: BracketMatch = {
      id: svc ? crypto.randomUUID() : `match-${tournament.id.slice(0, 6)}-r1-s${i + 1}`,
      tournament_id: tournament.id,
      round: 1,
      slot: i + 1,
      category_id: cat.id,
      category_name: cat.name_ar,
      player_a: regA?.user_id || null,
      player_b: regB?.user_id || null,
      player_a_profile: regA
        ? {
            userId: regA.user_id,
            displayName: regA.display_name || `متحدي #${seedA}`,
            flag: regA.country_flag || '🇲🇦',
            seed: seedA,
          }
        : null,
      player_b_profile: regB
        ? {
            userId: regB.user_id,
            displayName: regB.display_name || `متحدي #${seedB}`,
            flag: regB.country_flag || '🇸🇦',
            seed: seedB,
          }
        : null,
      winner_id: autoWinner,
      score_a: 0,
      score_b: 0,
      clock_a_ms: clockMs,
      clock_b_ms: clockMs,
      status: isBye ? 'walkover' : 'pending',
      started_at: isBye ? new Date().toISOString() : null,
      ended_at: isBye ? new Date().toISOString() : null,
    };
    createdMatches.push(match);
  }

  const featured =
    createdMatches.find((m) => m.status === 'pending') || createdMatches[0] || null;

  if (svc) {
    await svc
      .from('arena_bracket_matches')
      .delete()
      .eq('tournament_id', tournament.id);

    await svc.from('arena_bracket_matches').insert(
      createdMatches.map((m) => ({
        id: m.id,
        tournament_id: m.tournament_id,
        round: m.round,
        slot: m.slot,
        category_id: m.category_id,
        player_a: m.player_a,
        player_b: m.player_b,
        winner_id: m.winner_id,
        score_a: m.score_a,
        score_b: m.score_b,
        clock_a_ms: m.clock_a_ms,
        clock_b_ms: m.clock_b_ms,
        status: m.status,
        started_at: m.started_at,
        ended_at: m.ended_at,
      }))
    );

    await svc
      .from('arena_tournaments')
      .update({
        status: 'live',
        current_round: 1,
        featured_match_id: featured?.id || null,
      })
      .eq('id', tournament.id);
  } else {
    const mem = getMemDb();
    mem.matches = mem.matches.filter((m) => m.tournament_id !== tournament.id);
    mem.matches.push(...createdMatches);
    const t = mem.tournaments.find((x) => x.id === tournament.id);
    if (t) {
      t.status = 'live';
      t.current_round = 1;
      t.featured_match_id = featured?.id || null;
    }
  }

  return createdMatches;
}

export async function finalizeTournamentWinner(
  tournament: ArenaTournament,
  winnerId: string | null
): Promise<void> {
  const svc = getSupabaseServiceClient();
  const profileMap = winnerId ? await getProfilesMap([winnerId]) : new Map();
  const winnerProf = winnerId ? profileMap.get(winnerId) : undefined;
  const nowIso = new Date().toISOString();

  if (svc) {
    await svc
      .from('arena_tournaments')
      .update({
        status: 'finished',
        winner_id: winnerId,
        archived_at: nowIso,
      })
      .eq('id', tournament.id);

    if (winnerId) {
      const { data: existingHof } = await svc
        .from('arena_hall_of_fame')
        .select('*')
        .eq('user_id', winnerId)
        .maybeSingle();

      await svc.from('arena_hall_of_fame').upsert({
        user_id: winnerId,
        display_name: winnerProf?.display_name || 'بطل الساحة',
        country_flag: winnerProf?.country_flag || '🇲🇦',
        titles: (existingHof?.titles || 0) + 1,
        wins: (existingHof?.wins || 0) + 1,
        duels_played: (existingHof?.duels_played || 0) + 1,
        rating: (existingHof?.rating || 1200) + 75,
        last_title_week: tournament.week_start,
        updated_at: nowIso,
      });
    }
  } else {
    const mem = getMemDb();
    const t = mem.tournaments.find((x) => x.id === tournament.id);
    if (t) {
      t.status = 'finished';
      t.winner_id = winnerId;
      t.winner_name = winnerProf?.display_name || null;
      t.winner_flag = winnerProf?.country_flag || null;
      t.archived_at = nowIso;
    }
    if (winnerId) {
      const hof = mem.hallOfFame.find((h) => h.user_id === winnerId);
      if (hof) {
        hof.titles += 1;
        hof.rating += 75;
        hof.last_title_week = tournament.week_start;
      } else {
        mem.hallOfFame.push({
          user_id: winnerId,
          display_name: winnerProf?.display_name || 'بطل الساحة',
          country_flag: winnerProf?.country_flag || '🇲🇦',
          titles: 1,
          wins: 1,
          duels_played: 1,
          rating: 1275,
          last_title_week: tournament.week_start,
        });
      }
    }
  }
}

export async function spawnNextWeekTournament(prevTournament: ArenaTournament): Promise<ArenaTournament> {
  const prevMonday = new Date(`${prevTournament.week_start}T00:00:00Z`);
  const nextMonday = new Date(prevMonday.getTime() + 7 * 86400000).toISOString().slice(0, 10);
  const allItems = await getItemsServer();
  const categories = await getCategories();

  // Pick a fresh 30-item batch excluding last week's items where possible
  const prevSet = new Set(prevTournament.qualifier_item_ids);
  const freshPool = allItems.filter((it) => !prevSet.has(it.id));
  const selectedItems = (freshPool.length >= 30 ? freshPool : allItems)
    .slice(0, prevTournament.config.qualifier_question_count || 30)
    .map((it) => it.id);

  const nextTitle = `بطولة ساحة التحدي — أسبوع ${nextMonday}`;
  const svc = getSupabaseServiceClient();

  if (svc) {
    const { data } = await svc
      .from('arena_tournaments')
      .insert({
        week_start: nextMonday,
        title: nextTitle,
        status: 'registration',
        current_round: 0,
        config: prevTournament.config || DEFAULT_TOURNAMENT_CONFIG,
        qualifier_item_ids: selectedItems,
        category_ids: categories.map((c) => c.id),
      })
      .select('*')
      .single();
    if (data) return data as unknown as ArenaTournament;
  }

  const mem = getMemDb();
  const created: ArenaTournament = {
    id: `30000000-0000-4000-8000-${String(mem.tournaments.length + 1).padStart(12, '0')}`,
    week_start: nextMonday,
    title: nextTitle,
    status: 'registration',
    current_round: 0,
    featured_match_id: null,
    config: { ...prevTournament.config },
    qualifier_item_ids: selectedItems,
    category_ids: categories.map((c) => c.id),
    winner_id: null,
    archived_at: null,
    created_at: new Date().toISOString(),
  };
  mem.tournaments.push(created);
  return created;
}

/**
 * Checks if current round matches are all settled; if so, advances to next round
 * or crowns champion and spins up next week.
 */
export async function advanceRoundIfReady(tournament: ArenaTournament): Promise<{
  advanced: boolean;
  newRound?: number;
  finished?: boolean;
}> {
  if (tournament.status !== 'live' || tournament.current_round < 1) {
    return { advanced: false };
  }

  const allMatches = await listBracketMatches(tournament.id);
  const roundMatches = allMatches
    .filter((m) => m.round === tournament.current_round)
    .sort((a, b) => a.slot - b.slot);

  if (roundMatches.length === 0) return { advanced: false };
  const allDone = roundMatches.every((m) => m.status === 'finished' || m.status === 'walkover');
  if (!allDone) return { advanced: false };

  if (roundMatches.length === 1) {
    const finalMatch = roundMatches[0];
    await finalizeTournamentWinner(tournament, finalMatch.winner_id);
    await spawnNextWeekTournament(tournament);
    return { advanced: true, finished: true };
  }

  const categories = await getCategories();
  const clockMs = (tournament.config.duel_clock_sec || 45) * 1000;
  const nextRound = tournament.current_round + 1;
  const profiles = await getProfilesMap(
    roundMatches.map((m) => m.winner_id!).filter(Boolean)
  );

  const nextMatches: BracketMatch[] = [];
  for (let i = 0; i < roundMatches.length; i += 2) {
    const left = roundMatches[i];
    const right = roundMatches[i + 1];
    const pA = left?.winner_id || null;
    const pB = right?.winner_id || null;
    const slot = Math.floor(i / 2) + 1;
    const cat = categories[(nextRound + slot) % Math.max(1, categories.length)];

    const isBye = (pA && !pB) || (!pA && pB) || (!pA && !pB);
    const autoWinner = pA && !pB ? pA : !pA && pB ? pB : null;

    const profToSlot = (uid: string | null, prev?: ArenaPlayerSlot | null): ArenaPlayerSlot | null => {
      if (!uid) return null;
      const p = profiles.get(uid);
      return {
        userId: uid,
        displayName: p?.display_name || prev?.displayName || 'متأهل',
        flag: p?.country_flag || prev?.flag || '🇲🇦',
        seed: prev?.seed ?? null,
      };
    };

    nextMatches.push({
      id: getSupabaseServiceClient()
        ? crypto.randomUUID()
        : `match-${tournament.id.slice(0, 6)}-r${nextRound}-s${slot}`,
      tournament_id: tournament.id,
      round: nextRound,
      slot,
      category_id: cat?.id || null,
      category_name: cat?.name_ar || 'تحدي عام',
      player_a: pA,
      player_b: pB,
      player_a_profile: profToSlot(pA, left?.winner_id === left?.player_a ? left.player_a_profile : left?.player_b_profile),
      player_b_profile: profToSlot(pB, right?.winner_id === right?.player_a ? right.player_a_profile : right?.player_b_profile),
      winner_id: autoWinner,
      score_a: 0,
      score_b: 0,
      clock_a_ms: clockMs,
      clock_b_ms: clockMs,
      status: isBye ? 'walkover' : 'pending',
      started_at: isBye ? new Date().toISOString() : null,
      ended_at: isBye ? new Date().toISOString() : null,
    });
  }

  const featured = nextMatches.find((m) => m.status === 'pending') || nextMatches[0] || null;
  const svc = getSupabaseServiceClient();
  if (svc) {
    await svc.from('arena_bracket_matches').insert(
      nextMatches.map((m) => ({
        id: m.id,
        tournament_id: m.tournament_id,
        round: m.round,
        slot: m.slot,
        category_id: m.category_id,
        player_a: m.player_a,
        player_b: m.player_b,
        winner_id: m.winner_id,
        score_a: m.score_a,
        score_b: m.score_b,
        clock_a_ms: m.clock_a_ms,
        clock_b_ms: m.clock_b_ms,
        status: m.status,
        started_at: m.started_at,
        ended_at: m.ended_at,
      }))
    );

    await svc
      .from('arena_tournaments')
      .update({ current_round: nextRound, featured_match_id: featured?.id || null })
      .eq('id', tournament.id);
  } else {
    const mem = getMemDb();
    mem.matches.push(...nextMatches);
    const t = mem.tournaments.find((x) => x.id === tournament.id);
    if (t) {
      t.current_round = nextRound;
      t.featured_match_id = featured?.id || null;
    }
  }

  return { advanced: true, newRound: nextRound };
}

/**
 * Enforces round time caps & walkovers so rounds can never stall, and runs scheduled phase checks.
 */
export async function runSchedulerSweep(nowMs = Date.now()): Promise<{ actions: string[] }> {
  const actions: string[] = [];
  const all = await getAllTournaments();
  const active = all.find((t) => t.status !== 'finished');
  if (!active) return { actions };

  const sched = getWeekScheduleDates(active);
  const svc = getSupabaseServiceClient();

  if (active.status === 'registration' && nowMs >= sched.qualifierStart.getTime()) {
    if (svc) {
      await svc.from('arena_tournaments').update({ status: 'qualifier' }).eq('id', active.id);
    } else {
      active.status = 'qualifier';
    }
    actions.push(`transition:${active.id}:registration->qualifier`);
    return { actions };
  }

  if (active.status === 'qualifier' && nowMs >= sched.liveStart.getTime()) {
    await buildKnockoutBracket(active);
    actions.push(`transition:${active.id}:qualifier->live`);
    return { actions };
  }

  if (active.status === 'live') {
    const matches = await listBracketMatches(active.id);
    const currentMatches = matches.filter((m) => m.round === active.current_round);
    const store = getArenaStore();
    const roundCapMs = (active.config.round_cap_sec || 360) * 1000;
    const walkoverMs = (active.config.walkover_sec || 60) * 1000;

    for (const m of currentMatches) {
      if (m.status === 'finished' || m.status === 'walkover') continue;

      const hot = await store.getJson<LiveDuelState>(`arena:duel:state:${m.id}`);
      const refStart = hot?.startedAt || hot?.openedAt || (m.started_at ? new Date(m.started_at).getTime() : null);

      if (hot && hot.status === 'waiting' && nowMs - hot.openedAt >= walkoverMs) {
        const winner = hot.connectedA && !hot.connectedB ? hot.playerA.userId : hot.playerB.userId;
        hot.status = 'walkover';
        hot.winnerId = winner;
        hot.winReason = 'walkover';
        await store.setJson(`arena:duel:state:${m.id}`, hot, 3600);
        await persistMatchSettlement(m.id, 'walkover', winner, hot.scoreA, hot.scoreB, hot.clockAMs, hot.clockBMs);
        actions.push(`walkover:${m.id}`);
      } else if (refStart && nowMs - refStart >= roundCapMs) {
        const scoreA = hot ? hot.scoreA : m.score_a;
        const scoreB = hot ? hot.scoreB : m.score_b;
        const clockA = hot ? hot.clockAMs : m.clock_a_ms;
        const clockB = hot ? hot.clockBMs : m.clock_b_ms;
        // Tie-break rule: most correct answers, then highest remaining clock, then player A (higher seed)
        const winner =
          scoreA > scoreB
            ? m.player_a
            : scoreB > scoreA
            ? m.player_b
            : clockA >= clockB
            ? m.player_a
            : m.player_b;
        if (hot) {
          hot.status = 'finished';
          hot.winnerId = winner;
          hot.winReason = 'tiebreak';
          await store.setJson(`arena:duel:state:${m.id}`, hot, 3600);
        }
        await persistMatchSettlement(m.id, 'finished', winner, scoreA, scoreB, clockA, clockB);
        actions.push(`tiebreak:${m.id}`);
      }
    }

    const adv = await advanceRoundIfReady(active);
    if (adv.advanced) {
      actions.push(adv.finished ? `finished:${active.id}` : `round_advance:${adv.newRound}`);
    }
  }

  return { actions };
}

async function persistMatchSettlement(
  matchId: string,
  status: 'finished' | 'walkover',
  winnerId: string | null,
  scoreA: number,
  scoreB: number,
  clockAMs: number,
  clockBMs: number
) {
  const nowIso = new Date().toISOString();
  const svc = getSupabaseServiceClient();
  if (svc) {
    await svc
      .from('arena_bracket_matches')
      .update({
        status,
        winner_id: winnerId,
        score_a: scoreA,
        score_b: scoreB,
        clock_a_ms: clockAMs,
        clock_b_ms: clockBMs,
        ended_at: nowIso,
      })
      .eq('id', matchId);
  } else {
    const m = getMemDb().matches.find((x) => x.id === matchId);
    if (m) {
      m.status = status;
      m.winner_id = winnerId;
      m.score_a = scoreA;
      m.score_b = scoreB;
      m.clock_a_ms = clockAMs;
      m.clock_b_ms = clockBMs;
      m.ended_at = nowIso;
    }
  }
}
