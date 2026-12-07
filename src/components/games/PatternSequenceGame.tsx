'use client';

import { useRef, useState } from 'react';
import { Heart, Play, Shapes } from 'lucide-react';
import { sfx } from '@/lib/sfx';
import { shuffle } from '@/lib/shuffle';
import type { GameResult } from '../GameShell';

interface VisualToken {
  shape: 'triangle' | 'diamond' | 'square' | 'hex';
  rot: number;
  color: string;
}

interface SequencePuzzle {
  kind: 'numbers' | 'shapes';
  tierLabel: string;
  tierColor: string;
  promptHint: string;
  numItems?: (number | '?')[];
  numOptions?: number[];
  numAnswer?: number;
  shapeItems?: (VisualToken | '?')[];
  shapeOptions?: VisualToken[];
  shapeAnswerIdx?: number;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const SHAPE_COLORS = ['#FFE600', '#00E5FF', '#FF1E8E', '#00FF87'];
const SHAPE_TYPES: VisualToken['shape'][] = ['triangle', 'diamond', 'square', 'hex'];

function ShapeGlyph({ token, size = 38 }: { token: VisualToken; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      style={{ transform: `rotate(${token.rot}deg)` }}
    >
      {token.shape === 'triangle' && (
        <polygon points="20,4 36,34 4,34" fill={token.color} stroke="#FFFFFF" strokeWidth="2.5" />
      )}
      {token.shape === 'diamond' && (
        <polygon points="20,3 35,20 20,37 5,20" fill={token.color} stroke="#FFFFFF" strokeWidth="2.5" />
      )}
      {token.shape === 'square' && (
        <rect x="7" y="7" width="26" height="26" rx="4" fill={token.color} stroke="#FFFFFF" strokeWidth="2.5" />
      )}
      {token.shape === 'hex' && (
        <polygon
          points="20,3 35,11 35,29 20,37 5,29 5,11"
          fill={token.color}
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
      )}
      {/* Orientation dot so rotation is unmistakable */}
      <circle cx="20" cy="11" r="2.8" fill="#0D042B" />
    </svg>
  );
}

function buildNumberDistractors(answer: number): number[] {
  const set = new Set<number>([answer]);
  const deltas = [-8, -5, -3, -2, -1, 1, 2, 3, 5, 8, 12];
  let guard = 0;
  while (set.size < 4 && guard < 40) {
    guard++;
    const cand = answer + deltas[Math.floor(Math.random() * deltas.length)];
    if (cand > 0 && cand !== answer) set.add(cand);
    else set.add(answer + guard + 1);
  }
  return shuffle(Array.from(set));
}

function generateSequencePuzzle(level: number): SequencePuzzle {
  // Alternate between numeric IQ sequences and geometric shape rotation/cycle matrices
  if (level % 3 === 0) {
    const startShapeIdx = randInt(0, SHAPE_TYPES.length - 1);
    const startColIdx = randInt(0, SHAPE_COLORS.length - 1);
    const rotStep = level >= 6 ? 90 : 45;
    const baseRot = randInt(0, 3) * 45;

    const seq: VisualToken[] = Array.from({ length: 5 }, (_, i) => ({
      shape: SHAPE_TYPES[(startShapeIdx + (level >= 6 ? i : 0)) % SHAPE_TYPES.length],
      rot: (baseRot + i * rotStep) % 360,
      color: SHAPE_COLORS[(startColIdx + i) % SHAPE_COLORS.length],
    }));

    const correct = seq[4];
    const distractors: VisualToken[] = [
      { ...correct, rot: (correct.rot + 90) % 360 },
      { ...correct, color: SHAPE_COLORS[(startColIdx + 2) % SHAPE_COLORS.length] },
      {
        shape: SHAPE_TYPES[(startShapeIdx + 2) % SHAPE_TYPES.length],
        rot: (correct.rot + 45) % 360,
        color: correct.color,
      },
    ];
    const allOpts = shuffle([
      { token: correct, isAns: true },
      ...distractors.map((t) => ({ token: t, isAns: false })),
    ]);

    return {
      kind: 'shapes',
      tierLabel: level >= 6 ? 'متقدم' : 'متوسط',
      tierColor: level >= 6 ? '#FF1E8E' : '#FFE600',
      promptHint: 'اكتشف النمط الهندسي (الشكل + الدوران + اللون)',
      shapeItems: [seq[0], seq[1], seq[2], seq[3], '?'],
      shapeOptions: allOpts.map((o) => o.token),
      shapeAnswerIdx: allOpts.findIndex((o) => o.isAns),
    };
  }

  let items: number[] = [];
  let tierLabel = 'سهل';
  let tierColor = '#00FF87';
  let promptHint = 'ما هو الرقم المفقود في المتوالية؟';

  if (level <= 2) {
    // Arithmetic step
    const start = randInt(2, 18);
    const step = randInt(3, 9);
    items = Array.from({ length: 5 }, (_, i) => start + i * step);
  } else if (level <= 5) {
    // Growing step (+d, +2d, +3d, +4d)
    tierLabel = 'متوسط';
    tierColor = '#FFE600';
    const start = randInt(2, 12);
    const d = randInt(2, 5);
    let cur = start;
    items = [cur];
    for (let i = 1; i < 5; i++) {
      cur += i * d;
      items.push(cur);
    }
  } else if (level <= 8) {
    // Geometric or Fibonacci-like
    tierLabel = 'صعب';
    tierColor = '#FF9D00';
    if (Math.random() > 0.5) {
      const a = randInt(1, 5);
      const b = randInt(3, 8);
      items = [a, b, a + b, a + 2 * b, 2 * a + 3 * b];
    } else {
      const start = randInt(2, 4);
      const mult = randInt(2, 3);
      const add = randInt(1, 3);
      let cur = start;
      items = [cur];
      for (let i = 1; i < 5; i++) {
        cur = cur * mult + add;
        items.push(cur);
      }
    }
  } else {
    // Tier 4: Alternating dual stream or offset squares
    tierLabel = 'مستحيل';
    tierColor = '#FF1E8E';
    const base = randInt(2, 6);
    const offset = randInt(1, 7);
    items = Array.from({ length: 5 }, (_, i) => (base + i) * (base + i) + offset);
  }

  const answer = items[4];
  return {
    kind: 'numbers',
    tierLabel,
    tierColor,
    promptHint,
    numItems: [items[0], items[1], items[2], items[3], '?'],
    numOptions: buildNumberDistractors(answer),
    numAnswer: answer,
  };
}

export function PatternSequenceGame({ onFinish }: { onFinish: (res: GameResult) => void }) {
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready');
  const [level, setLevel] = useState(1);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [puzzle, setPuzzle] = useState<SequencePuzzle>(() => generateSequencePuzzle(1));
  const [shake, setShake] = useState(false);

  const startRef = useRef(0);

  const startGame = () => {
    sfx.pop();
    startRef.current = performance.now();
    setLevel(1);
    setLives(3);
    setScore(0);
    setHits(0);
    setMisses(0);
    setPuzzle(generateSequencePuzzle(1));
    setPhase('playing');
  };

  const handleCorrect = () => {
    sfx.success();
    const gained = 220 + level * 75;
    const nextLvl = level + 1;
    setScore((s) => s + gained);
    setHits((h) => h + 1);
    setLevel(nextLvl);
    setPuzzle(generateSequencePuzzle(nextLvl));
  };

  const handleWrong = () => {
    sfx.error();
    const nl = lives - 1;
    const nm = misses + 1;
    setLives(nl);
    setMisses(nm);
    setShake(true);
    setTimeout(() => setShake(false), 320);

    if (nl <= 0) {
      const total = hits + nm;
      const acc = total > 0 ? Math.round((hits / total) * 100) : 0;
      const dur = Math.round(performance.now() - startRef.current);
      onFinish({
        score,
        metricLabel: `المستوى ${level} • ${hits} أنماط`,
        accuracy: acc,
        durationMs: dur,
        summaryText: `تجاوزت ${hits} أنماط متصاعدة ووصلت إلى المستوى ${level} بدقة ${acc}%.`,
      });
    }
  };

  if (phase === 'ready') {
    return (
      <div className="space-y-6 py-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-arcade-green/45 bg-arcade-green/10 px-4 py-1.5 text-xs font-extrabold text-arcade-green sm:text-sm">
          <Shapes className="h-4 w-4" />
          <span>توليد لا نهائي لمتواليات الذكاء والـ IQ</span>
        </div>
        <h2 className="arcade-text-shadow text-2xl font-black text-white sm:text-4xl">
          اكشف <span className="text-arcade-green">شفرة النمط</span> التالي
        </h2>
        <p className="mx-auto max-w-md text-sm font-bold leading-relaxed text-white/75">
          تتبدل الألغاز في كل مستوى بين متواليات الأرقام والأشكال الهندسية الدوّارة بـ{' '}
          <span className="num-western text-arcade-pink">3</span> أرواح فقط.
        </p>
        <button
          type="button"
          onClick={startGame}
          className="arcade-btn mx-auto inline-flex items-center gap-2.5 rounded-full border border-white/40 bg-gradient-to-r from-[#00FF87] to-[#00B894] px-10 py-3.5 text-lg font-black text-[#051F12]"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>ابدأ اختبار الأنماط</span>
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
          <span
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-black"
            style={{ color: puzzle.tierColor }}
          >
            {puzzle.tierLabel}
          </span>
        </div>

        <div className="flex items-center gap-4">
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
          <div className="num-western text-xl font-black text-arcade-yellow">
            {score.toLocaleString('en-US')}
          </div>
        </div>
      </div>

      <div className="text-center text-xs font-extrabold text-arcade-cyan sm:text-sm">
        {puzzle.promptHint}
      </div>

      {/* Sequence Stage */}
      <div
        className={`flex flex-wrap items-center justify-center gap-2 rounded-3xl border border-arcade-cyan/45 bg-[#0D042B]/90 p-5 sm:gap-3 ${
          shake ? 'animate-shake border-arcade-pink' : ''
        }`}
        dir="ltr"
      >
        {puzzle.kind === 'numbers' &&
          puzzle.numItems?.map((item, idx) => (
            <div
              key={idx}
              className={`num-western flex h-14 min-w-[56px] items-center justify-center rounded-2xl border px-3 text-xl font-black sm:h-16 sm:min-w-[68px] sm:text-2xl ${
                item === '?'
                  ? 'border-arcade-yellow bg-arcade-yellow/15 text-arcade-yellow'
                  : 'border-white/15 bg-[#1B0B52] text-white'
              }`}
            >
              {item}
            </div>
          ))}

        {puzzle.kind === 'shapes' &&
          puzzle.shapeItems?.map((item, idx) => (
            <div
              key={idx}
              className={`flex h-16 w-16 items-center justify-center rounded-2xl border sm:h-18 sm:w-18 ${
                item === '?'
                  ? 'border-arcade-yellow bg-arcade-yellow/15 text-2xl font-black text-arcade-yellow'
                  : 'border-white/15 bg-[#1B0B52]'
              }`}
            >
              {item === '?' ? '?' : <ShapeGlyph token={item} />}
            </div>
          ))}
      </div>

      {/* Options */}
      <div className="grid grid-cols-2 gap-3" dir="ltr">
        {puzzle.kind === 'numbers' &&
          puzzle.numOptions?.map((opt, idx) => (
            <button
              key={`${level}-n-${idx}`}
              type="button"
              onClick={() => (opt === puzzle.numAnswer ? handleCorrect() : handleWrong())}
              className="arcade-btn num-western rounded-2xl border border-arcade-cyan/40 bg-[#1B0B52] py-4 text-2xl font-black text-white hover:border-arcade-yellow hover:bg-[#29117A]"
            >
              {opt}
            </button>
          ))}

        {puzzle.kind === 'shapes' &&
          puzzle.shapeOptions?.map((tok, idx) => (
            <button
              key={`${level}-s-${idx}`}
              type="button"
              onClick={() => (idx === puzzle.shapeAnswerIdx ? handleCorrect() : handleWrong())}
              className="arcade-btn flex items-center justify-center rounded-2xl border border-arcade-cyan/40 bg-[#1B0B52] py-4 hover:border-arcade-yellow hover:bg-[#29117A]"
            >
              <ShapeGlyph token={tok} size={42} />
            </button>
          ))}
      </div>
    </div>
  );
}
