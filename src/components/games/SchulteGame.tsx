'use client';

import { useEffect, useRef, useState } from 'react';
import { Flame, Layers, LayoutGrid, Play, RotateCcw } from 'lucide-react';
import { sfx } from '@/lib/sfx';
import type { GameResult } from '../GameShell';

type SchulteMode = 'classic' | 'storm' | 'escalating';

const ESCALATING_SIZES = [4, 5, 6] as const;

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeBoard(gridSize: number): number[] {
  const nums = Array.from({ length: gridSize * gridSize }, (_, i) => i + 1);
  return shuffleArray(nums);
}

export function SchulteGame({ onFinish }: { onFinish: (res: GameResult) => void }) {
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready');
  const [mode, setMode] = useState<SchulteMode>('classic');
  const [stageIdx, setStageIdx] = useState(0);
  const [gridSize, setGridSize] = useState(5);
  const [board, setBoard] = useState<number[]>(() => makeBoard(5));
  const [target, setTarget] = useState(1);
  const [mistakes, setMistakes] = useState(0);
  const [wrongCell, setWrongCell] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) cancelAnimationFrame(timerRef.current);
    };
  }, []);

  const startGame = (chosenMode: SchulteMode) => {
    sfx.pop();
    if (timerRef.current) cancelAnimationFrame(timerRef.current);

    const initialSize = chosenMode === 'escalating' ? ESCALATING_SIZES[0] : 5;
    setMode(chosenMode);
    setStageIdx(0);
    setGridSize(initialSize);
    setBoard(makeBoard(initialSize));
    setTarget(1);
    setMistakes(0);
    setWrongCell(null);
    setElapsedMs(0);
    setPhase('playing');
    startRef.current = performance.now();

    const loop = () => {
      setElapsedMs(performance.now() - startRef.current);
      timerRef.current = requestAnimationFrame(loop);
    };
    timerRef.current = requestAnimationFrame(loop);
  };

  const handleTap = (num: number) => {
    if (phase !== 'playing') return;

    const maxNum = gridSize * gridSize;

    if (num === target) {
      sfx.pop();
      if (num === maxNum) {
        if (mode === 'escalating' && stageIdx + 1 < ESCALATING_SIZES.length) {
          const nextIdx = stageIdx + 1;
          const nextSize = ESCALATING_SIZES[nextIdx];
          sfx.twist();
          setStageIdx(nextIdx);
          setGridSize(nextSize);
          setBoard(makeBoard(nextSize));
          setTarget(1);
          return;
        }

        if (timerRef.current) cancelAnimationFrame(timerRef.current);
        const rawMs = performance.now() - startRef.current;
        const penaltyMs = mistakes * 500;
        const totalMs = Math.round(rawMs + penaltyMs);
        const totalSec = totalMs / 1000;

        const totalNumbers = mode === 'escalating' ? 16 + 25 + 36 : 25;
        const baseScore =
          mode === 'escalating'
            ? Math.max(850, Math.round(4400 - totalSec * 22))
            : Math.max(400, Math.round(3500 - totalSec * 42));
        const multiplier = mode === 'escalating' ? 1.55 : mode === 'storm' ? 1.5 : 1;
        const finalScore = Math.round(baseScore * multiplier);
        const accuracy = Math.max(0, Math.round((totalNumbers / (totalNumbers + mistakes)) * 100));

        const modeTag =
          mode === 'escalating'
            ? ' • تصاعدي 4×4→6×6'
            : mode === 'storm'
            ? ' • عاصفة 1.5x'
            : '';

        onFinish({
          score: finalScore,
          metricLabel: `${totalSec.toFixed(2)}s${modeTag}`,
          accuracy,
          durationMs: totalMs,
          summaryText:
            mode === 'escalating'
              ? `أنهيت المراحل الثلاث (4×4 و5×5 و6×6) في ${totalSec.toFixed(2)} ثانية (${mistakes} أخطاء).`
              : mistakes === 0
              ? `أداء خارق بدون أي خطأ في ${totalSec.toFixed(2)} ثانية.`
              : `أنهيت الجدول في ${totalSec.toFixed(2)} ثانية (شاملة ${mistakes} أخطاء × 0.5s).`,
        });
        return;
      }

      setTarget(num + 1);
      if (mode === 'storm' && num % 5 === 0) {
        sfx.twist();
        setBoard((prev) => shuffleArray(prev));
      }
    } else if (num > target) {
      sfx.error();
      setMistakes((m) => m + 1);
      setWrongCell(num);
      setTimeout(() => setWrongCell(null), 320);
    }
  };

  const totalSec = ((elapsedMs + mistakes * 500) / 1000).toFixed(2);
  const gridColsClass =
    gridSize === 4 ? 'grid-cols-4' : gridSize === 6 ? 'grid-cols-6' : 'grid-cols-5';
  const cellTextClass =
    gridSize === 6
      ? 'text-lg sm:text-xl rounded-xl'
      : gridSize === 4
      ? 'text-2xl sm:text-3xl rounded-2xl'
      : 'text-xl sm:text-2xl rounded-2xl';

  if (phase === 'ready') {
    return (
      <div className="space-y-6 py-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-arcade-yellow/45 bg-arcade-yellow/10 px-4 py-1.5 text-xs font-extrabold text-arcade-yellow sm:text-sm">
          <LayoutGrid className="h-4 w-4" />
          <span>اختبار تركيز الطيارين — 3 أوضاع متجددة</span>
        </div>

        <h2 className="arcade-text-shadow text-2xl font-black text-white sm:text-4xl">
          اضغط الأرقام بالترتيب بأقصى سرعة
        </h2>
        <p className="mx-auto max-w-md text-sm font-bold leading-relaxed text-white/75">
          ثبّت عينك في المنتصف وامسح الشبكة بالرؤية المحيطية. كل خطأ يضيف{' '}
          <span className="num-western text-arcade-pink">+0.5s</span> على وقتك.
        </p>

        <div className="mx-auto grid max-w-2xl grid-cols-1 gap-3.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => startGame('classic')}
            className="arcade-btn flex flex-col items-center justify-center gap-2 rounded-2xl border border-white/40 bg-gradient-to-b from-[#00E5FF] to-[#0099CC] p-4 text-[#071324]"
          >
            <Play className="h-6 w-6 fill-current" />
            <span className="text-base font-black">الوضع الكلاسيكي</span>
            <span className="text-xs font-extrabold opacity-85">شبكة 5×5 ثابتة • 1.0x</span>
          </button>

          <button
            type="button"
            onClick={() => startGame('storm')}
            className="arcade-btn flex flex-col items-center justify-center gap-2 rounded-2xl border border-arcade-yellow/60 bg-gradient-to-b from-[#FF1E8E] to-[#B8085E] p-4 text-white"
          >
            <Flame className="h-6 w-6 text-arcade-yellow" />
            <span className="text-base font-black">وضع العاصفة</span>
            <span className="text-xs font-extrabold text-arcade-yellow">
              تبديل كل 5 أرقام • 1.5x
            </span>
          </button>

          <button
            type="button"
            onClick={() => startGame('escalating')}
            className="arcade-btn flex flex-col items-center justify-center gap-2 rounded-2xl border border-white/40 bg-gradient-to-b from-[#FFE600] to-[#FF9500] p-4 text-[#110538]"
          >
            <Layers className="h-6 w-6" />
            <span className="text-base font-black">الوضع التصاعدي</span>
            <span className="num-western text-xs font-extrabold opacity-85">
              4×4 → 5×5 → 6×6
            </span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#0D042B]/85 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-bold text-white/70 sm:text-sm">الرقم التالي:</span>
          <span className="num-western inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/40 bg-arcade-yellow text-xl font-black text-[#110538]">
            {target}
          </span>
          {mode === 'storm' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-arcade-pink px-2.5 py-0.5 text-[11px] font-black text-white">
              <Flame className="h-3 w-3" />
              <span className="num-western">1.5x</span>
            </span>
          )}
          {mode === 'escalating' && (
            <span className="num-western inline-flex items-center gap-1 rounded-full bg-arcade-yellow px-2.5 py-0.5 text-[11px] font-black text-[#110538]">
              مرحلة {stageIdx + 1}/3 • {gridSize}×{gridSize}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div className="text-center">
            <div className="text-[10px] font-bold text-white/55">الأخطاء</div>
            <div className="num-western text-base font-black text-arcade-pink">{mistakes}</div>
          </div>
          <div className="text-center">
            <div className="text-[10px] font-bold text-white/55">الوقت</div>
            <div className="num-western text-lg font-black text-arcade-cyan">{totalSec}s</div>
          </div>
          <button
            type="button"
            onClick={() => startGame(mode)}
            aria-label="إعادة البدء"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/5 text-white transition-colors hover:border-arcade-yellow hover:text-arcade-yellow"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className={`mx-auto grid max-w-[440px] ${gridColsClass} gap-1.5 sm:gap-2.5`} dir="ltr">
        {board.map((num) => {
          const isDone = num < target;
          const isWrong = wrongCell === num;
          return (
            <button
              key={`${stageIdx}-${num}`}
              type="button"
              onClick={() => handleTap(num)}
              disabled={isDone}
              className={`num-western aspect-square border font-black transition-all ${cellTextClass} ${
                isDone
                  ? 'border-arcade-green/35 bg-arcade-green/15 text-arcade-green/60 shadow-none'
                  : isWrong
                  ? 'animate-shake border-arcade-pink bg-arcade-pink text-white'
                  : 'arcade-btn border-arcade-cyan/35 bg-[#1B0B52] text-white hover:border-arcade-yellow hover:bg-[#29117A]'
              }`}
            >
              {num}
            </button>
          );
        })}
      </div>
    </div>
  );
}
