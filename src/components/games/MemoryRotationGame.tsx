'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Brain, CheckCircle2, Eye, FlipHorizontal2, Heart, Play, RotateCw } from 'lucide-react';
import { sfx } from '@/lib/sfx';
import type { GameResult } from '../GameShell';

type Phase = 'ready' | 'memorize' | 'rotate' | 'recall' | 'feedback';
type TransformKind = 90 | -90 | 180 | 'flipH';

function transformCoord(r: number, c: number, size: number, kind: TransformKind): [number, number] {
  const max = size - 1;
  if (kind === 90) return [c, max - r];
  if (kind === -90) return [max - c, r];
  if (kind === 180) return [max - r, max - c];
  // Horizontal mirror flip across vertical axis
  return [r, max - c];
}

function pickUniqueTiles(size: number, count: number, seenPatterns: Set<string>): number[] {
  const total = size * size;
  const base = Array.from({ length: total }, (_, i) => i);
  for (let attempt = 0; attempt < 20; attempt++) {
    const copy = [...base];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    const chosen = copy.slice(0, count).sort((a, b) => a - b);
    const sig = `${size}:${chosen.join(',')}`;
    if (!seenPatterns.has(sig) || attempt === 19) {
      seenPatterns.add(sig);
      return chosen;
    }
  }
  return base.slice(0, count);
}

export function MemoryRotationGame({ onFinish }: { onFinish: (res: GameResult) => void }) {
  const seenRef = useRef<Set<string>>(new Set());
  const [phase, setPhase] = useState<Phase>('ready');
  const [level, setLevel] = useState(1);
  const [gridSize, setGridSize] = useState(4);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [transformKind, setTransformKind] = useState<TransformKind>(90);
  const [origTiles, setOrigTiles] = useState<number[]>([]);
  const [targetTiles, setTargetTiles] = useState<number[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);
  const [totalHits, setTotalHits] = useState(0);
  const [totalClicks, setTotalClicks] = useState(0);

  const startRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const setupLevel = useCallback((lvl: number) => {
    clearTimers();
    const size = lvl >= 6 ? 5 : 4;
    const tileCount = size === 5 ? Math.min(8, 4 + Math.floor((lvl - 5) / 2)) : Math.min(6, 3 + Math.floor((lvl - 1) / 2));
    const ops: TransformKind[] =
      lvl <= 2 ? [90] : lvl <= 4 ? [90, -90, 180] : [90, -90, 180, 'flipH'];
    const op = ops[Math.floor(Math.random() * ops.length)];
    const tiles = pickUniqueTiles(size, tileCount, seenRef.current);
    const transformed = tiles.map((idx) => {
      const r = Math.floor(idx / size);
      const c = idx % size;
      const [nr, nc] = transformCoord(r, c, size, op);
      return nr * size + nc;
    });

    setGridSize(size);
    setOrigTiles(tiles);
    setTargetTiles(transformed);
    setPicked([]);
    setWrongIndex(null);
    setTransformKind(op);
    setPhase('memorize');
    sfx.pop();

    const t1 = window.setTimeout(() => {
      setPhase('rotate');
      sfx.twist();

      const t2 = window.setTimeout(() => {
        setPhase('recall');
      }, 1350);
      timersRef.current.push(t2);
    }, Math.max(1750, 2600 - lvl * 75));

    timersRef.current.push(t1);
  }, []);

  const startGame = () => {
    seenRef.current = new Set();
    startRef.current = performance.now();
    setLevel(1);
    setGridSize(4);
    setLives(3);
    setScore(0);
    setTotalHits(0);
    setTotalClicks(0);
    setupLevel(1);
  };

  const handleCellTap = (idx: number) => {
    if (phase !== 'recall' || picked.includes(idx)) return;

    const newClicks = totalClicks + 1;
    setTotalClicks(newClicks);

    if (targetTiles.includes(idx)) {
      const nextPicked = [...picked, idx];
      const newHits = totalHits + 1;
      setPicked(nextPicked);
      setTotalHits(newHits);
      sfx.pop();

      if (nextPicked.length === targetTiles.length) {
        const bonus = transformKind === 'flipH' ? 200 : transformKind === 180 ? 160 : 0;
        const gained = 350 + level * 140 + (gridSize === 5 ? 200 : 0) + bonus;
        const nextScore = score + gained;
        setScore(nextScore);
        setPhase('feedback');
        sfx.success();

        const nextLvl = level + 1;
        setLevel(nextLvl);
        const t = window.setTimeout(() => setupLevel(nextLvl), 950);
        timersRef.current.push(t);
      }
    } else {
      sfx.error();
      setWrongIndex(idx);
      const nl = lives - 1;
      setLives(nl);

      if (nl <= 0) {
        clearTimers();
        const dur = Math.round(performance.now() - startRef.current);
        const acc = newClicks > 0 ? Math.round((totalHits / newClicks) * 100) : 0;
        onFinish({
          score,
          metricLabel: `المستوى ${level} • ${gridSize}×${gridSize}`,
          accuracy: acc,
          durationMs: dur,
          summaryText: `وصلت إلى المستوى ${level} (${gridSize}×${gridSize}) وحددت ${totalHits} مربعاً بعد التحويلات المكانية.`,
        });
      } else {
        const t = window.setTimeout(() => setWrongIndex(null), 350);
        timersRef.current.push(t);
      }
    }
  };

  if (phase === 'ready') {
    return (
      <div className="space-y-6 py-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-arcade-cyan/45 bg-arcade-cyan/15 px-4 py-1.5 text-xs font-extrabold text-arcade-cyan sm:text-sm">
          <RotateCw className="h-4 w-4" />
          <span>يتوسع من 4×4 إلى 5×5 مع انعكاس مرآتي</span>
        </div>
        <h2 className="arcade-text-shadow text-2xl font-black text-white sm:text-4xl">
          احفظ المربعات قبل <span className="text-arcade-yellow">الدوران والانعكاس</span>
        </h2>
        <p className="mx-auto max-w-md text-sm font-bold leading-relaxed text-white/75">
          احفظ المربعات الذهبية كـ <span className="text-arcade-yellow">شكل هندسي واحد</span> ثم
          دَوِّرها أو اعكسها بعقلك — عند المستوى 6 تتوسع الشبكة إلى 5×5.
        </p>
        <button
          type="button"
          onClick={startGame}
          className="arcade-btn mx-auto inline-flex items-center gap-2.5 rounded-full border border-white/40 bg-gradient-to-r from-[#00E5FF] to-[#0099CC] px-10 py-3.5 text-lg font-black text-[#071324]"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>ابدأ تحدي الذاكرة</span>
        </button>
      </div>
    );
  }

  const opText =
    transformKind === 90
      ? '90° مع عقارب الساعة'
      : transformKind === -90
      ? '90° عكس عقارب الساعة'
      : transformKind === 180
      ? '180° دوران كامل'
      : 'انعكاس مرآتي أفقي';

  const boardCssTransform =
    phase !== 'rotate'
      ? 'none'
      : transformKind === 'flipH'
      ? 'scaleX(-1)'
      : `rotate(${transformKind}deg)`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#0D042B]/85 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-arcade-cyan px-3 py-1 text-sm font-black text-[#071324]">
            المستوى <span className="num-western">{level}</span> ({gridSize}×{gridSize})
          </div>
          <div className="flex items-center gap-1">
            {[1, 2, 3].map((i) => (
              <Heart
                key={i}
                className={`h-5 w-5 ${
                  i <= lives ? 'fill-arcade-pink text-arcade-pink' : 'text-white/20'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-arcade-yellow/40 bg-arcade-yellow/10 px-3 py-1 text-xs font-extrabold text-arcade-yellow">
            {transformKind === 'flipH' ? (
              <FlipHorizontal2 className="h-3.5 w-3.5" />
            ) : (
              <RotateCw className="h-3.5 w-3.5" />
            )}
            <span>{opText}</span>
          </div>
          <div className="num-western text-xl font-black text-arcade-yellow">
            {score.toLocaleString('en-US')}
          </div>
        </div>
      </div>

      <div
        className={`flex items-center justify-center gap-2 rounded-2xl border py-2.5 text-sm font-black sm:text-base ${
          phase === 'memorize'
            ? 'border-arcade-yellow/50 bg-arcade-yellow/15 text-arcade-yellow'
            : phase === 'rotate'
            ? 'border-arcade-pink/55 bg-arcade-pink/20 text-white'
            : phase === 'feedback'
            ? 'border-arcade-green/55 bg-arcade-green/15 text-arcade-green'
            : 'border-arcade-cyan/50 bg-arcade-cyan/15 text-arcade-cyan'
        }`}
      >
        {phase === 'memorize' && (
          <>
            <Eye className="h-5 w-5" />
            <span>احفظ أماكن المربعات الذهبية الآن</span>
          </>
        )}
        {phase === 'rotate' && (
          <>
            {transformKind === 'flipH' ? (
              <FlipHorizontal2 className="h-5 w-5 animate-pulse" />
            ) : (
              <RotateCw className="h-5 w-5 animate-spin" />
            )}
            <span>الشبكة تنفذ: {opText}...</span>
          </>
        )}
        {phase === 'recall' && (
          <>
            <Brain className="h-5 w-5" />
            <span>
              حدد المربعات الـ {targetTiles.length} في مواقعها الجديدة ({picked.length}/{targetTiles.length})
            </span>
          </>
        )}
        {phase === 'feedback' && (
          <>
            <CheckCircle2 className="h-5 w-5" />
            <span>ممتاز — استعد للمستوى التالي</span>
          </>
        )}
      </div>

      <div className="flex justify-center py-1">
        <div
          className="relative grid w-full max-w-[360px] gap-2 rounded-3xl border-2 border-arcade-cyan/60 bg-[#0D042B]/95 p-4 transition-transform duration-1000 ease-in-out"
          style={{
            gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
            transform: boardCssTransform,
          }}
          dir="ltr"
        >
          <div className="absolute -top-3 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-l-2 border-t-2 border-arcade-yellow bg-arcade-pink" />

          {Array.from({ length: gridSize * gridSize }, (_, idx) => {
            const showOrig = phase === 'memorize' && origTiles.includes(idx);
            const isPicked = picked.includes(idx);
            const showFeedback = phase === 'feedback' && targetTiles.includes(idx);
            const isWrong = wrongIndex === idx;

            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleCellTap(idx)}
                disabled={phase !== 'recall'}
                className={`aspect-square rounded-xl border transition-all ${
                  showOrig
                    ? 'border-white bg-arcade-yellow shadow-neon-yellow'
                    : isPicked || showFeedback
                    ? 'border-white bg-arcade-green shadow-neon-green'
                    : isWrong
                    ? 'animate-shake border-white bg-arcade-pink shadow-neon-pink'
                    : 'border-white/15 bg-white/10 hover:border-arcade-yellow/70 hover:bg-white/20'
                }`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
