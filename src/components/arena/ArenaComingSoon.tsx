import Link from 'next/link';
import { Clock, LayoutGrid, Sparkles, Swords } from 'lucide-react';

export function ArenaComingSoon() {
  return (
    <div className="mx-auto max-w-2xl py-6">
      <section className="arcade-card relative overflow-hidden rounded-3xl border border-arcade-pink/50 p-7 text-center sm:p-10">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#FF1E8E] via-[#FFE600] to-[#00E5FF]" />

        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-arcade-pink/50 bg-arcade-pink/15 text-arcade-pink shadow-neon-pink">
          <Swords className="h-8 w-8" />
        </div>

        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-arcade-yellow/50 bg-arcade-yellow/15 px-4 py-1 text-xs font-black text-arcade-yellow">
          <Clock className="h-3.5 w-3.5" />
          <span>قريباً</span>
        </div>

        <h1 className="arcade-text-shadow mb-3 text-3xl font-black text-white sm:text-4xl">
          ساحة التحدي <span className="text-arcade-pink">قادمة قريباً!</span>
        </h1>

        <p className="mx-auto mb-7 max-w-lg text-sm font-bold leading-relaxed text-white/75 sm:text-base">
          نضع اللمسات الأخيرة على البطولة الأسبوعية الكبرى بنظام المواجهات المباشرة{' '}
          <span className="num-western text-arcade-cyan">1v1</span> بين أفضل{' '}
          <span className="num-western text-arcade-yellow">64</span> لاعباً. استمتع الآن بألعاب
          الذكاء والسرعة الفردية واستعد للتحدي!
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="arcade-btn inline-flex items-center gap-2 rounded-2xl border border-white/35 bg-gradient-to-r from-[#FFE600] to-[#FFB800] px-7 py-3 text-sm font-black text-[#110538] sm:text-base"
          >
            <LayoutGrid className="h-4 w-4" />
            <span>العودة إلى الألعاب</span>
          </Link>

          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-2 rounded-2xl border border-arcade-cyan/45 bg-[#0D042B]/80 px-5 py-3 text-sm font-black text-arcade-cyan hover:border-arcade-yellow hover:text-arcade-yellow"
          >
            <Sparkles className="h-4 w-4" />
            <span>لوحة الصدارة</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
