'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CalendarClock,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  History,
  Play,
  Radio,
  Settings,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { sfx } from '@/lib/sfx';
import type {
  ArenaCategory,
  ArenaTournament,
  HallOfFameEntry,
  TournamentStatus,
} from '@/lib/arena/types';
import { useArenaAuth } from './ArenaAuthContext';

interface HubPayload {
  tournament: ArenaTournament;
  registrationCount: number;
  nextPhase: { label: string; targetIso: string };
  categories: ArenaCategory[];
  hallOfFame: HallOfFameEntry[];
  pastWinners: {
    tournamentId: string;
    title: string;
    weekStart: string;
    winnerName: string;
    winnerFlag: string;
  }[];
  userState: {
    userId: string;
    isAnonymous: boolean;
    isAdmin: boolean;
    registered: boolean;
    registration: {
      seed: number | null;
      qualifier_completed_at: string | null;
      qualifier_score: number;
      qualifier_time_ms: number;
      qualified: boolean;
    } | null;
    activeMatchId: string | null;
  } | null;
}

const STATUS_BADGE: Record<TournamentStatus, { label: string; cls: string }> = {
  registration: {
    label: 'التسجيل مفتوح الآن',
    cls: 'border-arcade-green/50 bg-arcade-green/15 text-arcade-green',
  },
  qualifier: {
    label: 'مرحلة التصفيات (30 سؤال)',
    cls: 'border-arcade-yellow/50 bg-arcade-yellow/15 text-arcade-yellow',
  },
  live: {
    label: 'النهائيات المباشرة — 64 لاعباً',
    cls: 'border-arcade-pink/60 bg-arcade-pink/20 text-arcade-pink animate-pulse',
  },
  finished: {
    label: 'اختُتمت بطولة هذا الأسبوع',
    cls: 'border-arcade-cyan/50 bg-arcade-cyan/15 text-arcade-cyan',
  },
};

export function ArenaHubClient() {
  const { user, authHeaders, openAuthModal } = useArenaAuth();
  const [data, setData] = useState<HubPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [countdown, setCountdown] = useState({ d: 0, h: 0, m: 0, s: 0 });

  const loadHub = useCallback(async () => {
    try {
      const res = await fetch('/api/arena/tournament', {
        headers: authHeaders(),
        cache: 'no-store',
      });
      if (res.ok) {
        setData((await res.json()) as HubPayload);
      }
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    loadHub();
  }, [loadHub, user?.userId]);

  useEffect(() => {
    if (!data?.nextPhase.targetIso) return;
    const update = () => {
      const diff = Math.max(0, new Date(data.nextPhase.targetIso).getTime() - Date.now());
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setCountdown({ d, h, m, s });
    };
    update();
    const t = window.setInterval(update, 1000);
    return () => window.clearInterval(t);
  }, [data?.nextPhase.targetIso]);

  const handleRegister = async () => {
    setFeedback(null);
    if (!user || user.isAnonymous) {
      openAuthModal('competitor');
      return;
    }
    setRegistering(true);
    try {
      const res = await fetch('/api/arena/register', {
        method: 'POST',
        headers: authHeaders(),
      });
      const json = await res.json();
      if (!res.ok) {
        sfx.error();
        setFeedback(json.error || 'تعذر التسجيل في البطولة.');
      } else {
        sfx.success();
        setFeedback('تم تأكيد تسجيلك في بطولة هذا الأسبوع بنجاح!');
        await loadHub();
      }
    } finally {
      setRegistering(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="arcade-card flex min-h-[340px] items-center justify-center rounded-3xl border border-white/15 p-8">
        <div className="text-center">
          <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-arcade-pink border-t-transparent" />
          <p className="text-sm font-bold text-white/75">جاري تحميل ساحة التحدي...</p>
        </div>
      </div>
    );
  }

  const { tournament, registrationCount, nextPhase, categories, hallOfFame, pastWinners, userState } =
    data;
  const badge = STATUS_BADGE[tournament.status];
  const fillPct = Math.min(100, Math.round((registrationCount / tournament.config.max_players) * 100));

  return (
    <div className="space-y-7">
      {/* Main Hero & Countdown */}
      <section className="arcade-card relative overflow-hidden rounded-3xl border border-arcade-pink/50 p-6 sm:p-8">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#FF1E8E] via-[#FFE600] to-[#00E5FF]" />

        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-black ${badge.cls}`}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>{badge.label}</span>
              </span>
              <span className="num-western rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-extrabold text-white/75">
                Top {tournament.config.bracket_size} • 1v1
              </span>
              {userState?.isAdmin && (
                <Link
                  href="/admin/arena"
                  className="inline-flex items-center gap-1 rounded-full border border-arcade-yellow/50 bg-arcade-yellow/15 px-3 py-1 text-xs font-black text-arcade-yellow hover:bg-arcade-yellow/25"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>لوحة المشرف</span>
                </Link>
              )}
            </div>

            <h1 className="arcade-text-shadow text-3xl font-black leading-tight text-white sm:text-4xl">
              {tournament.title}
            </h1>
            <p className="text-sm font-bold leading-relaxed text-white/75 sm:text-base">
              تنافس في مواجهات مباشرة بالزمن الفعلي (ساعة{' '}
              <span className="num-western text-arcade-yellow">{tournament.config.duel_clock_sec}s</span>{' '}
              لكل لاعب). صمدت ساعة مناوِرك وصَفرت ساعة خصمك؟ تتأهل فوراً للدور التالي!
            </p>

            {/* Primary Dynamic Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {tournament.status === 'registration' && (
                userState?.registered ? (
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-arcade-green/50 bg-arcade-green/15 px-5 py-3 text-sm font-black text-arcade-green">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>أنت مسجل في بطولة هذا الأسبوع</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleRegister}
                    disabled={registering}
                    className="arcade-btn inline-flex items-center gap-2 rounded-2xl border border-white/35 bg-gradient-to-r from-[#FF1E8E] to-[#D60B72] px-7 py-3 text-sm font-black text-white sm:text-base"
                  >
                    <Swords className="h-5 w-5" />
                    <span>{registering ? 'جاري التسجيل...' : 'سجّل في البطولة مجاناً'}</span>
                  </button>
                )
              )}

              {tournament.status === 'qualifier' && (
                <Link
                  href="/arena/qualifier"
                  className="arcade-btn inline-flex items-center gap-2 rounded-2xl border border-white/35 bg-gradient-to-r from-[#FFE600] to-[#FFB800] px-7 py-3 text-sm font-black text-[#110538] sm:text-base"
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span>
                    {userState?.registration?.qualifier_completed_at
                      ? 'عرض نتيجتك في التصفيات'
                      : 'ابدأ جولة التصفيات (30 سؤال)'}
                  </span>
                </Link>
              )}

              {tournament.status === 'live' && userState?.activeMatchId && (
                <Link
                  href={`/arena/duel/${userState.activeMatchId}`}
                  className="arcade-btn inline-flex items-center gap-2 rounded-2xl border border-arcade-yellow bg-gradient-to-r from-[#00FF87] to-[#00B86B] px-7 py-3 text-sm font-black text-[#061810] sm:text-base"
                >
                  <Swords className="h-5 w-5" />
                  <span>ادخل مباراتك المباشرة الآن!</span>
                </Link>
              )}

              <Link
                href="/arena/live"
                className="arcade-btn inline-flex items-center gap-2 rounded-2xl border border-arcade-cyan/50 bg-[#0D042B]/85 px-5 py-3 text-sm font-black text-arcade-cyan hover:border-arcade-yellow hover:text-arcade-yellow"
              >
                <Radio className="h-4 w-4 text-arcade-pink" />
                <span>البث المباشر والجدول</span>
              </Link>

              <Link
                href="/arena/leaderboard"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-black text-white/85 hover:border-arcade-yellow"
              >
                <Trophy className="h-4 w-4 text-arcade-yellow" />
                <span>قاعة المشاهير</span>
              </Link>
            </div>

            {feedback && (
              <div className="rounded-2xl border border-arcade-yellow/45 bg-arcade-yellow/10 px-4 py-2.5 text-xs font-extrabold text-arcade-yellow">
                {feedback}
              </div>
            )}
          </div>

          {/* Right Column: Live Countdown & Capacity Meter */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-3xl border border-white/15 bg-[#0D042B]/85 p-5">
              <div className="mb-3 flex items-center justify-between text-xs font-extrabold text-white/70">
                <span className="inline-flex items-center gap-1.5 text-arcade-cyan">
                  <CalendarClock className="h-4 w-4" />
                  <span>{nextPhase.label}</span>
                </span>
                <span className="num-western text-white/50">UTC</span>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center" dir="ltr">
                {[
                  { label: 'يوم', val: countdown.d },
                  { label: 'ساعة', val: countdown.h },
                  { label: 'دقيقة', val: countdown.m },
                  { label: 'ثانية', val: countdown.s },
                ].map((box) => (
                  <div
                    key={box.label}
                    className="rounded-2xl border border-white/10 bg-[#180B44]/85 py-3"
                  >
                    <div className="num-western text-2xl font-black text-arcade-yellow sm:text-3xl">
                      {String(box.val).padStart(2, '0')}
                    </div>
                    <div className="text-[11px] font-bold text-white/60">{box.label}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/15 bg-[#0D042B]/85 p-4">
              <div className="mb-2 flex items-center justify-between text-xs font-extrabold">
                <span className="inline-flex items-center gap-1.5 text-white/80">
                  <Users className="h-4 w-4 text-arcade-pink" />
                  <span>المسجلون هذا الأسبوع</span>
                </span>
                <span className="num-western font-black text-arcade-cyan">
                  {registrationCount.toLocaleString('en-US')} /{' '}
                  {tournament.config.max_players.toLocaleString('en-US')}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF1E8E] to-[#FFE600] transition-all"
                  style={{ width: `${Math.max(4, fillPct)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works: 4-Step Weekly Schedule */}
      <section className="space-y-3">
        <h2 className="arcade-text-shadow flex items-center gap-2 text-xl font-black text-white sm:text-2xl">
          <Clock className="h-5 w-5 text-arcade-yellow" />
          <span>كيف تعمل البطولة الأسبوعية؟</span>
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01',
              days: 'الإثنين — الخميس',
              title: 'التسجيل المفتوح',
              desc: `سجّل بحسابك (حتى ${tournament.config.max_players} متسابق). مقعد واحد لكل حساب.`,
              color: 'border-arcade-cyan/40 text-arcade-cyan',
            },
            {
              step: '02',
              days: 'الجمعة — السبت',
              title: 'تصفيات 30 سؤالاً',
              desc: 'جولة فردية موحدة بتوقيت الخادم تُلعب مرة واحدة فقط. الترتيب بالنقاط ثم الزمن.',
              color: 'border-arcade-yellow/40 text-arcade-yellow',
            },
            {
              step: '03',
              days: `أفضل ${tournament.config.bracket_size} لاعباً`,
              title: 'التأهل والقرعة',
              desc: `يتأهل أصحاب أعلى ${tournament.config.bracket_size} نتيجة إلى جدول الإقصاء المباشر.`,
              color: 'border-arcade-green/40 text-arcade-green',
            },
            {
              step: '04',
              days: 'الأحد 20:00',
              title: 'نهائيات 1 ضد 1',
              desc: 'كل إجابة صحيحة تنقل الدور وتوقف ساعتك. الخطأ يخصم 3 ثوانٍ والتمرير يفتح السؤال التالي.',
              color: 'border-arcade-pink/45 text-arcade-pink',
            },
          ].map((card) => (
            <div
              key={card.step}
              className={`arcade-card rounded-3xl border ${card.color.split(' ')[0]} p-5`}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="num-western rounded-xl bg-white/10 px-2.5 py-1 text-xs font-black text-white">
                  {card.step}
                </span>
                <span className={`text-xs font-extrabold ${card.color.split(' ')[1]}`}>
                  {card.days}
                </span>
              </div>
              <h3 className="mb-1 text-base font-black text-white">{card.title}</h3>
              <p className="text-xs font-bold leading-relaxed text-white/70">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Categories + Hall of Fame + Previous Winners */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Week Categories */}
        <section className="arcade-card rounded-3xl border border-white/15 p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-black text-white">
              <Sparkles className="h-5 w-5 text-arcade-cyan" />
              <span>فئات هذا الأسبوع ({categories.length})</span>
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-arcade-green">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>تحقق على الخادم</span>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="rounded-2xl border border-white/10 bg-[#0D042B]/80 p-3"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: cat.accent_color }}
                  />
                  <span className="truncate text-xs font-black text-white">{cat.name_ar}</span>
                </div>
                <p className="mt-1 line-clamp-1 text-[11px] font-bold text-white/55">
                  {cat.description_ar}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Hall of Fame Preview */}
        <section className="arcade-card rounded-3xl border border-arcade-yellow/40 p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-black text-white">
              <Crown className="h-5 w-5 text-arcade-yellow" />
              <span>قاعة المشاهير</span>
            </h2>
            <Link href="/arena/leaderboard" className="text-xs font-extrabold text-arcade-cyan hover:underline">
              الكل
            </Link>
          </div>
          <div className="space-y-2.5">
            {hallOfFame.map((entry, idx) => (
              <div
                key={entry.user_id}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#0D042B]/80 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="num-western flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white/10 text-xs font-black text-arcade-yellow">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black text-white">
                      {entry.country_flag} {entry.display_name}
                    </div>
                    <div className="num-western text-[10px] font-bold text-white/55">
                      {entry.titles} ألقاب • {entry.wins} فوز
                    </div>
                  </div>
                </div>
                <span className="num-western text-sm font-black text-arcade-cyan">
                  {entry.rating}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Past Weekly Champions */}
        <section className="arcade-card rounded-3xl border border-white/15 p-5 lg:col-span-3">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-black text-white">
            <History className="h-5 w-5 text-arcade-pink" />
            <span>أبطال الأسابيع</span>
          </h2>
          {pastWinners.length === 0 ? (
            <p className="text-xs font-bold text-white/55">سيُعرض الأبطال بعد اختتام أول أسبوع.</p>
          ) : (
            <div className="space-y-2.5">
              {pastWinners.map((w) => (
                <div
                  key={w.tournamentId}
                  className="rounded-2xl border border-white/10 bg-[#0D042B]/80 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-black text-white">
                      {w.winnerFlag} {w.winnerName}
                    </span>
                    <Award className="h-4 w-4 shrink-0 text-arcade-yellow" />
                  </div>
                  <div className="num-western mt-1 text-[10px] font-bold text-white/55">
                    أسبوع {w.weekStart}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
