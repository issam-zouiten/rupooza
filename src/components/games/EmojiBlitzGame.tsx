'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Clapperboard, Play, Sparkles } from 'lucide-react';
import { EMOJI_QUESTIONS, type EmojiQuestion } from '@/data/emojiQuestions';
import { drawEscalatingBatch, shuffle } from '@/lib/shuffle';
import { sfx } from '@/lib/sfx';
import type { GameResult } from '../GameShell';

interface ActiveQuestion {
  id: string;
  emojis: string;
  tier: EmojiQuestion['tier'];
  tierColor: string;
  category: string;
  options: string[];
  correctIdx: number;
}

const LIMIT_MS = 8500;
const RECIPE = [
  { tier: 'سهل', count: 3 },
  { tier: 'متوسط', count: 3 },
  { tier: 'صعب', count: 2 },
  { tier: 'مستحيل', count: 2 },
] as const;

function prepareBatch(): ActiveQuestion[] {
  const picked = drawEscalatingBatch('rupooza_seen_emoji_v1', EMOJI_QUESTIONS, RECIPE);
  return picked.map((q) => {
    const tagged = q.options.map((text, idx) => ({ text, isCorrect: idx === q.correctIdx }));
    const mixed = shuffle(tagged);
    return {
      id: q.id,
      emojis: q.emojis,
      tier: q.tier,
      tierColor: q.tierColor,
      category: q.category,
      options: mixed.map((m) => m.text),
      correctIdx: mixed.findIndex((m) => m.isCorrect),
    };
  });
}

export function EmojiBlitzGame({ onFinish }: { onFinish: (res: GameResult) => void }) {
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready');
  const [questions, setQuestions] = useState<ActiveQuestion[]>(() =>
    EMOJI_QUESTIONS.slice(0, 10).map((q) => ({ ...q, options: [...q.options] }))
  );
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

  const stateRef = useRef({ qIdx, score, corrects, questions });
  stateRef.current = { qIdx, score, corrects, questions };

  const nextStep = useCallback(
    (nextScore: number, nextCorrects: number) => {
      const s = stateRef.current;
      if (s.qIdx + 1 >= s.questions.length) {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        const dur = Math.round(performance.now() - gameStartRef.current);
        const acc = Math.round((nextCorrects / s.questions.length) * 100);
        onFinish({
          score: nextScore,
          metricLabel: `${nextCorrects}/${s.questions.length}`,
          accuracy: acc,
          durationMs: dur,
          summaryText: `فككت شفرة ${nextCorrects} من ${s.questions.length} لغز إيموجي عشوائي من بنك الـ 100 لغز بدقة ${acc}%.`,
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
      const elapsed = performance.now() - qStartRef.current;
      const pct = Math.max(0, 100 - (elapsed / LIMIT_MS) * 100);
      setTimePct(pct);

      if (elapsed >= LIMIT_MS && !lockedRef.current) {
        lockedRef.current = true;
        sfx.error();
        setPickedIdx(-1);
        window.setTimeout(() => {
          nextStep(stateRef.current.score, stateRef.current.corrects);
        }, 700);
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, qIdx, nextStep]);

  const startGame = () => {
    sfx.pop();
    const qs = prepareBatch();
    setQuestions(qs);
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

    const q = questions[qIdx];
    const elapsed = performance.now() - qStartRef.current;
    const isCorrect = optIdx === q.correctIdx;

    let nextScore = score;
    let nextCorrects = corrects;

    if (isCorrect) {
      sfx.success();
      const tierBonus = q.tier === 'مستحيل' ? 240 : q.tier === 'صعب' ? 190 : 150;
      const speedBonus = Math.max(40, Math.round(((LIMIT_MS - elapsed) / LIMIT_MS) * 160));
      nextScore += tierBonus + speedBonus;
      nextCorrects += 1;
      setScore(nextScore);
      setCorrects(nextCorrects);
    } else {
      sfx.error();
    }

    window.setTimeout(() => nextStep(nextScore, nextCorrects), 750);
  };

  const trigger5050 = () => {
    if (used5050 || lockedRef.current) return;
    const q = questions[qIdx];
    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== q.correctIdx);
    const toRemove = wrongIndices.sort(() => Math.random() - 0.5).slice(0, 2);
    setEliminated(toRemove);
    setUsed5050(true);
    sfx.twist();
  };

  if (phase === 'ready') {
    return (
      <div className="space-y-6 py-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-purple-400/45 bg-purple-500/15 px-4 py-1.5 text-xs font-extrabold text-purple-200 sm:text-sm">
          <Clapperboard className="h-4 w-4 text-arcade-pink" />
          <span>100 لغز متجدد للأفلام والأنمي والثقافة</span>
        </div>
        <h2 className="arcade-text-shadow text-2xl font-black text-white sm:text-4xl">
          خَمِّن الإجابة من <span className="text-arcade-yellow">الإيموجي</span>
        </h2>
        <p className="mx-auto max-w-md text-sm font-bold leading-relaxed text-white/75">
          كل محاولة تسحب لك <span className="num-western text-arcade-cyan">10</span> ألغاز مختلفة
          متصاعدة الصعوبة دون تكرار، مع مساعدة <span className="num-western text-arcade-yellow">50/50</span>.
        </p>
        <button
          type="button"
          onClick={startGame}
          className="arcade-btn mx-auto inline-flex items-center gap-2.5 rounded-full border border-white/40 bg-gradient-to-r from-[#8B4DFF] to-[#FF1E8E] px-10 py-3.5 text-lg font-black text-white"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>ابدأ تحدي الإيموجي</span>
        </button>
      </div>
    );
  }

  const q = questions[qIdx];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#0D042B]/85 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="num-western rounded-xl bg-arcade-yellow px-3 py-1 text-sm font-black text-[#110538]">
            {qIdx + 1} / {questions.length}
          </span>
          <span
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-black"
            style={{ color: q.tierColor }}
          >
            {q.tier} • {q.category}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={trigger5050}
            disabled={used5050 || pickedIdx !== null}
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

      <div className="flex min-h-[136px] items-center justify-center rounded-3xl border border-arcade-cyan/50 bg-[#0D042B]/90 p-6">
        <span className="text-center text-4xl tracking-wider sm:text-6xl" dir="ltr">
          {q.emojis}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {q.options.map((opt, idx) => {
          const isElim = eliminated.includes(idx);
          const isReveal = pickedIdx !== null;
          const isCorrect = idx === q.correctIdx;
          const isWrongPicked = pickedIdx === idx && !isCorrect;

          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleAnswer(idx)}
              disabled={isElim || isReveal}
              className={`arcade-btn rounded-2xl border px-4 py-3.5 text-base font-black transition-all sm:text-lg ${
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
    </div>
  );
}
