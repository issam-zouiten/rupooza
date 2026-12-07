import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/arena/auth';
import { getActiveTournament, getMemDb } from '@/lib/arena/repository';
import { getArenaStore } from '@/lib/arena/store';
import { getSupabaseServiceClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  const tournament = await getActiveTournament();
  const svc = getSupabaseServiceClient();

  if (svc) {
    const [{ data: messages }, { data: reports }] = await Promise.all([
      svc
        .from('arena_chat_messages')
        .select('*')
        .eq('tournament_id', tournament.id)
        .order('created_at', { ascending: false })
        .limit(50),
      svc
        .from('arena_chat_reports')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
    ]);
    return NextResponse.json({ messages: messages || [], reports: reports || [] });
  }

  const mem = getMemDb();
  return NextResponse.json({
    messages: mem.chatMessages.slice(-50).reverse(),
    reports: mem.chatReports.slice(0, 50),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  let body: {
    action?: 'hide_message' | 'unhide_message' | 'mute_user' | 'ban_user' | 'resolve_report';
    messageId?: string;
    userId?: string;
    reportId?: string;
    muteMinutes?: number;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const svc = getSupabaseServiceClient();
  const mem = getMemDb();
  const tournament = await getActiveTournament();

  if ((body.action === 'hide_message' || body.action === 'unhide_message') && body.messageId) {
    const hidden = body.action === 'hide_message';
    if (svc) {
      await svc.from('arena_chat_messages').update({ is_hidden: hidden }).eq('id', body.messageId);
    } else {
      const m = mem.chatMessages.find((x) => x.id === body.messageId);
      if (m) m.is_hidden = hidden;
    }
    // Clear Redis ring cache so hidden messages disappear immediately
    await getArenaStore().del(`arena:chat:ring:${tournament.id}`);
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'mute_user' && body.userId) {
    const until = new Date(Date.now() + (body.muteMinutes || 30) * 60000).toISOString();
    if (svc) {
      await svc
        .from('arena_profiles')
        .update({ is_muted: true, muted_until: until })
        .eq('user_id', body.userId);
    } else {
      const p = mem.profiles.get(body.userId);
      if (p) {
        p.is_muted = true;
        p.muted_until = until;
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'ban_user' && body.userId) {
    if (svc) {
      await svc.from('arena_profiles').update({ is_banned: true }).eq('user_id', body.userId);
    } else {
      const p = mem.profiles.get(body.userId);
      if (p) p.is_banned = true;
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'resolve_report' && body.reportId) {
    if (svc) {
      await svc.from('arena_chat_reports').update({ resolved: true }).eq('id', body.reportId);
    } else {
      const r = mem.chatReports.find((x) => x.id === body.reportId);
      if (r) r.resolved = true;
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown moderation action' }, { status: 400 });
}
