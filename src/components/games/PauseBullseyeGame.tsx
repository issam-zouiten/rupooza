'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Hand, Play } from 'lucide-react';
import { sfx } from '@/lib/sfx';
import type { GameResult } from '../GameShell';

interface StageDef {
  stage: number;
  label: string;
  mode: 'horiz' | 'orbit' | 'dual';
  speed: number;
  tolerance: number;
}

interface StageRandom {
  phaseOffset: number;
  targetAngle: number;
  direction: 1 | -1;
}

const STAGES: StageDef[] = [
  { stage: 1, label: 'السرعة 1.0x • أفقي متوازن', mode: 'horiz', speed: 2.3, tolerance: 0.24 },
  { stage: 2, label: 'السرعة 1.6x • مدار دائري', mode: 'orbit', speed: 3.4, tolerance: 0.26 },
  { stage: 3, label: 'السرعة 2.1x • أفقي سريع', mode: 'horiz', speed: 4.1, tolerance: 0.20 },
  { stage: 4, label: 'السرعة 2.5x • التحام البرقين', mode: 'dual', speed: 4.5, tolerance: 0.20 },
  { stage: 5, label: 'السرعة 3.0x • مدار عشوائي عكسي', mode: 'orbit', speed: 5.1, tolerance: 0.21 },
  { stage: 6, label: 'السرعة 3.5x • تصادم البرقين', mode: 'dual', speed: 5.8, tolerance: 0.17 },
  { stage: 7, label: 'السرعة 4.0x • البرق المستحيل', mode: 'dual', speed: 6.7, tolerance: 0.15 },
];

function createRunRandoms(): StageRandom[] {
  return STAGES.map(() => ({
    phaseOffset: 0.4 + Math.random() * 4.5,
    targetAngle: (Math.random() * 2 - 1) * Math.PI,
    direction: Math.random() > 0.5 ? 1 : -1,
  }));
}

export function PauseBullseyeGame({ onFinish }: { onFinish: (res: GameResult) => void }) {
  const [phase, setPhase] = useState<'ready' | 'playing' | 'frozen'>('ready');
  const [stageIdx, setStageIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [perfects, setPerfects] = useState(0);
  const [accuracies, setAccuracies] = useState<number[]>([]);
  const [lastFeedback, setLastFeedback] = useState<{ text: string; pts: number; color: string } | null>(
    null
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const gameStartRef = useRef(0);
  const currentErrorRef = useRef(1);
  const randomsRef = useRef<StageRandom[]>(createRunRandoms());
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const stage = STAGES[stageIdx];

  const drawCanvas = useCallback((t: number, st: StageDef, rnd: StageRandom, frozen: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const CX = W / 2;
    const CY = H / 2;

    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createRadialGradient(CX, CY, 20, CX, CY, 260);
    bg.addColorStop(0, '#230B68');
    bg.addColorStop(1, '#0D042B');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const drawBolt = (x: number, y: number, scale: number, fill: string, glow: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.shadowColor = glow;
      ctx.shadowBlur = 18;
      ctx.fillStyle = fill;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(8, -34);
      ctx.lineTo(-22, 3);
      ctx.lineTo(-2, 3);
      ctx.lineTo(-9, 34);
      ctx.lineTo(22, -4);
      ctx.lineTo(2, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const effectiveT = t * rnd.direction + rnd.phaseOffset;

    if (st.mode === 'horiz') {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.strokeStyle = '#00E5FF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(40, CY - 18, W - 80, 36, 18);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(CX, CY, 50, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 230, 0, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#FFE600';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(CX, CY, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#00FF87';
      ctx.fill();

      const posNorm = Math.sin(effectiveT * st.speed);
      currentErrorRef.current = Math.abs(posNorm);
      const bx = CX + posNorm * (W / 2 - 72);
      const hit = currentErrorRef.current <= st.tolerance;
      drawBolt(bx, CY, hit ? 1.25 : 1.0, hit ? '#00FF87' : '#FFE600', hit ? '#00FF87' : '#FF1E8E');
    } else if (st.mode === 'orbit') {
      const R = 115;
      const tAng = rnd.targetAngle;

      ctx.beginPath();
      ctx.arc(CX, CY, R, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.26)';
      ctx.lineWidth = 18;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(CX, CY, R, tAng - 0.25, tAng + 0.25);
      ctx.strokeStyle = '#00FF87';
      ctx.lineWidth = 22;
      ctx.stroke();

      // Target dot on the green zone
      const tx = CX + Math.cos(tAng) * R;
      const ty = CY + Math.sin(tAng) * R;
      ctx.beginPath();
      ctx.arc(tx, ty, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#FFE600';
      ctx.fill();

      const ang = tAng + effectiveT * st.speed;
      const diff = Math.atan2(Math.sin(ang - tAng), Math.cos(ang - tAng));
      currentErrorRef.current = Math.abs(diff) / Math.PI;
      const bx = CX + Math.cos(ang) * R;
      const by = CY + Math.sin(ang) * R;
      const hit = currentErrorRef.current <= st.tolerance * 0.45;
      drawBolt(bx, by, hit ? 1.2 : 0.95, hit ? '#00FF87' : '#FFE600', '#00E5FF');
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.strokeStyle = '#FF1E8E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(34, CY - 18, W - 68, 36, 18);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(CX, CY, 54, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 230, 0, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#FFE600';
      ctx.lineWidth = 5;
      ctx.stroke();

      const distNorm = Math.abs(Math.sin(effectiveT * st.speed));
      currentErrorRef.current = distNorm;
      const distPx = distNorm * (W / 2 - 70);
      if (distPx < 12 && frozen) {
        drawBolt(CX, CY, 1.4, '#00FF87', '#FFE600');
      } else {
        drawBolt(CX - distPx, CY, 1.0, '#FF1E8E', '#FF1E8E');
        drawBolt(CX + distPx, CY, 1.0, '#00E5FF', '#00E5FF');
      }
    }
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      const t = (now - startTimeRef.current) / 1000;
      drawCanvas(t, STAGES[stageIdx], randomsRef.current[stageIdx], false);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, stageIdx, drawCanvas]);

  const handleStop = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setPhase('frozen');

    const t = (performance.now() - startTimeRef.current) / 1000;
    const st = STAGES[stageIdx];
    drawCanvas(t, st, randomsRef.current[stageIdx], true);

    const err = currentErrorRef.current;
    const scaledErr = st.mode === 'orbit' ? err * 2.2 : err;
    const acc = Math.max(0, Math.round((1 - Math.min(1, scaledErr)) * 100));

    let pts = 0;
    let label = '';
    let col = '#FF1E8E';
    let isPerf = false;

    if (scaledErr <= 0.12) {
      pts = 800 + stageIdx * 75;
      label = 'PERFECT';
      col = '#00FF87';
      isPerf = true;
      sfx.success();
    } else if (scaledErr <= 0.28) {
      pts = 560 + stageIdx * 45;
      label = 'GREAT';
      col = '#FFE600';
      sfx.pop();
    } else if (scaledErr <= 0.50) {
      pts = 320 + stageIdx * 20;
      label = 'GOOD';
      col = '#00E5FF';
      sfx.pop();
    } else {
      pts = 100;
      label = 'بعيد قليلاً';
      col = '#FF1E8E';
      sfx.error();
    }

    const nextScore = score + pts;
    const nextPerf = perfects + (isPerf ? 1 : 0);
    const nextAccs = [...accuracies, acc];

    setScore(nextScore);
    setPerfects(nextPerf);
    setAccuracies(nextAccs);
    setLastFeedback({ text: label, pts, color: col });

    window.setTimeout(() => {
      if (stageIdx + 1 >= STAGES.length) {
        const avgAcc = Math.round(nextAccs.reduce((a, b) => a + b, 0) / nextAccs.length);
        const dur = Math.round(performance.now() - gameStartRef.current);
        onFinish({
          score: nextScore,
          metricLabel: `${nextPerf}/${STAGES.length} PERFECT`,
          accuracy: avgAcc,
          durationMs: dur,
          summaryText: `حققت ${nextPerf} إصابات مثالية عبر ${STAGES.length} سرعات عشوائية متصاعدة بدقة متوسطة ${avgAcc}%.`,
        });
      } else {
        setLastFeedback(null);
        setStageIdx((i) => i + 1);
        setPhase('playing');
      }
    }, 1050);
  }, [stageIdx, score, perfects, accuracies, drawCanvas, onFinish]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && phaseRef.current === 'playing') {
        e.preventDefault();
        handleStop();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleStop]);

  const startGame = () => {
    sfx.pop();
    randomsRef.current = createRunRandoms();
    gameStartRef.current = performance.now();
    setStageIdx(0);
    setScore(0);
    setPerfects(0);
    setAccuracies([]);
    setLastFeedback(null);
    setPhase('playing');
  };

  if (phase === 'ready') {
    return (
      <div className="space-y-6 py-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-arcade-yellow/45 bg-arcade-yellow/10 px-4 py-1.5 text-xs font-extrabold text-arcade-yellow sm:text-sm">
          <Crosshair className="h-4 w-4" />
          <span>تحدي التوقيت — 7 سرعات عشوائية حتى 4.0x</span>
        </div>
        <h2 className="arcade-text-shadow text-2xl font-black text-white sm:text-4xl">
          أوقف <span className="text-arcade-yellow">البرق</span> داخل الهدف الذهبي
        </h2>
        <p className="mx-auto max-w-md text-sm font-bold leading-relaxed text-white/75">
          تتغيّر زاوية الهدف واتجاه الحركة عشوائياً في كل جولة — اضغط الشاشة أو زر{' '}
          <span className="num-western text-arcade-cyan">Spacebar</span> في اللحظة المثالية.
        </p>
        <button
          type="button"
          onClick={startGame}
          className="arcade-btn mx-auto inline-flex items-center gap-2.5 rounded-full border border-white/40 bg-gradient-to-r from-[#FFE600] via-[#FF7A00] to-[#FF1E8E] px-10 py-3.5 text-lg font-black text-white"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>ابدأ تحدي التوقيت</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#0D042B]/85 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="num-western rounded-xl bg-arcade-pink px-3 py-1 text-sm font-black text-white">
            {stageIdx + 1} / {STAGES.length}
          </span>
          <span className="text-xs font-black text-arcade-cyan sm:text-sm">{stage.label}</span>
        </div>
        <div className="num-western text-xl font-black text-arcade-yellow">
          {score.toLocaleString('en-US')}
        </div>
      </div>

      <div className="relative overflow-hidden rounded-3xl border border-arcade-cyan/50 bg-[#0D042B]">
        <canvas
          ref={canvasRef}
          width={560}
          height={290}
          onClick={handleStop}
          className="block h-auto w-full cursor-pointer"
        />

        {lastFeedback && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#0D042B]/65 backdrop-blur-[2px]">
            <div className="num-western text-4xl font-black" style={{ color: lastFeedback.color }}>
              {lastFeedback.text}
            </div>
            <div className="num-western mt-1 text-2xl font-black text-white">
              +{lastFeedback.pts}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={handleStop}
        disabled={phase !== 'playing'}
        className="arcade-btn flex w-full items-center justify-center gap-2.5 rounded-2xl border border-white/40 bg-gradient-to-r from-[#FF1E8E] to-[#FFE600] py-3.5 text-lg font-black text-[#110538] disabled:opacity-60 sm:text-xl"
      >
        <Hand className="h-5 w-5" />
        <span>أوقف البرق الآن (أو Spacebar)</span>
      </button>
    </div>
  );
}
