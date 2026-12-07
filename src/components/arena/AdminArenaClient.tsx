'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Ban,
  Check,
  Database,
  EyeOff,
  FileSpreadsheet,
  FolderPlus,
  ImagePlus,
  Lock,
  MessageSquareWarning,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Sliders,
  Trash2,
  Trophy,
  VolumeX,
} from 'lucide-react';
import type {
  ArenaCategory,
  ArenaItemAdmin,
  ArenaTournament,
  BracketMatch,
  ChatMessage,
  ChatReport,
  CheatFlag,
  TournamentStatus,
} from '@/lib/arena/types';
import { useArenaAuth } from './ArenaAuthContext';

export function AdminArenaClient() {
  const { user, loading: authLoading, authHeaders, openAuthModal } = useArenaAuth();
  const [tab, setTab] = useState<'tournaments' | 'items' | 'moderation' | 'cheats'>('tournaments');
  const [notice, setNotice] = useState<string | null>(null);

  const [tournaments, setTournaments] = useState<ArenaTournament[]>([]);
  const [activeT, setActiveT] = useState<ArenaTournament | null>(null);
  const [matches, setMatches] = useState<BracketMatch[]>([]);

  const [categories, setCategories] = useState<ArenaCategory[]>([]);
  const [items, setItems] = useState<ArenaItemAdmin[]>([]);
  const [selectedCat, setSelectedCat] = useState('');

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reports, setReports] = useState<ChatReport[]>([]);
  const [flags, setFlags] = useState<CheatFlag[]>([]);

  // Form states
  const [newCatSlug, setNewCatSlug] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newAnswers, setNewAnswers] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [csvText, setCsvText] = useState('');

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const loadAll = useCallback(async () => {
    if (!user?.isAdmin) return;
    const h = authHeaders();
    const [tRes, cRes, iRes, mRes, fRes] = await Promise.all([
      fetch('/api/admin/arena/tournaments', { headers: h, cache: 'no-store' }),
      fetch('/api/admin/arena/categories', { headers: h, cache: 'no-store' }),
      fetch(`/api/admin/arena/items${selectedCat ? `?categoryId=${selectedCat}` : ''}`, {
        headers: h,
        cache: 'no-store',
      }),
      fetch('/api/admin/arena/moderation', { headers: h, cache: 'no-store' }),
      fetch('/api/admin/arena/cheats', { headers: h, cache: 'no-store' }),
    ]);

    if (tRes.ok) {
      const tj = await tRes.json();
      setTournaments(tj.tournaments || []);
      setActiveT(tj.activeTournament || null);
      setMatches(tj.matches || []);
    }
    if (cRes.ok) {
      const cj = await cRes.json();
      setCategories(cj.categories || []);
    }
    if (iRes.ok) {
      const ij = await iRes.json();
      setItems(ij.items || []);
    }
    if (mRes.ok) {
      const mj = await mRes.json();
      setMessages(mj.messages || []);
      setReports(mj.reports || []);
    }
    if (fRes.ok) {
      const fj = await fRes.json();
      setFlags(fj.flags || []);
    }
  }, [user?.isAdmin, authHeaders, selectedCat]);

  useEffect(() => {
    if (!authLoading && user?.isAdmin) {
      loadAll();
    }
  }, [authLoading, user?.isAdmin, loadAll]);

  const patchTournament = async (payload: Record<string, unknown>, msg: string) => {
    const res = await fetch('/api/admin/arena/tournaments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ tournamentId: activeT?.id, ...payload }),
    });
    if (res.ok) {
      flash(msg);
      await loadAll();
    }
  };

  const handleImageUpload = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/admin/arena/upload', {
      method: 'POST',
      headers: authHeaders(),
      body: fd,
    });
    const json = await res.json();
    if (res.ok && json.url) {
      setNewImageUrl(json.url);
      flash('تم رفع الصورة بنجاح.');
    } else {
      flash(json.error || 'تعذر رفع الصورة.');
    }
  };

  if (authLoading) {
    return (
      <div className="arcade-card flex h-64 items-center justify-center rounded-3xl border border-white/15">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-arcade-yellow border-t-transparent" />
      </div>
    );
  }

  if (!user || !user.isAdmin) {
    return (
      <div className="arcade-card mx-auto max-w-lg space-y-4 rounded-3xl border border-arcade-pink/50 p-8 text-center">
        <Lock className="mx-auto h-12 w-12 text-arcade-pink" />
        <h1 className="text-2xl font-black text-white">لوحة تحكم مشرفي الساحة</h1>
        <p className="text-sm font-bold text-white/75">
          الوصول مقصور على حسابات المشرفين (`role = admin` أو البريد المدرج في `ARENA_ADMIN_EMAILS`).
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('competitor')}
            className="arcade-btn rounded-2xl border border-white/35 bg-gradient-to-r from-[#FF1E8E] to-[#D60B72] px-6 py-3 text-sm font-black text-white"
          >
            تسجيل دخول المشرف
          </button>
          <Link
            href="/arena"
            className="rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-black text-white"
          >
            العودة للساحة
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="arcade-card flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-arcade-yellow/45 px-5 py-4">
        <div>
          <h1 className="arcade-text-shadow text-2xl font-black text-white">
            لوحة إدارة ساحة التحدي
          </h1>
          <p className="text-xs font-bold text-arcade-cyan">
            إدارة البطولات، بنك الأسئلة، رفع الصور، مراقبة الدردشة، وفحص الغش
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-black text-white hover:border-arcade-cyan"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>تحديث</span>
          </button>
          <Link
            href="/arena"
            className="rounded-xl border border-arcade-pink/50 bg-arcade-pink/15 px-3 py-2 text-xs font-black text-arcade-pink"
          >
            عرض الساحة
          </Link>
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl border border-arcade-green/50 bg-arcade-green/15 px-4 py-3 text-xs font-black text-arcade-green">
          {notice}
        </div>
      )}

      {/* Admin Section Tabs */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { id: 'tournaments', label: 'البطولات والجدول', icon: Trophy },
          { id: 'items', label: 'الفئات والأسئلة', icon: Database },
          { id: 'moderation', label: 'إدارة الدردشة', icon: MessageSquareWarning },
          { id: 'cheats', label: 'مراجعة الغش', icon: ShieldAlert },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`arcade-btn flex items-center justify-center gap-2 rounded-2xl border py-3 text-xs font-black sm:text-sm ${
                active
                  ? 'border-arcade-yellow bg-arcade-yellow text-[#110538]'
                  : 'border-white/15 bg-[#180B44] text-white/80'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: TOURNAMENTS & BRACKET CONTROLS */}
      {tab === 'tournaments' && activeT && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="arcade-card space-y-4 rounded-3xl border border-white/15 p-5 lg:col-span-6">
            <h2 className="flex items-center gap-2 text-lg font-black text-white">
              <Sliders className="h-5 w-5 text-arcade-cyan" />
              <span>إعدادات البطولة الحالية</span>
            </h2>

            <div className="space-y-3 text-xs font-bold">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0D042B]/80 p-3">
                <span className="text-white/70">المرحلة الحالية:</span>
                <div className="flex flex-wrap gap-1.5">
                  {(['registration', 'qualifier', 'live', 'finished'] as TournamentStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => patchTournament({ status: st }, `تم تحويل المرحلة إلى ${st}`)}
                      className={`rounded-xl px-2.5 py-1 font-black ${
                        activeT.status === st
                          ? 'bg-arcade-pink text-white'
                          : 'bg-white/10 text-white/70 hover:text-white'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/10 bg-[#0D042B]/80 p-3">
                  <div className="mb-1 text-white/60">عدد المتأهلين</div>
                  <div className="flex gap-1.5">
                    {([32, 64, 128] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() =>
                          patchTournament({ config: { bracket_size: sz } }, `تم ضبط الحجم على ${sz}`)
                        }
                        className={`num-western flex-1 rounded-lg py-1 font-black ${
                          activeT.config.bracket_size === sz
                            ? 'bg-arcade-cyan text-[#081224]'
                            : 'bg-white/10 text-white/75'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0D042B]/80 p-3">
                  <div className="mb-1 text-white/60">الوضع البطيء للدردشة</div>
                  <div className="flex gap-1.5">
                    {[0, 5, 10].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() =>
                          patchTournament(
                            { config: { chat_slow_mode_sec: sec } },
                            `تم ضبط الوضع البطيء: ${sec}s`
                          )
                        }
                        className={`num-western flex-1 rounded-lg py-1 font-black ${
                          activeT.config.chat_slow_mode_sec === sec
                            ? 'bg-arcade-yellow text-[#110538]'
                            : 'bg-white/10 text-white/75'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => patchTournament({ action: 'build_bracket' }, 'تم توليد جدول الـ 64 والانتقال للبث المباشر!')}
                  className="arcade-btn inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-gradient-to-r from-[#00FF87] to-[#00B86B] px-3.5 py-2 text-xs font-black text-[#061810]"
                >
                  <Plus className="h-4 w-4" />
                  <span>بناء الجدول وبدء المباشر</span>
                </button>
                <button
                  type="button"
                  onClick={() => patchTournament({ action: 'advance_round' }, 'تم حسم وتقدم الجولة التالية!')}
                  className="arcade-btn inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-arcade-cyan px-3.5 py-2 text-xs font-black text-[#081224]"
                >
                  <SkipForward className="h-4 w-4" />
                  <span>تقديم الجولة</span>
                </button>
                <button
                  type="button"
                  onClick={() => patchTournament({ action: 'rewind_round' }, 'تم التراجع خطوة للخلف في الجدول.')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-black text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>تراجع جولة</span>
                </button>
                <button
                  type="button"
                  onClick={() => patchTournament({ action: 'archive_and_new_week' }, 'تمت أرشفة الأسبوع وفتح بطولة جديدة!')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-arcade-pink/50 bg-arcade-pink/20 px-3.5 py-2 text-xs font-black text-arcade-pink"
                >
                  <Trophy className="h-4 w-4" />
                  <span>أرشفة وفتح أسبوع جديد</span>
                </button>
              </div>
            </div>
          </div>

          <div className="arcade-card space-y-3 rounded-3xl border border-white/15 p-5 lg:col-span-6">
            <h2 className="text-lg font-black text-white">
              إدارة المباريات المباشرة (<span className="num-western">{matches.length}</span>)
            </h2>
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {matches.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0D042B]/80 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-black text-white">
                      R{m.round} #{m.slot}: {m.player_a_profile?.displayName || 'أ'} ضد{' '}
                      {m.player_b_profile?.displayName || 'ب'}
                    </div>
                    <div className="text-[10px] font-bold text-arcade-cyan">
                      {m.status} • {m.category_name}
                    </div>
                  </div>
                  {m.status !== 'finished' && m.player_a && m.player_b && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          patchTournament(
                            { action: 'force_winner', matchId: m.id, winnerId: m.player_a },
                            'تم تأهيل اللاعب أ يدوياً'
                          )
                        }
                        className="rounded-lg bg-arcade-green/20 px-2 py-1 text-[10px] font-black text-arcade-green"
                      >
                        تأهيل أ
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patchTournament(
                            { action: 'force_winner', matchId: m.id, winnerId: m.player_b },
                            'تم تأهيل اللاعب ب يدوياً'
                          )
                        }
                        className="rounded-lg bg-arcade-yellow/20 px-2 py-1 text-[10px] font-black text-arcade-yellow"
                      >
                        تأهيل ب
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="text-[11px] font-bold text-white/50">
              إجمالي البطولات المسجلة في الأرشيف: <span className="num-western">{tournaments.length}</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORIES, ITEMS CRUD, IMAGE UPLOAD & CSV IMPORT */}
      {tab === 'items' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            {/* Add Category */}
            <div className="arcade-card space-y-3 rounded-3xl border border-white/15 p-5">
              <h3 className="flex items-center gap-2 text-base font-black text-white">
                <FolderPlus className="h-4 w-4 text-arcade-cyan" />
                <span>إضافة فئة جديدة</span>
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={newCatSlug}
                  onChange={(e) => setNewCatSlug(e.target.value)}
                  placeholder="slug (english)"
                  dir="ltr"
                  className="rounded-xl border border-white/15 bg-[#0D042B] px-3 py-2 text-xs font-bold text-white"
                />
                <input
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="الاسم بالعربية"
                  className="rounded-xl border border-white/15 bg-[#0D042B] px-3 py-2 text-xs font-bold text-white"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch('/api/admin/arena/categories', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...authHeaders() },
                    body: JSON.stringify({ slug: newCatSlug, name_ar: newCatName }),
                  });
                  if (res.ok) {
                    setNewCatSlug('');
                    setNewCatName('');
                    flash('تمت إضافة الفئة.');
                    loadAll();
                  }
                }}
                className="arcade-btn w-full rounded-xl bg-arcade-cyan py-2 text-xs font-black text-[#081224]"
              >
                حفظ الفئة
              </button>
            </div>

            {/* Add Item + Upload Image */}
            <div className="arcade-card space-y-3 rounded-3xl border border-white/15 p-5">
              <h3 className="flex items-center gap-2 text-base font-black text-white">
                <ImagePlus className="h-4 w-4 text-arcade-yellow" />
                <span>إضافة سؤال جديد (مع صورة اختيارية)</span>
              </h3>
              <select
                value={selectedCat || categories[0]?.id || ''}
                onChange={(e) => setSelectedCat(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#0D042B] px-3 py-2 text-xs font-bold text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_ar}
                  </option>
                ))}
              </select>
              <input
                value={newPrompt}
                onChange={(e) => setNewPrompt(e.target.value)}
                placeholder="نص السؤال..."
                className="w-full rounded-xl border border-white/15 bg-[#0D042B] px-3 py-2 text-xs font-bold text-white"
              />
              <input
                value={newAnswers}
                onChange={(e) => setNewAnswers(e.target.value)}
                placeholder="الإجابات المقبولة مفصولة بـ | (مثال: الرباط|Rabat)"
                className="w-full rounded-xl border border-white/15 bg-[#0D042B] px-3 py-2 text-xs font-bold text-white"
              />
              <div className="flex items-center gap-2">
                <input
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="رابط الصورة (أو ارفع ملفاً)"
                  dir="ltr"
                  className="flex-1 rounded-xl border border-white/15 bg-[#0D042B] px-3 py-2 text-xs font-bold text-white"
                />
                <label className="cursor-pointer rounded-xl border border-arcade-yellow/50 bg-arcade-yellow/15 px-3 py-2 text-xs font-black text-arcade-yellow">
                  رفع صورة
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageUpload(f);
                    }}
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch('/api/admin/arena/items', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...authHeaders() },
                    body: JSON.stringify({
                      category_id: selectedCat || categories[0]?.id,
                      prompt_text: newPrompt,
                      answers: newAnswers.split('|'),
                      image_url: newImageUrl || null,
                    }),
                  });
                  if (res.ok) {
                    setNewPrompt('');
                    setNewAnswers('');
                    setNewImageUrl('');
                    flash('تمت إضافة السؤال إلى البنك.');
                    loadAll();
                  }
                }}
                className="arcade-btn w-full rounded-xl bg-arcade-green py-2 text-xs font-black text-[#061810]"
              >
                إضافة السؤال
              </button>
            </div>

            {/* CSV Import */}
            <div className="arcade-card space-y-2.5 rounded-3xl border border-white/15 p-5">
              <h3 className="flex items-center gap-2 text-sm font-black text-white">
                <FileSpreadsheet className="h-4 w-4 text-arcade-pink" />
                <span>استيراد جماعي CSV</span>
              </h3>
              <textarea
                rows={3}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="arab-capitals,ما هي عاصمة الأردن؟,عمان|Amman,easy,"
                dir="ltr"
                className="w-full rounded-xl border border-white/15 bg-[#0D042B] p-2.5 text-[11px] font-bold text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch('/api/admin/arena/items', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...authHeaders() },
                    body: JSON.stringify({ action: 'csv_import', csv: csvText }),
                  });
                  const json = await res.json();
                  if (res.ok) {
                    setCsvText('');
                    flash(`تم استيراد ${json.imported} سؤالاً بنجاح.`);
                    loadAll();
                  } else {
                    flash(json.error || 'خطأ في CSV');
                  }
                }}
                className="arcade-btn w-full rounded-xl bg-arcade-pink py-2 text-xs font-black text-white"
              >
                تنفيذ استيراد CSV
              </button>
            </div>
          </div>

          <div className="arcade-card space-y-3 rounded-3xl border border-white/15 p-5 lg:col-span-7">
            <h3 className="text-base font-black text-white">
              قائمة الأسئلة (<span className="num-western">{items.length}</span>)
            </h3>
            <div className="max-h-[560px] space-y-2 overflow-y-auto">
              {items.map((it) => (
                <div
                  key={it.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-white/10 bg-[#0D042B]/80 p-3 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <span className="font-extrabold" style={{ color: it.category_color }}>
                      {it.category_name}
                    </span>
                    <p className="font-black text-white">{it.prompt_text}</p>
                    <p className="text-[11px] font-bold text-arcade-green">
                      الإجابات: {it.answers.join(' • ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/admin/arena/items?id=${it.id}`, {
                        method: 'DELETE',
                        headers: authHeaders(),
                      });
                      flash('تم حذف السؤال.');
                      loadAll();
                    }}
                    className="rounded-lg bg-white/5 p-1.5 text-white/50 hover:text-arcade-pink"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CHAT MODERATION */}
      {tab === 'moderation' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="arcade-card space-y-3 rounded-3xl border border-white/15 p-5">
            <h3 className="text-base font-black text-white">
              بلاغات الدردشة (<span className="num-western">{reports.length}</span>)
            </h3>
            <div className="space-y-2">
              {reports.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-arcade-pink/35 bg-[#0D042B]/80 p-3 text-xs"
                >
                  <div className="font-black text-white">{r.message_author || 'مستخدم'}: {r.message_body}</div>
                  <div className="mt-1 text-white/60">السبب: {r.reason}</div>
                  {!r.resolved && (
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch('/api/admin/arena/moderation', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', ...authHeaders() },
                            body: JSON.stringify({ action: 'hide_message', messageId: r.message_id }),
                          });
                          await fetch('/api/admin/arena/moderation', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', ...authHeaders() },
                            body: JSON.stringify({ action: 'resolve_report', reportId: r.id }),
                          });
                          flash('تم إخفاء الرسالة وإغلاق البلاغ.');
                          loadAll();
                        }}
                        className="rounded-lg bg-arcade-pink px-2.5 py-1 text-[11px] font-black text-white"
                      >
                        إخفاء الرسالة
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="arcade-card space-y-3 rounded-3xl border border-white/15 p-5">
            <h3 className="text-base font-black text-white">آخر رسائل الجمهور</h3>
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0D042B]/80 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-black text-arcade-yellow">
                      {m.country_flag} {m.display_name} {m.is_hidden && '(مخفية)'}
                    </div>
                    <p className="truncate text-white/80">{m.body}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      title="إخفاء"
                      onClick={async () => {
                        await fetch('/api/admin/arena/moderation', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', ...authHeaders() },
                          body: JSON.stringify({
                            action: m.is_hidden ? 'unhide_message' : 'hide_message',
                            messageId: m.id,
                          }),
                        });
                        loadAll();
                      }}
                      className="rounded-lg bg-white/10 p-1.5 text-white/75 hover:text-arcade-yellow"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="كتم 30 دقيقة"
                      onClick={async () => {
                        await fetch('/api/admin/arena/moderation', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', ...authHeaders() },
                          body: JSON.stringify({ action: 'mute_user', userId: m.user_id, muteMinutes: 30 }),
                        });
                        flash(`تم كتم ${m.display_name} لمدة 30 دقيقة.`);
                      }}
                      className="rounded-lg bg-white/10 p-1.5 text-arcade-yellow"
                    >
                      <VolumeX className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="حظر"
                      onClick={async () => {
                        await fetch('/api/admin/arena/moderation', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', ...authHeaders() },
                          body: JSON.stringify({ action: 'ban_user', userId: m.user_id }),
                        });
                        flash(`تم حظر ${m.display_name}.`);
                      }}
                      className="rounded-lg bg-arcade-pink/20 p-1.5 text-arcade-pink"
                    >
                      <Ban className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ANTI-CHEAT REVIEW */}
      {tab === 'cheats' && (
        <div className="arcade-card space-y-3 rounded-3xl border border-white/15 p-5">
          <h3 className="flex items-center gap-2 text-base font-black text-white">
            <AlertTriangle className="h-5 w-5 text-arcade-yellow" />
            <span>تنبيهات مكافحة الغش ({flags.length})</span>
          </h3>
          {flags.length === 0 ? (
            <p className="text-xs font-bold text-white/60">لا توجد تنبيهات مشبوهة مسجلة حالياً.</p>
          ) : (
            <div className="space-y-2.5">
              {flags.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0D042B]/80 p-3.5 text-xs"
                >
                  <div>
                    <div className="font-black text-white">
                      {f.country_flag} {f.display_name} •{' '}
                      <span className="text-arcade-yellow">{f.severity}</span> ({f.phase})
                    </div>
                    <div className="mt-0.5 font-bold text-arcade-pink">{f.reason}</div>
                  </div>
                  {!f.reviewed && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch('/api/admin/arena/cheats', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', ...authHeaders() },
                            body: JSON.stringify({ action: 'review', flagId: f.id }),
                          });
                          loadAll();
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-arcade-green/20 px-3 py-1.5 font-black text-arcade-green"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>تبرئة</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch('/api/admin/arena/cheats', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', ...authHeaders() },
                            body: JSON.stringify({
                              action: 'disqualify',
                              flagId: f.id,
                              userId: f.user_id,
                            }),
                          });
                          flash('تم استبعاد اللاعب من البطولة.');
                          loadAll();
                        }}
                        className="rounded-xl bg-arcade-pink px-3 py-1.5 font-black text-white"
                      >
                        استبعاد
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
