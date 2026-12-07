import { NextRequest, NextResponse } from 'next/server';
import { containsArabicProfanity, sanitizeChatMessage } from '@/lib/arena/arabicMatch';
import { requireChatUser } from '@/lib/arena/auth';
import { arenaChannels, getRealtimeBus } from '@/lib/arena/realtime';
import {
  getActiveMatchForPlayer,
  getActiveTournament,
  getMemDb,
} from '@/lib/arena/repository';
import { getArenaStore, isRateLimited } from '@/lib/arena/store';
import type { ChatMessage } from '@/lib/arena/types';
import { getSupabaseServiceClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const RING_LIMIT = 50;

export async function GET() {
  const tournament = await getActiveTournament();
  const store = getArenaStore();
  const ringKey = `arena:chat:ring:${tournament.id}`;

  let messages = await store.getRingBuffer<ChatMessage>(ringKey, RING_LIMIT);

  if (messages.length === 0) {
    const svc = getSupabaseServiceClient();
    if (svc) {
      const { data } = await svc
        .from('arena_chat_messages')
        .select('id, tournament_id, user_id, display_name, country_flag, body, created_at')
        .eq('tournament_id', tournament.id)
        .eq('is_hidden', false)
        .order('created_at', { ascending: false })
        .limit(RING_LIMIT);
      if (data) {
        messages = (data as ChatMessage[]).reverse();
        for (const m of messages) {
          await store.pushRingBuffer(ringKey, m, RING_LIMIT);
        }
      }
    } else {
      messages = getMemDb()
        .chatMessages.filter((m) => m.tournament_id === tournament.id && !m.is_hidden)
        .slice(-RING_LIMIT);
    }
  }

  return NextResponse.json(
    {
      tournamentId: tournament.id,
      slowModeSec: tournament.config.chat_slow_mode_sec || 0,
      messages: messages.filter((m) => !m.is_hidden),
    },
    { headers: { 'Cache-Control': 'public, s-maxage=2, stale-while-revalidate=4' } }
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireChatUser(req);
  if ('error' in auth) return auth.error;
  const { user } = auth;

  const tournament = await getActiveTournament();

  // Strict separation: active duelists cannot post in spectator chat
  if (tournament.status === 'live') {
    const activeMatch = await getActiveMatchForPlayer(tournament.id, user.userId);
    if (activeMatch && activeMatch.status === 'live') {
      return NextResponse.json(
        { error: 'اللاعبون داخل مواجهة نشطة ممنوعون من دخول دردشة الجمهور.' },
        { status: 403 }
      );
    }
  }

  const minWindow = Math.max(2, tournament.config.chat_slow_mode_sec || 0);
  if (await isRateLimited(`chat:${tournament.id}:${user.userId}`, 1, minWindow)) {
    return NextResponse.json(
      { error: `الرجاء الانتظار ${minWindow} ثوانٍ بين كل رسالة.` },
      { status: 429 }
    );
  }

  let bodyJson: { body?: string };
  try {
    bodyJson = await req.json();
  } catch {
    return NextResponse.json({ error: 'بيانات غير صالحة.' }, { status: 400 });
  }

  const cleanBody = sanitizeChatMessage(bodyJson.body || '');
  if (!cleanBody) {
    return NextResponse.json({ error: 'الرسالة فارغة.' }, { status: 400 });
  }
  if (containsArabicProfanity(cleanBody)) {
    return NextResponse.json(
      { error: 'تم منع الرسالة لاحتوائها على ألفاظ غير لائقة.' },
      { status: 400 }
    );
  }

  const msg: ChatMessage = {
    id: crypto.randomUUID(),
    tournament_id: tournament.id,
    user_id: user.userId,
    display_name: user.profile.display_name,
    country_flag: user.profile.country_flag,
    body: cleanBody,
    is_hidden: false,
    created_at: new Date().toISOString(),
  };

  const store = getArenaStore();
  const ringKey = `arena:chat:ring:${tournament.id}`;
  const batchKey = `arena:chat:pending:${tournament.id}`;

  await store.pushRingBuffer(ringKey, msg, RING_LIMIT);
  const queueLen = await store.enqueueBatch(batchKey, msg);

  // Flush to Postgres in batches of 10 (or keep in memory if demo)
  const svc = getSupabaseServiceClient();
  if (svc) {
    if (queueLen >= 10) {
      const batch = await store.drainBatch<ChatMessage>(batchKey, 20);
      if (batch.length > 0) {
        await svc.from('arena_chat_messages').insert(
          batch.map((m) => ({
            id: m.id,
            tournament_id: m.tournament_id,
            user_id: m.user_id,
            display_name: m.display_name,
            country_flag: m.country_flag,
            body: m.body,
            created_at: m.created_at,
          }))
        );
      }
    }
  } else {
    getMemDb().chatMessages.push(msg);
  }

  await getRealtimeBus().publish(arenaChannels.chatChannel(tournament.id), 'chat_msg', msg);

  return NextResponse.json({ message: msg }, { status: 201 });
}
