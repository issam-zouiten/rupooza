'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BrainCircuit, CheckCircle2, Play, Sparkles, XCircle } from 'lucide-react';
import { LOGIC_RIDDLES, type LogicRiddle } from '@/data/logicRiddles';
import { drawEscalatingBatch } from '@/lib/shuffle';
import { sfx } from '@/lib/sfx';
import type { GameResult } from '../GameShell';

const LIMIT_MS = 12500;
const RECIPE = [
  { tier: 'سهل', count: 3 },
  { tier: 'متوسط', count: 3 },
  { tier: 'صعب', count: 2 },
  { tier: 'مستحيل', count: 2 },
] as const;

export function LogicRiddlesGame({ onFinish }: { onFinish: (res: GameResult) => void }) {
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready');
  const [riddles, setRiddles] = useState<LogicRiddle[]>(() => LOGIC_RIDDLES.slice(0, 10));
  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [corrects, setCorrects] = useState(0);
  const [pickedIdx, setPickedIdx] = useState<number | null>(null);
  const [eliminated, setEliminated] = useState<number[]>([]);
  const [used5050, setUsed5050] = useState(false);
  const [timePct, setTimePct] = useState(100);

  const qStartRef = useRef(0);
  const gameStartRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lockedRef = useRef(false);

  const stateRef = useRef({ qIdx, score, corrects, riddles });
  stateRef.current = { qIdx, score, corrects, riddles };

  const advance = useCallback(
    (nextScore: number, nextCorrects: number) => {
      const s = stateRef.current;
      if (s.qIdx + 1 >= s.riddles.length) {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        const dur = Math.round(performance.now() - gameStartRef.current);
        const acc = Math.round((nextCorrects / s.riddles.length) * 100);
        onFinish({
          score: nextScore,
          metricLabel: `${nextCorrects}/${s.riddles.length} ألغاز`,
          accuracy: acc,
          durationMs: dur,
          summaryText: `حللت ${nextCorrects} من أصل ${s.riddles.length} ألغاز منطقية من بنك الـ 100 لغز بدقة ${acc}%.`,
        });
        return;
      }

      setQIdx((i) => i + 1);
      setPickedIdx(null);
      setEliminated([]);
      setTimePct(100);
      qStartRef.current = performance.now();
      lockedRef.current = false;
    },
    [onFinish]
  );

  useEffect(() => {
    if (phase !== 'playing') return;

    const loop = () => {
      if (lockedRef.current) return;
      const elapsed = performance.now() - qStartRef.current;
      const pct = Math.max(0, 100 - (elapsed / LIMIT_MS) * 100);
      setTimePct(pct);

      if (elapsed >= LIMIT_MS) {
        lockedRef.current = true;
        sfx.error();
        setPickedIdx(-1);
        window.setTimeout(() => {
          advance(stateRef.current.score, stateRef.current.corrects);
        }, 1800);
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, qIdx, advance]);

  const startGame = () => {
    sfx.pop();
    const batch = drawEscalatingBatch('rupooza_seen_riddles_v1', LOGIC_RIDDLES, RECIPE);
    setRiddles(batch);
    setQIdx(0);
    setScore(0);
    setCorrects(0);
    setPickedIdx(null);
    setEliminated([]);
    setUsed5050(false);
    setTimePct(100);
    lockedRef.current = false;
    gameStartRef.current = performance.now();
    qStartRef.current = performance.now();
    setPhase('playing');
  };

  const handleAnswer = (optIdx: number) => {
    if (phase !== 'playing' || lockedRef.current || eliminated.includes(optIdx)) return;
    lockedRef.current = true;
    setPickedIdx(optIdx);

    const r = riddles[qIdx];
    const elapsed = performance.now() - qStartRef.current;
    const isCorrect = optIdx === r.correctIdx;

    let nextScore = score;
    let nextCorrects = corrects;

    if (isCorrect) {
      sfx.success();
      const tierBonus =
        r.tier === 'مستحيل' ? 280 : r.tier === 'صعب' ? 220 : r.tier === 'متوسط' ? 180 : 140;
      const speedBonus = Math.max(40, Math.round(((LIMIT_MS - elapsed) / LIMIT_MS) * 140));
      nextScore += tierBonus + speedBonus;
      nextCorrects += 1;
      setScore(nextScore);
      setCorrects(nextCorrects);
    } else {
      sfx.error();
    }

    window.setTimeout(() => advance(nextScore, nextCorrects), 1850);
  };

  const trigger5050 = () => {
    if (used5050 || lockedRef.current) return;
    const r = riddles[qIdx];
    const wrongs = [0, 1, 2, 3].filter((i) => i !== r.correctIdx);
    const toRemove = wrongs.sort(() => Math.random() - 0.5).slice(0, 2);
    setEliminated(toRemove);
    setUsed5050(true);
    sfx.twist();
  };

  if (phase === 'ready') {
    return (
      <div className="space-y-6 py-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-arcade-pink/45 bg-arcade-pink/15 px-4 py-1.5 text-xs font-extrabold text-arcade-yellow sm:text-sm">
          <BrainCircuit className="h-4 w-4 text-arcade-pink" />
          <span>100 لغز منطقي عشوائي — تتدرج حتى المستوى المستحيل</span>
        </div>
        <h2 className="arcade-text-shadow text-2xl font-black text-white sm:text-4xl">
          هل تنجو من <span className="text-arcade-pink">أفخاخ المنطق</span>؟
        </h2>
        <p className="mx-auto max-w-md text-sm font-bold leading-relaxed text-white/75">
          تُختار لك <span className="num-western text-arcade-cyan">10</span> ألغاز مختلفة في كل جولة
          دون تكرار، مع تفسير فوري بعد كل سؤال ووسيلة مساعدة <span className="num-western text-arcade-yellow">50/50</span>.
        </p>
        <button
          type="button"
          onClick={startGame}
          className="arcade-btn mx-auto inline-flex items-center gap-2.5 rounded-full border border-white/40 bg-gradient-to-r from-[#FF1E8E] to-[#B8085E] px-10 py-3.5 text-lg font-black text-white"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>ابدأ تحدي المنطق</span>
        </button>
      </div>
    );
  }

  const r = riddles[qIdx];
  const isReveal = pickedIdx !== null;
  const wasCorrect = pickedIdx === r.correctIdx;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#0D042B]/85 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="num-western rounded-xl bg-arcade-yellow px-3 py-1 text-sm font-black text-[#110538]">
            {qIdx + 1} / {riddles.length}
          </span>
          <span
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-black"
            style={{ color: r.tierColor }}
          >
            {r.tier} • {r.category}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={trigger5050}
            disabled={used5050 || isReveal}
            className="arcade-btn inline-flex items-center gap-1 rounded-full border border-arcade-yellow/60 bg-arcade-yellow/15 px-3 py-1 text-xs font-black text-arcade-yellow disabled:opacity-35"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="num-western">50/50</span>
          </button>
          <div className="num-western text-xl font-black text-arcade-yellow">
            {score.toLocaleString('en-US')}
          </div>
        </div>
      </div>

      <div className="h-3 w-full overflow-hidden rounded-full border border-white/15 bg-[#0D042B] p-0.5">
        <div
          className={`h-full rounded-full transition-none ${
            timePct < 30 ? 'bg-arcade-pink' : 'bg-gradient-to-r from-arcade-cyan to-arcade-yellow'
          }`}
          style={{ width: `${timePct}%` }}
        />
      </div>

      <div className="rounded-3xl border border-arcade-cyan/45 bg-[#0D042B]/90 p-5 text-center sm:p-6">
        <p className="text-base font-extrabold leading-relaxed text-white sm:text-xl">
          {r.question}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {r.options.map((opt, idx) => {
          const isElim = eliminated.includes(idx);
          const isCorrect = idx === r.correctIdx;
          const isWrongPicked = pickedIdx === idx && !isCorrect;

          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleAnswer(idx)}
              disabled={isElim || isReveal}
              className={`arcade-btn rounded-2xl border px-4 py-3.5 text-sm font-black transition-all sm:text-base ${
                isElim
                  ? 'border-white/10 bg-white/5 text-white/20 opacity-40 shadow-none'
                  : isReveal && isCorrect
                  ? 'border-white bg-arcade-green text-[#051F12] shadow-neon-green'
                  : isWrongPicked
                  ? 'animate-shake border-white bg-arcade-pink text-white shadow-neon-pink'
                  : 'border-arcade-cyan/40 bg-[#1B0B52] text-white hover:border-arcade-yellow hover:bg-[#29117A]'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {isReveal && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-bold leading-relaxed sm:text-sm ${
            wasCorrect
              ? 'border-arcade-green/50 bg-arcade-green/15 text-arcade-green'
              : 'border-arcade-pink/50 bg-arcade-pink/15 text-white'
          }`}
        >
          {wasCorrect ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-arcade-green" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-arcade-pink" />
          )}
          <span>{r.explanation}</span>
        </div>
      )}
    </div>
  );
}
