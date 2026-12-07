'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Crown, Flame, Play, ShieldCheck, Sparkles, Swords, Trophy, Zap } from 'lucide-react';
import { GAMES, type GameSlug } from '@/lib/games';
import { fetchTopSummary, type ScoreEntry } from '@/lib/leaderboard';
import { GameIcon } from '@/components/GameIcon';
import { ARENA_COMING_SOON } from '@/lib/arena/featureFlag';

export default function HomePage() {
  const [topByGame, setTopByGame] = useState<Partial<Record<GameSlug, ScoreEntry>>>({});
  const [mode, setMode] = useState<'supabase' | 'local'>('local');

  useEffect(() => {
    fetchTopSummary().then((res) => {
      setTopByGame(res.topByGame);
      setMode(res.mode);
    });
  }, []);

  return (
    <div className="space-y-8">
      {/* Symmetric Hero Card */}
      <section className="arcade-card relative overflow-hidden rounded-3xl border border-white/15 px-6 py-8 text-center sm:px-10 sm:py-11">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#00E5FF] via-[#FFE600] to-[#FF1E8E]" />

        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-arcade-cyan/40 bg-[#0D042B]/80 px-4 py-1.5 text-xs font-extrabold text-arcade-cyan sm:text-sm">
            <Flame className="h-4 w-4 text-arcade-pink" />
            <span>منصة تحديات روبوزا التفاعلية — 9 ألعاب متجددة بأسئلة غير مكررة</span>
          </div>

          <h1 className="arcade-text-shadow text-3xl font-black leading-tight text-white sm:text-5xl">
            العب <span className="text-arcade-yellow">تحديات الذكاء</span> واعتلِ{' '}
            <span className="text-arcade-cyan">صدارة العالم العربي</span>
          </h1>

          <p className="mx-auto max-w-2xl text-sm font-bold leading-relaxed text-white/75 sm:text-base">
            بنك أسئلة ضخم يضم 100 تحدٍ لكل لعبة معرفية، ومحرّك مراحل لا نهائية تتصاعد صعوبتها مع
            كل جولة — كل لاعب يعيش تجربة مختلفة تماماً.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/play/schulte-table"
              className="arcade-btn inline-flex items-center gap-2 rounded-full border border-white/40 bg-gradient-to-r from-[#FFE600] to-[#FFB800] px-7 py-3 text-sm font-black text-[#110538] sm:text-base"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>ابدأ التحدي الأول</span>
            </Link>

            <Link
              href="/leaderboard"
              className="arcade-btn inline-flex items-center gap-2 rounded-full border border-arcade-cyan/50 bg-[#0D042B]/85 px-6 py-3 text-sm font-black text-arcade-cyan hover:border-arcade-yellow hover:text-arcade-yellow sm:text-base"
            >
              <Trophy className="h-4 w-4" />
              <span>لوحة الصدارة</span>
              {mode === 'supabase' && <span className="h-2 w-2 rounded-full bg-arcade-green" />}
            </Link>
          </div>

          {/* 3-Column Symmetric Feature Strip */}
          <div className="mx-auto grid max-w-2xl grid-cols-3 gap-2.5 pt-3 text-xs font-extrabold sm:gap-4 sm:text-sm">
            <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-[#0D042B]/70 px-3 py-2.5 text-white/85">
              <Zap className="h-4 w-4 shrink-0 text-arcade-yellow" />
              <span>9 تحديات متجددة</span>
            </div>
            <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-[#0D042B]/70 px-3 py-2.5 text-white/85">
              <Sparkles className="h-4 w-4 shrink-0 text-arcade-cyan" />
              <span>+300 سؤال واحتمالات لا نهائية</span>
            </div>
            <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-[#0D042B]/70 px-3 py-2.5 text-white/85">
              <ShieldCheck className="h-4 w-4 shrink-0 text-arcade-green" />
              <span>ترتيب عربي فوري</span>
            </div>
          </div>
        </div>
      </section>

      {/* Featured "جديد" Weekly Arena Tournament Card */}
      <section className="arcade-card relative overflow-hidden rounded-3xl border border-arcade-pink/55 p-5 sm:p-6">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#FF1E8E] via-[#FFE600] to-[#00E5FF]" />
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2.5 text-right">
            <div className="flex flex-wrap items-center gap-2">
              {ARENA_COMING_SOON ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-arcade-yellow/50 bg-arcade-yellow/15 px-3 py-0.5 text-[11px] font-black text-arcade-yellow">
                  <Clock className="h-3 w-3" />
                  <span>قريباً</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-arcade-pink px-3 py-0.5 text-[11px] font-black text-white shadow-neon-pink">
                  <Sparkles className="h-3 w-3" />
                  <span>جديد</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full border border-arcade-yellow/45 bg-arcade-yellow/10 px-3 py-0.5 text-[11px] font-extrabold text-arcade-yellow">
                <Swords className="h-3 w-3" />
                <span>بطولة أسبوعية بنظام الإقصاء المباشر</span>
              </span>
            </div>

            <h2 className="arcade-text-shadow text-2xl font-black text-white sm:text-3xl">
              ساحة التحدي — <span className="text-arcade-pink">مواجهات 1 ضد 1</span> على اللقب
            </h2>
            <p className="max-w-2xl text-xs font-bold leading-relaxed text-white/75 sm:text-sm">
              سجّل مجاناً من الإثنين للخميس (حتى <span className="num-western text-arcade-cyan">1,000</span> متسابق)، خض تصفيات الـ <span className="num-western text-arcade-yellow">30</span> سؤالاً الجمعة والسبت، وتأهل لقائمة الـ <span className="num-western text-arcade-green">64</span> لخوض النهائيات المباشرة مساء الأحد!
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-[#0D042B]/80 px-4 py-2.5 text-xs font-extrabold text-white/85">
              <Clock className="h-4 w-4 text-arcade-cyan" />
              <span>ساعة <span className="num-western text-arcade-yellow">45s</span> لكل لاعب</span>
            </div>
            {ARENA_COMING_SOON ? (
              <button
                type="button"
                disabled
                className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-6 py-3 text-sm font-black text-white/75 opacity-80 sm:text-base"
              >
                <Clock className="h-4 w-4 text-arcade-yellow" />
                <span>قريباً — ترقبوا الافتتاح</span>
              </button>
            ) : (
              <Link
                href="/arena"
                className="arcade-btn inline-flex items-center justify-center gap-2 rounded-2xl border border-white/35 bg-gradient-to-r from-[#FF1E8E] to-[#D60B72] px-6 py-3 text-sm font-black text-white sm:text-base"
              >
                <Swords className="h-4 w-4" />
                <span>ادخل ساحة التحدي</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* 9 Equal-Height Game Cards (3x3 Symmetric Grid) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-arcade-yellow/40 bg-arcade-yellow/15 text-arcade-yellow">
              <Zap className="h-4 w-4" />
            </span>
            <h2 className="arcade-text-shadow text-xl font-black text-white sm:text-2xl">
              اختر تحديك الآن
            </h2>
          </div>
          <span className="num-western text-xs font-bold text-white/60">9 ألعاب متاحة</span>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3">
          {GAMES.map((game) => {
            const top = topByGame[game.slug];
            return (
              <div
                key={game.slug}
                className={`arcade-card group relative flex flex-col justify-between overflow-hidden rounded-3xl border ${game.borderClass} transition-transform hover:-translate-y-1`}
              >
                <div
                  className={`absolute inset-x-0 top-0 z-20 h-1 bg-gradient-to-r ${game.topBarGradient}`}
                />

                {/* Top Cover Artwork + Icon & Category Overlays */}
                <div>
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0D042B]">
                    <img
                      src={game.coverImage}
                      alt={game.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#16083E] via-[#16083E]/30 to-transparent" />

                    <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-2">
                      <GameIcon slug={game.slug} size="md" />
                      <div className="flex flex-col items-end gap-1">
                        <span className="rounded-full border border-white/20 bg-[#0D042B]/85 px-2.5 py-0.5 text-[11px] font-extrabold text-arcade-cyan backdrop-blur-sm">
                          {game.category}
                        </span>
                        <span className="rounded-full border border-arcade-yellow/45 bg-arcade-yellow/15 px-2.5 py-0.5 text-[10px] font-black text-arcade-yellow backdrop-blur-sm">
                          {game.poolBadge}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 px-5 pt-4">
                    <h3 className="text-xl font-black text-white">{game.title}</h3>
                    <p className="text-xs font-bold leading-relaxed text-white/75 sm:text-sm">
                      {game.subtitle}
                    </p>
                  </div>
                </div>

                {/* Card Footer: Champion Bar + Primary CTA */}
                <div className="space-y-3 p-5 pt-4">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0D042B]/85 px-3 py-2 text-xs">
                    <div className="flex min-w-0 items-center gap-1.5 font-extrabold text-white/85">
                      <Crown className="h-3.5 w-3.5 shrink-0 text-arcade-yellow" />
                      {top ? (
                        <span className="truncate">
                          {top.country_flag} {top.player_name}
                        </span>
                      ) : (
                        <span className="text-white/45">بانتظار البطل</span>
                      )}
                    </div>
                    {top && (
                      <span className="num-western shrink-0 text-sm font-black text-arcade-yellow">
                        {top.score.toLocaleString('en-US')}
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/play/${game.slug}`}
                    className={`arcade-btn flex w-full items-center justify-center gap-2 rounded-2xl border border-white/35 bg-gradient-to-r ${game.buttonGradient} py-3 text-sm font-black sm:text-base`}
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>العب الآن</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
