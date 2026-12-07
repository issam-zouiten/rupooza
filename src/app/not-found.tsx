import Link from 'next/link';
import { Compass, LayoutGrid, Trophy } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl py-10">
      <section className="arcade-card relative overflow-hidden rounded-3xl border border-arcade-pink/45 p-8 text-center sm:p-10">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#FF1E8E] via-[#FFE600] to-[#00E5FF]" />

        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-arcade-yellow/50 bg-arcade-yellow/15 text-arcade-yellow">
          <Compass className="h-8 w-8" />
        </div>

        <div className="num-western text-5xl font-black text-arcade-pink arcade-text-shadow">
          404
        </div>
        <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">
          الصفحة غير موجودة
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm font-bold text-white/70">
          يبدو أن الرابط الذي طلبته غير متاح أو تم نقله. يمكنك العودة واختيار تحدٍ جديد الآن!
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="arcade-btn inline-flex items-center gap-2 rounded-2xl border border-white/35 bg-gradient-to-r from-[#FFE600] to-[#FFB800] px-6 py-3 text-sm font-black text-[#110538]"
          >
            <LayoutGrid className="h-4 w-4" />
            <span>العودة إلى الألعاب</span>
          </Link>
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-2 rounded-2xl border border-arcade-cyan/45 bg-[#0D042B]/80 px-5 py-3 text-sm font-black text-arcade-cyan hover:border-arcade-yellow hover:text-arcade-yellow"
          >
            <Trophy className="h-4 w-4" />
            <span>لوحة الصدارة</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
