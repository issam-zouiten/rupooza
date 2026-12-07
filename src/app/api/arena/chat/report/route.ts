import { NextRequest, NextResponse } from 'next/server';
import { requireChatUser } from '@/lib/arena/auth';
import { getMemDb } from '@/lib/arena/repository';
import { isRateLimited } from '@/lib/arena/store';
import { getSupabaseServiceClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireChatUser(req);
  if ('error' in auth) return auth.error;

  if (await isRateLimited(`chatrep:${auth.user.userId}`, 5, 60)) {
    return NextResponse.json({ error: 'تم استلام بلاغاتك السابقة.' }, { status: 429 });
  }

  let body: { messageId?: string; reason?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بيانات غير صالحة.' }, { status: 400 });
  }

  const messageId = String(body.messageId || '').trim();
  if (!messageId) {
    return NextResponse.json({ error: 'معرف الرسالة مطلوب.' }, { status: 400 });
  }

  const reason = String(body.reason || 'إساءة في الدردشة').slice(0, 120);
  const svc = getSupabaseServiceClient();

  if (svc) {
    await svc.from('arena_chat_reports').insert({
      message_id: messageId,
      reporter_id: auth.user.userId,
      reason,
    });
  } else {
    const mem = getMemDb();
    const targetMsg = mem.chatMessages.find((m) => m.id === messageId);
    mem.chatReports.unshift({
      id: `rep-${Date.now()}`,
      message_id: messageId,
      reporter_id: auth.user.userId,
      reason,
      resolved: false,
      created_at: new Date().toISOString(),
      message_body: targetMsg?.body,
      message_author: targetMsg?.display_name,
      message_user_id: targetMsg?.user_id,
    });
  }

  return NextResponse.json({ reported: true });
}
