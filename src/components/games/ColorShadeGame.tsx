'use client';

import { useEffect, useRef, useState } from 'react';
import { Eye, Play, ScanEye } from 'lucide-react';
import { sfx } from '@/lib/sfx';
import type { GameResult } from '../GameShell';

interface ShadeLevel {
  gridSize: number;
  oddIdx: number;
  baseColor: string;
  oddColor: string;
  hue: number;
}

function buildShadeLevel(level: number, prevHue: number): ShadeLevel {
  const gridSize =
    level <= 2
      ? 2
      : level <= 5
      ? 3
      : level <= 9
      ? 4
      : level <= 14
      ? 5
      : level <= 19
      ? 6
      : level <= 24
      ? 7
      : 8;
  const total = gridSize * gridSize;
  const oddIdx = Math.floor(Math.random() * total);

  // Continuous 360° procedural HSL hue generator ensuring distinct hues every level
  let hue = Math.floor(Math.random() * 360);
  if (Math.abs(hue - prevHue) < 42 || Math.abs(hue - prevHue) > 318) {
    hue = (prevHue + 75 + Math.floor(Math.random() * 180)) % 360;
  }

  const sat = 78 + Math.floor(Math.random() * 18); // 78% - 95%
  const baseL = 42 + Math.floor(Math.random() * 12); // 42% - 53%
  const deltaL = Math.max(2.8, 19.5 - level * 0.65);
  const lighter = Math.random() > 0.3;
  const oddL = lighter ? Math.min(84, baseL + deltaL) : Math.max(22, baseL - deltaL);

  return {
    gridSize,
    oddIdx,
    hue,
    baseColor: `hsl(${hue}, ${sat}%, ${baseL}%)`,
    oddColor: `hsl(${hue}, ${sat}%, ${oddL.toFixed(1)}%)`,
  };
}

function getEyeAgeLabel(level: number): string {
  if (level >= 18) return 'عين صقر 1%';
  if (level >= 14) return '18 سنة';
  if (level >= 10) return '22 سنة';
  if (level >= 6) return '28 سنة';
  return '40 سنة';
}

const START_SECONDS = 45.0;

export function ColorShadeGame({ onFinish }: { onFinish: (res: GameResult) => void }) {
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready');
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(START_SECONDS);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [board, setBoard] = useState<ShadeLevel>(() => buildShadeLevel(1, 0));
  const [shakeBoard, setShakeBoard] = useState(false);

  const timeRef = useRef(START_SECONDS);
  const lastTickRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const stateRef = useRef({ level, score, hits, misses });
  stateRef.current = { level, score, hits, misses };

  useEffect(() => {
    if (phase !== 'playing') return;
    lastTickRef.current = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;
      timeRef.current = Math.max(0, timeRef.current - dt);
      setTimeLeft(timeRef.current);

      if (timeRef.current <= 0) {
        const s = stateRef.current;
        const total = s.hits + s.misses;
        const acc = total > 0 ? Math.round((s.hits / total) * 100) : 0;
        const eyeAge = getEyeAgeLabel(s.level);
        onFinish({
          score: s.score,
          metricLabel: `المستوى ${s.level} • ${eyeAge}`,
          accuracy: acc,
          durationMs: Math.round(START_SECONDS * 1000),
          summaryText: `وصلت إلى المستوى ${s.level} (${board.gridSize}×${board.gridSize}) وحققت تصنيف «${eyeAge}» بدقة ${acc}%.`,
        });
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, board.gridSize, onFinish]);

  const startGame = () => {
    sfx.pop();
    timeRef.current = START_SECONDS;
    setTimeLeft(START_SECONDS);
    setLevel(1);
    setScore(0);
    setHits(0);
    setMisses(0);
    setBoard(buildShadeLevel(1, Math.floor(Math.random() * 360)));
    setPhase('playing');
  };

  const handleTileClick = (idx: number) => {
    if (phase !== 'playing') return;

    if (idx === board.oddIdx) {
      sfx.success();
      const nextLvl = level + 1;
      const bonus = 150 + level * 25;
      timeRef.current = Math.min(60, timeRef.current + 1.5);
      setTimeLeft(timeRef.current);
      setLevel(nextLvl);
      setScore((s) => s + bonus);
      setHits((h) => h + 1);
      setBoard(buildShadeLevel(nextLvl, board.hue));
    } else {
      sfx.error();
      timeRef.current = Math.max(0, timeRef.current - 3.0);
      setTimeLeft(timeRef.current);
      setMisses((m) => m + 1);
      setShakeBoard(true);
      setTimeout(() => setShakeBoard(false), 320);
    }
  };

  if (phase === 'ready') {
    return (
      <div className="space-y-6 py-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-arcade-green/45 bg-arcade-green/10 px-4 py-1.5 text-xs font-extrabold text-arcade-green sm:text-sm">
          <ScanEye className="h-4 w-4" />
          <span>طيف لوني عشوائي 360° — شبكة حتى 8×8</span>
        </div>
        <h2 className="arcade-text-shadow text-2xl font-black text-white sm:text-4xl">
          كم <span className="text-arcade-yellow">عمر عينك</span> الحقيقي؟
        </h2>
        <p className="mx-auto max-w-md text-sm font-bold leading-relaxed text-white/75">
          تتغير الألوان ومواقع المربعات في كل ثانية بلا أي تكرار. كل إصابة تضيف{' '}
          <span className="num-western text-arcade-green">+1.5s</span>، وكل خطأ يخصم{' '}
          <span className="num-western text-arcade-pink">-3.0s</span>.
        </p>
        <button
          type="button"
          onClick={startGame}
          className="arcade-btn mx-auto inline-flex items-center gap-2.5 rounded-full border border-white/45 bg-gradient-to-r from-[#00FF87] to-[#00CC6A] px-10 py-3.5 text-lg font-black text-[#051F12]"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>ابدأ اختبار عين الصقر</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#0D042B]/85 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-arcade-green px-3 py-1 text-sm font-black text-[#051F12]">
            المستوى <span className="num-western">{level}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-black text-arcade-cyan sm:text-sm">
            <Eye className="h-4 w-4 text-arcade-yellow" />
            <span>{getEyeAgeLabel(level)}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div
            className={`num-western rounded-xl border px-3 py-1 text-lg font-black ${
              timeLeft <= 8
                ? 'border-arcade-pink bg-arcade-pink/20 text-arcade-pink'
                : 'border-arcade-cyan/50 bg-arcade-cyan/15 text-arcade-cyan'
            }`}
          >
            {timeLeft.toFixed(1)}s
          </div>
          <div className="num-western text-xl font-black text-arcade-yellow">
            {score.toLocaleString('en-US')}
          </div>
        </div>
      </div>

      <div className="flex justify-center py-1">
        <div
          className={`grid w-full max-w-[400px] rounded-3xl border-2 border-white/20 bg-[#0D042B]/95 p-3.5 shadow-lg ${
            shakeBoard ? 'animate-shake border-arcade-pink' : ''
          }`}
          style={{
            gridTemplateColumns: `repeat(${board.gridSize}, minmax(0, 1fr))`,
            gap: board.gridSize >= 6 ? '5px' : '9px',
          }}
          dir="ltr"
        >
          {Array.from({ length: board.gridSize * board.gridSize }, (_, idx) => (
            <button
              key={`${level}-${idx}`}
              type="button"
              onClick={() => handleTileClick(idx)}
              aria-label={`مربع ${idx + 1}`}
              className="aspect-square rounded-lg border border-white/20 transition-transform active:scale-95"
              style={{
                backgroundColor: idx === board.oddIdx ? board.oddColor : board.baseColor,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
