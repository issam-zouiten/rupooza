'use client';

import Link from 'next/link';
import { AlertTriangle, LayoutGrid, RotateCcw } from 'lucide-react';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl py-10">
      <section className="arcade-card relative overflow-hidden rounded-3xl border border-arcade-pink/50 p-8 text-center sm:p-10">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#FF1E8E] via-[#FFE600] to-[#00E5FF]" />

        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-arcade-pink/50 bg-arcade-pink/15 text-arcade-pink">
          <AlertTriangle className="h-8 w-8" />
        </div>

        <h1 className="text-2xl font-black text-white sm:text-3xl">
          حدث خطأ غير متوقع
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm font-bold text-white/70">
          نعتذر عن هذا الخلل المؤقت. أعد المحاولة أو ارجع إلى الصفحة الرئيسية لمتابعة اللعب.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="arcade-btn inline-flex items-center gap-2 rounded-2xl border border-white/35 bg-gradient-to-r from-[#00E5FF] to-[#0099CC] px-6 py-3 text-sm font-black text-[#071324]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>إعادة المحاولة</span>
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-black text-white hover:border-arcade-yellow"
          >
            <LayoutGrid className="h-4 w-4" />
            <span>الرئيسية</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
