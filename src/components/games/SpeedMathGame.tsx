'use client';

import { useEffect, useRef, useState } from 'react';
import { Calculator, Play, Zap } from 'lucide-react';
import { sfx } from '@/lib/sfx';
import { shuffle } from '@/lib/shuffle';
import type { GameResult } from '../GameShell';

interface MathQuestion {
  prompt: string;
  tierLabel: string;
  tierColor: string;
  options: number[];
  answer: number;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function buildDistractors(answer: number): number[] {
  const set = new Set<number>([answer]);
  const offsets = [-12, -10, -4, -3, -2, -1, 1, 2, 3, 4, 10, 12];
  let guard = 0;
  while (set.size < 4 && guard < 40) {
    guard++;
    const delta = offsets[Math.floor(Math.random() * offsets.length)];
    const cand = answer + delta;
    if (cand >= 0 && cand !== answer) {
      set.add(cand);
    } else if (answer + guard > 0) {
      set.add(answer + guard);
    }
  }
  return shuffle(Array.from(set));
}

function generateMathQuestion(solvedCount: number, seenSet: Set<string>): MathQuestion {
  for (let attempt = 0; attempt < 25; attempt++) {
    let prompt = '';
    let answer = 0;
    let tierLabel = 'سهل';
    let tierColor = '#00FF87';

    if (solvedCount < 5) {
      // Tier 1: Fast addition & subtraction
      const a = randInt(9, 45);
      const b = randInt(6, 34);
      if (Math.random() > 0.45) {
        prompt = `${a} + ${b} = ?`;
        answer = a + b;
      } else {
        const hi = Math.max(a, b) + 5;
        const lo = Math.min(a, b);
        prompt = `${hi} - ${lo} = ?`;
        answer = hi - lo;
      }
    } else if (solvedCount < 11) {
      // Tier 2: Multiplication & exact division
      tierLabel = 'متوسط';
      tierColor = '#FFE600';
      if (Math.random() > 0.4) {
        const a = randInt(4, 14);
        const b = randInt(3, 12);
        prompt = `${a} × ${b} = ?`;
        answer = a * b;
      } else {
        const divisor = randInt(3, 12);
        const quot = randInt(4, 15);
        const dividend = divisor * quot;
        prompt = `${dividend} ÷ ${divisor} = ?`;
        answer = quot;
      }
    } else if (solvedCount < 18) {
      // Tier 3: Compound expressions
      tierLabel = 'صعب';
      tierColor = '#FF9D00';
      const a = randInt(4, 12);
      const b = randInt(3, 9);
      const c = randInt(5, 25);
      if (Math.random() > 0.5) {
        prompt = `(${a} × ${b}) + ${c} = ?`;
        answer = a * b + c;
      } else {
        const base = a * b + c;
        prompt = `${base} - (${a} × ${b}) = ?`;
        answer = c;
      }
    } else {
      // Tier 4: Algebra / missing term traps
      tierLabel = 'مستحيل';
      tierColor = '#FF1E8E';
      const x = randInt(4, 16);
      const m = randInt(3, 9);
      const k = randInt(4, 22);
      const total = x * m + k;
      prompt = `(? × ${m}) + ${k} = ${total}`;
      answer = x;
    }

    if (!seenSet.has(prompt) || attempt === 24) {
      seenSet.add(prompt);
      return {
        prompt,
        tierLabel,
        tierColor,
        options: buildDistractors(answer),
        answer,
      };
    }
  }
  return {
    prompt: '12 + 18 = ?',
    tierLabel: 'سهل',
    tierColor: '#00FF87',
    options: [28, 30, 32, 34],
    answer: 30,
  };
}

const START_SECONDS = 45.0;

export function SpeedMathGame({ onFinish }: { onFinish: (res: GameResult) => void }) {
  const seenRef = useRef<Set<string>>(new Set());
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [solved, setSolved] = useState(0);
  const [misses, setMisses] = useState(0);
  const [timeLeft, setTimeLeft] = useState(START_SECONDS);
  const [question, setQuestion] = useState<MathQuestion>(() =>
    generateMathQuestion(0, seenRef.current)
  );
  const [shakeBox, setShakeBox] = useState(false);

  const timeRef = useRef(START_SECONDS);
  const lastTickRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const stateRef = useRef({ score, bestStreak, solved, misses });
  stateRef.current = { score, bestStreak, solved, misses };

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
        const total = s.solved + s.misses;
        const acc = total > 0 ? Math.round((s.solved / total) * 100) : 0;
        onFinish({
          score: s.score,
          metricLabel: `${s.solved} معادلة • ${s.bestStreak}x`,
          accuracy: acc,
          durationMs: Math.round(START_SECONDS * 1000),
          summaryText: `حللت ${s.solved} معادلة ذهنية بأعلى تتابع ${s.bestStreak}x ودقة ${acc}%.`,
        });
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, onFinish]);

  const startGame = () => {
    sfx.pop();
    seenRef.current = new Set();
    timeRef.current = START_SECONDS;
    setTimeLeft(START_SECONDS);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setSolved(0);
    setMisses(0);
    setQuestion(generateMathQuestion(0, seenRef.current));
    setPhase('playing');
  };

  const handlePick = (val: number) => {
    if (phase !== 'playing') return;
    if (val === question.answer) {
      sfx.success();
      const nextSolved = solved + 1;
      const nextStreak = streak + 1;
      const nextBest = Math.max(bestStreak, nextStreak);
      const tierMult = nextSolved >= 18 ? 220 : nextSolved >= 11 ? 180 : nextSolved >= 5 ? 140 : 110;
      const gained = tierMult + nextStreak * 18;
      timeRef.current = Math.min(60, timeRef.current + 1.5);
      setTimeLeft(timeRef.current);
      setSolved(nextSolved);
      setStreak(nextStreak);
      setBestStreak(nextBest);
      setScore((s) => s + gained);
      setQuestion(generateMathQuestion(nextSolved, seenRef.current));
    } else {
      sfx.error();
      timeRef.current = Math.max(0, timeRef.current - 2.5);
      setTimeLeft(timeRef.current);
      setStreak(0);
      setMisses((m) => m + 1);
      setShakeBox(true);
      setTimeout(() => setShakeBox(false), 320);
    }
  };

  if (phase === 'ready') {
    return (
      <div className="space-y-6 py-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-arcade-cyan/45 bg-arcade-cyan/15 px-4 py-1.5 text-xs font-extrabold text-arcade-cyan sm:text-sm">
          <Calculator className="h-4 w-4" />
          <span>معادلات تتولد لا نهائياً — 4 مستويات</span>
        </div>
        <h2 className="arcade-text-shadow text-2xl font-black text-white sm:text-4xl">
          تحدي <span className="text-arcade-yellow">الحساب الذهني</span> السريع
        </h2>
        <p className="mx-auto max-w-md text-sm font-bold leading-relaxed text-white/75">
          أجب عن أكبر عدد من المعادلات في <span className="num-western text-arcade-cyan">45</span> ثانية.
          كل إجابة صحيحة تضيف <span className="num-western text-arcade-green">+1.5s</span> وتصعّب المستوى.
        </p>
        <button
          type="button"
          onClick={startGame}
          className="arcade-btn mx-auto inline-flex items-center gap-2.5 rounded-full border border-white/40 bg-gradient-to-r from-[#00E5FF] to-[#00A8FF] px-10 py-3.5 text-lg font-black text-[#071324]"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>ابدأ تحدي الحساب</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#0D042B]/85 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-1 text-xs font-black"
            style={{ color: question.tierColor }}
          >
            {question.tierLabel}
          </span>
          <div className="flex items-center gap-1 text-sm font-black text-arcade-cyan">
            <Zap className="h-4 w-4 text-arcade-yellow" />
            <span className="num-western">{streak}x</span>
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

      <div
        className={`flex min-h-[150px] items-center justify-center rounded-3xl border border-arcade-cyan/45 bg-[#0D042B]/90 p-6 ${
          shakeBox ? 'animate-shake border-arcade-pink' : ''
        }`}
      >
        <span className="num-western text-4xl font-black tracking-wide text-white sm:text-5xl">
          {question.prompt}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {question.options.map((opt, idx) => (
          <button
            key={`${question.prompt}-${idx}`}
            type="button"
            onClick={() => handlePick(opt)}
            className="arcade-btn num-western rounded-2xl border border-arcade-cyan/40 bg-[#1B0B52] py-4 text-2xl font-black text-white transition-all hover:border-arcade-yellow hover:bg-[#29117A] sm:text-3xl"
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
