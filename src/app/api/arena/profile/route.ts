import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/arena/auth';
import { getSupabaseServiceClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: 'يجب تسجيل الدخول أولاً.' }, { status: 401 });
  }

  let body: { displayName?: string; countryFlag?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بيانات غير صالحة.' }, { status: 400 });
  }

  const displayName = String(body.displayName || '').trim().slice(0, 24);
  if (displayName.length < 2) {
    return NextResponse.json(
      { error: 'يجب أن يتكون الاسم من حرفين على الأقل (حد أقصى 24 حرفاً).' },
      { status: 400 }
    );
  }

  const countryFlag = String(body.countryFlag || '🇲🇦').trim().slice(0, 12) || '🇲🇦';

  const svc = getSupabaseServiceClient();
  if (svc) {
    // Only update safe display fields; role/mute/ban remain untouched
    const { error } = await svc.from('arena_profiles').upsert(
      {
        user_id: user.userId,
        display_name: displayName,
        country_flag: countryFlag,
      },
      { onConflict: 'user_id' }
    );

    // Ignore missing table if arena schema hasn't been migrated yet (auth.user_metadata still persists)
    if (error && !error.message.includes('arena_profiles')) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  return NextResponse.json({ displayName, countryFlag });
}
