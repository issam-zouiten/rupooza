import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/arena/auth';
import { getActiveTournament, getMemDb, getProfilesMap } from '@/lib/arena/repository';
import { getSupabaseServiceClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  const tournament = await getActiveTournament();
  const svc = getSupabaseServiceClient();

  if (svc) {
    const { data } = await svc
      .from('arena_cheat_flags')
      .select('*')
      .eq('tournament_id', tournament.id)
      .order('created_at', { ascending: false })
      .limit(100);

    const rows = data || [];
    const profiles = await getProfilesMap(rows.map((r: { user_id: string }) => r.user_id));
    return NextResponse.json({
      flags: rows.map((r: { user_id: string }) => {
        const p = profiles.get(r.user_id);
        return {
          ...r,
          display_name: p?.display_name || 'متسابق',
          country_flag: p?.country_flag || '🇲🇦',
        };
      }),
    });
  }

  const mem = getMemDb();
  return NextResponse.json({
    flags: mem.cheatFlags.map((f) => {
      const p = mem.profiles.get(f.user_id);
      return {
        ...f,
        display_name: p?.display_name || f.user_id,
        country_flag: p?.country_flag || '🇲🇦',
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  let body: { action?: 'review' | 'disqualify'; flagId?: string; userId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const tournament = await getActiveTournament();
  const svc = getSupabaseServiceClient();
  const mem = getMemDb();

  if (body.flagId) {
    if (svc) {
      await svc.from('arena_cheat_flags').update({ reviewed: true }).eq('id', body.flagId);
    } else {
      const f = mem.cheatFlags.find((x) => x.id === body.flagId);
      if (f) f.reviewed = true;
    }
  }

  if (body.action === 'disqualify' && body.userId) {
    if (svc) {
      await svc
        .from('arena_registrations')
        .update({ disqualified: true, qualified: false })
        .eq('tournament_id', tournament.id)
        .eq('user_id', body.userId);
    } else {
      const reg = mem.registrations.find(
        (r) => r.tournament_id === tournament.id && r.user_id === body.userId
      );
      if (reg) {
        reg.disqualified = true;
        reg.qualified = false;
      }
    }
  }

  return NextResponse.json({ ok: true });
}
