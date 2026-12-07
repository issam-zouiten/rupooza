import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/arena/auth';
import { getCategories, getItemsServer, getMemDb } from '@/lib/arena/repository';
import { getSupabaseServiceClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  const categoryId = new URL(req.url).searchParams.get('categoryId') || undefined;
  const items = await getItemsServer({ categoryId, includeInactive: true });
  return NextResponse.json({ items: items.slice(0, 120), total: items.length });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  let body: {
    action?: 'csv_import';
    csv?: string;
    category_id?: string;
    prompt_text?: string;
    image_url?: string | null;
    answers?: string[];
    difficulty?: 'easy' | 'medium' | 'hard';
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const cats = await getCategories(true);
  const catBySlug = new Map(cats.map((c) => [c.slug, c]));
  const catById = new Map(cats.map((c) => [c.id, c]));
  const svc = getSupabaseServiceClient();
  const mem = getMemDb();

  if (body.action === 'csv_import' && body.csv) {
    const lines = body.csv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const toInsert: {
      category_id: string;
      prompt_text: string;
      answers: string[];
      difficulty: 'easy' | 'medium' | 'hard';
      image_url: string | null;
    }[] = [];

    for (const line of lines) {
      if (line.toLowerCase().startsWith('category_slug,')) continue;
      const [slugRaw, promptRaw, answersRaw, diffRaw, imgRaw] = line.split(',').map((s) => s?.trim() || '');
      const cat = catBySlug.get(slugRaw) || cats[0];
      const answers = answersRaw
        .split('|')
        .map((a) => a.trim())
        .filter(Boolean);
      if (!cat || !promptRaw || answers.length === 0) continue;

      const diff = (['easy', 'medium', 'hard'].includes(diffRaw) ? diffRaw : 'medium') as
        | 'easy'
        | 'medium'
        | 'hard';

      toInsert.push({
        category_id: cat.id,
        prompt_text: promptRaw,
        answers,
        difficulty: diff,
        image_url: imgRaw || null,
      });
    }

    if (toInsert.length === 0) {
      return NextResponse.json({ error: 'لم يتم العثور على أسطر صالحة للاستيراد.' }, { status: 400 });
    }

    if (svc) {
      const { error } = await svc.from('arena_items').insert(toInsert);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    } else {
      for (const row of toInsert) {
        const cat = catById.get(row.category_id)!;
        mem.items.unshift({
          id: crypto.randomUUID(),
          category_id: row.category_id,
          category_name: cat.name_ar,
          category_color: cat.accent_color,
          prompt_text: row.prompt_text,
          image_url: row.image_url,
          answers: row.answers,
          difficulty: row.difficulty,
          is_active: true,
        });
      }
    }

    return NextResponse.json({ imported: toInsert.length }, { status: 201 });
  }

  const catId = body.category_id || cats[0]?.id;
  const promptText = String(body.prompt_text || '').trim();
  const answers = (body.answers || []).map((a) => a.trim()).filter(Boolean);
  if (!catId || !promptText || answers.length === 0) {
    return NextResponse.json({ error: 'الفئة والنص وإجابة واحدة على الأقل مطلوبة.' }, { status: 400 });
  }

  if (svc) {
    const { data, error } = await svc
      .from('arena_items')
      .insert({
        category_id: catId,
        prompt_text: promptText,
        image_url: body.image_url || null,
        answers,
        difficulty: body.difficulty || 'medium',
      })
      .select('*')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ item: data }, { status: 201 });
  }

  const cat = catById.get(catId) || cats[0];
  const created = {
    id: crypto.randomUUID(),
    category_id: catId,
    category_name: cat.name_ar,
    category_color: cat.accent_color,
    prompt_text: promptText,
    image_url: body.image_url || null,
    answers,
    difficulty: body.difficulty || 'medium',
    is_active: true,
  };
  mem.items.unshift(created);
  return NextResponse.json({ item: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;

  let body: {
    id?: string;
    prompt_text?: string;
    image_url?: string | null;
    answers?: string[];
    difficulty?: 'easy' | 'medium' | 'hard';
    is_active?: boolean;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (!body.id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data } = await svc
      .from('arena_items')
      .update({
        ...(body.prompt_text !== undefined ? { prompt_text: body.prompt_text } : {}),
        ...(body.image_url !== undefined ? { image_url: body.image_url } : {}),
        ...(body.answers !== undefined ? { answers: body.answers } : {}),
        ...(body.difficulty !== undefined ? { difficulty: body.difficulty } : {}),
        ...(body.is_active !== undefined ? { is_active: body.is_active } : {}),
      })
      .eq('id', body.id)
      .select('*')
      .single();
    return NextResponse.json({ item: data });
  }

  const item = getMemDb().items.find((i) => i.id === body.id);
  if (item) {
    if (body.prompt_text !== undefined) item.prompt_text = body.prompt_text;
    if (body.image_url !== undefined) item.image_url = body.image_url;
    if (body.answers !== undefined) item.answers = body.answers;
    if (body.difficulty !== undefined) item.difficulty = body.difficulty;
    if (body.is_active !== undefined) item.is_active = body.is_active;
  }
  return NextResponse.json({ item });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ('error' in auth) return auth.error;
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const svc = getSupabaseServiceClient();
  if (svc) {
    await svc.from('arena_items').delete().eq('id', id);
  } else {
    const mem = getMemDb();
    mem.items = mem.items.filter((i) => i.id !== id);
  }
  return NextResponse.json({ deleted: true });
}
