import { NextRequest, NextResponse } from 'next/server';
import { GAMES, isValidGameSlug, type GameSlug } from '@/lib/games';
import { getSupabaseClient } from '@/lib/supabase';
import type { ScoreEntry } from '@/lib/leaderboard';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const summary = searchParams.get('summary') === 'true';
  const game = searchParams.get('game');
  const limitRaw = Number(searchParams.get('limit') || '15');
  const limit = Math.max(1, Math.min(50, Number.isFinite(limitRaw) ? limitRaw : 15));

  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      summary ? { mode: 'local', topByGame: {} } : { mode: 'local', scores: [] },
      { status: 200 }
    );
  }

  try {
    if (summary) {
      const { data, error } = await supabase
        .from('game_top_scores')
        .select('*');

      if (!error && data) {
        const topByGame: Partial<Record<GameSlug, ScoreEntry>> = {};
        for (const row of data as ScoreEntry[]) {
          if (isValidGameSlug(row.game_slug)) {
            topByGame[row.game_slug] = row;
          }
        }
        return NextResponse.json({ mode: 'supabase', topByGame }, { status: 200 });
      }

      // Fallback query if view isn't created yet
      const topByGame: Partial<Record<GameSlug, ScoreEntry>> = {};
      await Promise.all(
        GAMES.map(async (g) => {
          const { data: rows } = await supabase
            .from('scores')
            .select('*')
            .eq('game_slug', g.slug)
            .order('score', { ascending: false })
            .order('created_at', { ascending: true })
            .limit(1);
          if (rows && rows[0]) {
            topByGame[g.slug] = rows[0] as ScoreEntry;
          }
        })
      );
      return NextResponse.json({ mode: 'supabase', topByGame }, { status: 200 });
    }

    if (!game || !isValidGameSlug(game)) {
      return NextResponse.json({ error: 'Invalid or missing game slug' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('scores')
      .select('*')
      .eq('game_slug', game)
      .order('score', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(limit);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ mode: 'supabase', scores: data || [] }, { status: 200 });
  } catch {
    return NextResponse.json(
      summary ? { mode: 'local', topByGame: {} } : { mode: 'local', scores: [] },
      { status: 200 }
    );
  }
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const game_slug = String(body.game_slug || '');
  if (!isValidGameSlug(game_slug)) {
    return NextResponse.json({ error: 'Unsupported game_slug' }, { status: 400 });
  }

  const player_name = String(body.player_name || '')
    .trim()
    .slice(0, 24);
  if (!player_name) {
    return NextResponse.json({ error: 'Player name is required' }, { status: 400 });
  }

  const country_flag = String(body.country_flag || '🇲🇦').slice(0, 12) || '🇲🇦';
  const score = Math.max(0, Math.min(1000000, Math.round(Number(body.score) || 0)));
  const metric_label = String(body.metric_label || '').slice(0, 48);
  const accuracy = Math.max(0, Math.min(100, Math.round(Number(body.accuracy) || 0)));
  const duration_ms = Math.max(0, Math.min(3600000, Math.round(Number(body.duration_ms) || 0)));

  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ mode: 'local' }, { status: 200 });
  }

  try {
    const { data: inserted, error } = await supabase
      .from('scores')
      .insert({
        game_slug,
        player_name,
        country_flag,
        score,
        metric_label,
        accuracy,
        duration_ms,
      })
      .select('*')
      .single();

    if (error || !inserted) {
      return NextResponse.json({ error: error?.message || 'Insert failed' }, { status: 500 });
    }

    const { count } = await supabase
      .from('scores')
      .select('id', { count: 'exact', head: true })
      .eq('game_slug', game_slug)
      .gt('score', score);

    return NextResponse.json(
      { mode: 'supabase', entry: inserted, rank: (count ?? 0) + 1 },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ mode: 'local' }, { status: 200 });
  }
}
