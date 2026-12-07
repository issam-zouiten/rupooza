import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/arena/auth';
import {
  advanceRoundIfReady,
  buildKnockoutBracket,
  finalizeTournamentWinner,
  spawnNextWeekTournament,
} from '@/lib/arena/bracket';
import {
  getAllTournaments,
  getCategories,
  getItemsServer,
  getMemDb,
  listBracketMatches,
} from '@/lib/arena/repository';
import { getArenaStore } from '@/lib/arena/store';
import { DEFAULT_TOURNAMENT_CONFIG, type TournamentConfig, type TournamentStatus } from '@/lib/arena/types';
import { getSupabaseServiceClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  const tournaments = await getAllTournaments();
  const active = tournaments.find((t) => t.status !== 'finished') || tournaments[0];
  const matches = active ? await listBracketMatches(active.id) : [];

  return NextResponse.json({ tournaments, activeTournament: active, matches });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  let body: { title?: string; week_start?: string; config?: Partial<TournamentConfig> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const allItems = await getItemsServer();
  const categories = await getCategories();
  const config: TournamentConfig = { ...DEFAULT_TOURNAMENT_CONFIG, ...(body.config || {}) };
  const qIds = allItems.slice(0, config.qualifier_question_count).map((i) => i.id);
  const weekStart = body.week_start || new Date().toISOString().slice(0, 10);
  const title = body.title || `بطولة ساحة التحدي — ${weekStart}`;

  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data, error } = await svc
      .from('arena_tournaments')
      .insert({
        week_start: weekStart,
        title,
        status: 'registration',
        config,
        qualifier_item_ids: qIds,
        category_ids: categories.map((c) => c.id),
      })
      .select('*')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ tournament: data }, { status: 201 });
  }

  const mem = getMemDb();
  const created = {
    id: `30000000-0000-4000-8000-${String(mem.tournaments.length + 10).padStart(12, '0')}`,
    week_start: weekStart,
    title,
    status: 'registration' as TournamentStatus,
    current_round: 0,
    featured_match_id: null,
    config,
    qualifier_item_ids: qIds,
    category_ids: categories.map((c) => c.id),
    winner_id: null,
    archived_at: null,
    created_at: new Date().toISOString(),
  };
  mem.tournaments.unshift(created);
  return NextResponse.json({ tournament: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  let body: {
    tournamentId?: string;
    status?: TournamentStatus;
    title?: string;
    featured_match_id?: string | null;
    config?: Partial<TournamentConfig>;
    action?: 'build_bracket' | 'advance_round' | 'rewind_round' | 'force_winner' | 'archive_and_new_week';
    matchId?: string;
    winnerId?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const all = await getAllTournaments();
  const target = all.find((t) => t.id === body.tournamentId) || all[0];
  if (!target) {
    return NextResponse.json({ error: 'Tournament not found' }, { status: 404 });
  }

  const svc = getSupabaseServiceClient();
  const mem = getMemDb();

  // Manual bracket / phase control actions
  if (body.action === 'build_bracket') {
    const matches = await buildKnockoutBracket(target);
    return NextResponse.json({ ok: true, matchesCount: matches.length });
  }

  if (body.action === 'force_winner' && body.matchId && body.winnerId) {
    if (svc) {
      await svc
        .from('arena_bracket_matches')
        .update({ status: 'finished', winner_id: body.winnerId, ended_at: new Date().toISOString() })
        .eq('id', body.matchId);
    } else {
      const m = mem.matches.find((x) => x.id === body.matchId);
      if (m) {
        m.status = 'finished';
        m.winner_id = body.winnerId;
        m.ended_at = new Date().toISOString();
      }
    }
    await getArenaStore().del(`arena:duel:state:${body.matchId}`);
    const adv = await advanceRoundIfReady(target);
    return NextResponse.json({ ok: true, ...adv });
  }

  if (body.action === 'advance_round') {
    const matches = await listBracketMatches(target.id);
    const curRoundMatches = matches.filter((m) => m.round === target.current_round);
    for (const m of curRoundMatches) {
      if (m.status !== 'finished' && m.status !== 'walkover') {
        const winner = m.score_b > m.score_a ? m.player_b : m.player_a || m.player_b;
        if (svc) {
          await svc
            .from('arena_bracket_matches')
            .update({ status: 'finished', winner_id: winner, ended_at: new Date().toISOString() })
            .eq('id', m.id);
        } else {
          m.status = 'finished';
          m.winner_id = winner;
          m.ended_at = new Date().toISOString();
        }
      }
    }
    const adv = await advanceRoundIfReady(target);
    return NextResponse.json({ ok: true, ...adv });
  }

  if (body.action === 'rewind_round' && target.current_round > 1) {
    const prevRound = target.current_round - 1;
    if (svc) {
      await svc
        .from('arena_bracket_matches')
        .delete()
        .eq('tournament_id', target.id)
        .gt('round', prevRound);
      await svc
        .from('arena_tournaments')
        .update({ current_round: prevRound, status: 'live' })
        .eq('id', target.id);
    } else {
      mem.matches = mem.matches.filter(
        (m) => !(m.tournament_id === target.id && m.round > prevRound)
      );
      target.current_round = prevRound;
      target.status = 'live';
    }
    return NextResponse.json({ ok: true, currentRound: prevRound });
  }

  if (body.action === 'archive_and_new_week') {
    await finalizeTournamentWinner(target, body.winnerId || target.winner_id);
    const nextT = await spawnNextWeekTournament(target);
    return NextResponse.json({ ok: true, nextTournament: nextT });
  }

  const nextConfig = body.config ? { ...target.config, ...body.config } : target.config;
  const nextStatus = body.status || target.status;
  const nextTitle = body.title || target.title;
  const nextFeatured =
    body.featured_match_id !== undefined ? body.featured_match_id : target.featured_match_id;

  if (svc) {
    const { data } = await svc
      .from('arena_tournaments')
      .update({
        status: nextStatus,
        title: nextTitle,
        config: nextConfig,
        featured_match_id: nextFeatured,
      })
      .eq('id', target.id)
      .select('*')
      .single();
    return NextResponse.json({ tournament: data });
  }

  target.status = nextStatus;
  target.title = nextTitle;
  target.config = nextConfig;
  target.featured_match_id = nextFeatured;
  return NextResponse.json({ tournament: target });
}
