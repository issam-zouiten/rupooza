import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/arena/auth';
import { getSupabaseServiceClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 3 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'ملف الصورة مطلوب.' }, { status: 400 });
  }
  if (!file.type.startsWith('image/')) {
    return NextResponse.json({ error: 'يُسمح بملفات الصور فقط.' }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'الحجم الأقصى للصورة هو 3MB.' }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const svc = getSupabaseServiceClient();

  if (!svc) {
    return NextResponse.json(
      { error: 'خدمة رفع الصور غير مفعّلة حالياً.' },
      { status: 503 }
    );
  }

  const ext = (file.name.split('.').pop() || 'png').replace(/[^a-z0-9]/gi, '').slice(0, 6);
  const path = `questions/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await svc.storage.from('arena-media').upload(path, buffer, {
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const { data: pub } = svc.storage.from('arena-media').getPublicUrl(path);
  return NextResponse.json({ url: pub.publicUrl, storage: 'supabase' }, { status: 201 });
}
