'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Ban, Heart, Palette, Play, RefreshCw, Zap } from 'lucide-react';
import {
  STROOP_COLORS,
  STROOP_DECK,
  type StroopChallenge,
  type StroopColorId,
} from '@/data/stroopDeck';
import { drawEscalatingBatch, shuffle } from '@/lib/shuffle';
import { sfx } from '@/lib/sfx';
import type { GameResult } from '../GameShell';

const COLOR_BY_ID = Object.fromEntries(STROOP_COLORS.map((c) => [c.id, c]));
const TOTAL_ROUNDS = 15;
const RECIPE = [
  { tier: 'سهل', count: 6 },
  { tier: 'متوسط', count: 5 },
  { tier: 'صعب', count: 4 },
] as const;

export function StroopGame({ onFinish }: { onFinish: (res: GameResult) => void }) {
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready');
  const [deck, setDeck] = useState<StroopChallenge[]>(() => STROOP_DECK.slice(0, TOTAL_ROUNDS));
  const [roundIdx, setRoundIdx] = useState(0);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [buttonOrder, setButtonOrder] = useState(() => STROOP_COLORS);
  const [timeLeftPct, setTimeLeftPct] = useState(100);
  const [twistBanner, setTwistBanner] = useState(false);

  const gameStartRef = useRef(0);
  const roundStartRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lockedRef = useRef(false);

  const stateRef = useRef({ roundIdx, lives, score, streak, bestStreak, correctCount, deck });
  stateRef.current = { roundIdx, lives, score, streak, bestStreak, correctCount, deck };

  const endNow = useCallback(
    (finalScore: number, finalCorrect: number, maxStreak: number) => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      const dur = Math.round(performance.now() - gameStartRef.current);
      const accuracy = Math.round((finalCorrect / TOTAL_ROUNDS) * 100);
      onFinish({
        score: finalScore,
        metricLabel: `${finalCorrect}/${TOTAL_ROUNDS} • ${maxStreak}x تتابع`,
        accuracy,
        durationMs: dur,
        summaryText: `اجتزت ${finalCorrect} من أصل ${TOTAL_ROUNDS} جولة من بنك الـ 100 تحدي بأعلى سلسلة ${maxStreak}x.`,
      });
    },
    [onFinish]
  );

  const advanceRound = useCallback(
    (nextScore: number, nextLives: number, nextCorrect: number, nextStreak: number, nextBest: number) => {
      const s = stateRef.current;
      if (nextLives <= 0 || s.roundIdx + 1 >= s.deck.length) {
        endNow(nextScore, nextCorrect, nextBest);
        return;
      }

      const nextIdx = s.roundIdx + 1;
      const nextChallenge = s.deck[nextIdx];
      const prevChallenge = s.deck[s.roundIdx];
      if (nextChallenge.mode !== prevChallenge.mode) {
        sfx.twist();
        setTwistBanner(true);
        setTimeout(() => setTwistBanner(false), 1100);
      }

      // Shuffle button positions in Hard phase to prevent muscle-memory guessing!
      if (nextIdx >= 10) {
        setButtonOrder(shuffle(STROOP_COLORS));
      }

      setRoundIdx(nextIdx);
      setTimeLeftPct(100);
      roundStartRef.current = performance.now();
      lockedRef.current = false;
    },
    [endNow]
  );

  useEffect(() => {
    if (phase !== 'playing') return;
    const limitMs = deck[roundIdx]?.limitMs ?? 3000;

    const tick = () => {
      const elapsed = performance.now() - roundStartRef.current;
      const pct = Math.max(0, 100 - (elapsed / limitMs) * 100);
      setTimeLeftPct(pct);

      if (elapsed >= limitMs && !lockedRef.current) {
        lockedRef.current = true;
        sfx.error();
        const s = stateRef.current;
        const nl = s.lives - 1;
        setLives(nl);
        setStreak(0);
        advanceRound(s.score, nl, s.correctCount, 0, s.bestStreak);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, roundIdx, deck, advanceRound]);

  const startGame = () => {
    sfx.pop();
    const picked = drawEscalatingBatch('rupooza_seen_stroop_v1', STROOP_DECK, RECIPE);
    setDeck(picked);
    setButtonOrder(STROOP_COLORS);
    setRoundIdx(0);
    setLives(3);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setCorrectCount(0);
    setTwistBanner(false);
    setTimeLeftPct(100);
    lockedRef.current = false;
    gameStartRef.current = performance.now();
    roundStartRef.current = performance.now();
    setPhase('playing');
  };

  const handleChoice = (colorId: StroopColorId) => {
    if (phase !== 'playing' || lockedRef.current) return;
    lockedRef.current = true;

    const s = stateRef.current;
    const current = s.deck[s.roundIdx];
    const isHit =
      current.mode === 'ink'
        ? colorId === current.inkId
        : current.mode === 'word'
        ? colorId === current.wordId
        : colorId !== current.inkId && colorId !== current.wordId;

    if (isHit) {
      const elapsed = performance.now() - roundStartRef.current;
      const speedBonus = Math.max(40, Math.round(((current.limitMs - elapsed) / current.limitMs) * 180));
      const newStreak = s.streak + 1;
      const newBest = Math.max(s.bestStreak, newStreak);
      const modeMult = current.mode === 'avoid' ? 190 : 140;
      const gained = modeMult + speedBonus + newStreak * 20;
      const newScore = s.score + gained;
      const newCorrect = s.correctCount + 1;

      sfx.success();
      setScore(newScore);
      setStreak(newStreak);
      setBestStreak(newBest);
      setCorrectCount(newCorrect);
      advanceRound(newScore, s.lives, newCorrect, newStreak, newBest);
    } else {
      sfx.error();
      const nl = s.lives - 1;
      setLives(nl);
      setStreak(0);
      advanceRound(s.score, nl, s.correctCount, 0, s.bestStreak);
    }
  };

  if (phase === 'ready') {
    return (
      <div className="space-y-6 py-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-arcade-pink/45 bg-arcade-pink/15 px-4 py-1.5 text-xs font-extrabold text-arcade-yellow sm:text-sm">
          <Palette className="h-4 w-4 text-arcade-pink" />
          <span>100 تحدي عشوائي عبر 6 ألوان و3 قواعد متصاعدة</span>
        </div>
        <h2 className="arcade-text-shadow text-2xl font-black text-white sm:text-4xl">
          فخ <span className="text-arcade-cyan">ستروب</span> المتطور
        </h2>
        <p className="mx-auto max-w-md text-sm font-bold leading-relaxed text-white/75">
          الجولات الأولى تختبر <span className="text-arcade-cyan">لون الحبر</span>، ثم تنقلب
          إلى <span className="text-arcade-yellow">الكلمة</span>، وفي النهاية{' '}
          <span className="text-arcade-pink">فخ النفي</span> (اختر لوناً مختلفاً عن كليهما)!
        </p>

        <button
          type="button"
          onClick={startGame}
          className="arcade-btn mx-auto inline-flex items-center gap-2.5 rounded-full border border-white/40 bg-gradient-to-r from-[#FF1E8E] to-[#D60B72] px-10 py-3.5 text-lg font-black text-white"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>ابدأ تحدي ستروب</span>
        </button>
      </div>
    );
  }

  const current = deck[roundIdx];
  const wordSpec = COLOR_BY_ID[current.wordId];
  const inkSpec = COLOR_BY_ID[current.inkId];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#0D042B]/85 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="num-western rounded-xl bg-arcade-yellow px-3 py-1 text-sm font-black text-[#110538]">
            {roundIdx + 1} / {deck.length}
          </span>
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

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1 text-sm font-black text-arcade-cyan">
            <Zap className="h-4 w-4 text-arcade-yellow" />
            <span className="num-western">{streak}x</span>
          </div>
          <div className="num-western text-xl font-black text-arcade-yellow">
            {score.toLocaleString('en-US')}
          </div>
        </div>
      </div>

      <div
        className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-black sm:text-base ${
          current.mode === 'ink'
            ? 'border-arcade-cyan/50 bg-arcade-cyan/15 text-arcade-cyan'
            : current.mode === 'word'
            ? 'border-arcade-yellow/60 bg-arcade-yellow/15 text-arcade-yellow'
            : 'border-arcade-pink/65 bg-arcade-pink/25 text-white'
        }`}
      >
        {twistBanner ? (
          <>
            <AlertTriangle className="h-5 w-5 text-arcade-yellow" />
            <span>تبدّلت القاعدة الآن!</span>
          </>
        ) : current.mode === 'ink' ? (
          <>
            <Palette className="h-5 w-5" />
            <span>اضغط لون الحبر (تجاهل الكلمة)</span>
          </>
        ) : current.mode === 'word' ? (
          <>
            <RefreshCw className="h-5 w-5" />
            <span>اقرأ الكلمة نفسها (تجاهل الحبر)</span>
          </>
        ) : (
          <>
            <Ban className="h-5 w-5 text-arcade-yellow" />
            <span>فخ النفي: اختر لوناً ليس الحبر ولا الكلمة!</span>
          </>
        )}
      </div>

      <div className="h-3 w-full overflow-hidden rounded-full border border-white/15 bg-[#0D042B] p-0.5">
        <div
          className={`h-full rounded-full transition-none ${
            timeLeftPct < 35 ? 'bg-arcade-pink' : 'bg-gradient-to-r from-arcade-cyan to-arcade-yellow'
          }`}
          style={{ width: `${timeLeftPct}%` }}
        />
      </div>

      <div className="flex h-36 items-center justify-center rounded-3xl border border-white/15 bg-[#0D042B]/90 shadow-inner sm:h-40">
        <span
          className="text-6xl font-black tracking-wide sm:text-7xl"
          style={{
            color: inkSpec.hex,
            textShadow: '0 5px 0 #070316, 0 0 28px rgba(255,255,255,0.16)',
          }}
        >
          {wordSpec.label}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {buttonOrder.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => handleChoice(c.id)}
            className="arcade-btn rounded-2xl border border-white/60 py-3.5 text-base font-black sm:py-4 sm:text-lg"
            style={{
              backgroundColor: c.hex,
              color: c.textDark ? '#110538' : '#FFFFFF',
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}
