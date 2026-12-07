import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/arena/auth';
import { getCategories, getMemDb } from '@/lib/arena/repository';
import { getSupabaseServiceClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;
  const categories = await getCategories(true);
  return NextResponse.json({ categories });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  let body: { slug?: string; name_ar?: string; description_ar?: string; accent_color?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const slug = String(body.slug || '').trim().toLowerCase();
  const name_ar = String(body.name_ar || '').trim();
  if (!slug || !name_ar) {
    return NextResponse.json({ error: 'Slug and Arabic name required' }, { status: 400 });
  }

  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data, error } = await svc
      .from('arena_categories')
      .insert({
        slug,
        name_ar,
        description_ar: body.description_ar || '',
        accent_color: body.accent_color || '#00E5FF',
      })
      .select('*')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ category: data }, { status: 201 });
  }

  const cat = {
    id: crypto.randomUUID(),
    slug,
    name_ar,
    description_ar: body.description_ar || '',
    accent_color: body.accent_color || '#00E5FF',
    is_active: true,
  };
  getMemDb().categories.push(cat);
  return NextResponse.json({ category: cat }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  let body: { id?: string; name_ar?: string; description_ar?: string; accent_color?: string; is_active?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (!body.id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data } = await svc
      .from('arena_categories')
      .update({
        ...(body.name_ar !== undefined ? { name_ar: body.name_ar } : {}),
        ...(body.description_ar !== undefined ? { description_ar: body.description_ar } : {}),
        ...(body.accent_color !== undefined ? { accent_color: body.accent_color } : {}),
        ...(body.is_active !== undefined ? { is_active: body.is_active } : {}),
      })
      .eq('id', body.id)
      .select('*')
      .single();
    return NextResponse.json({ category: data });
  }

  const cat = getMemDb().categories.find((c) => c.id === body.id);
  if (cat) {
    if (body.name_ar !== undefined) cat.name_ar = body.name_ar;
    if (body.description_ar !== undefined) cat.description_ar = body.description_ar;
    if (body.accent_color !== undefined) cat.accent_color = body.accent_color;
    if (body.is_active !== undefined) cat.is_active = body.is_active;
  }
  return NextResponse.json({ category: cat });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const svc = getSupabaseServiceClient();
  if (svc) {
    await svc.from('arena_categories').delete().eq('id', id);
  } else {
    const mem = getMemDb();
    mem.categories = mem.categories.filter((c) => c.id !== id);
  }
  return NextResponse.json({ deleted: true });
}
