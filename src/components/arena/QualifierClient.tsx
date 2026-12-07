'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Send,
  ShieldAlert,
  SkipForward,
  Trophy,
  XCircle,
} from 'lucide-react';
import { sfx } from '@/lib/sfx';
import type { ArenaItemPublic } from '@/lib/arena/types';
import { useArenaAuth } from './ArenaAuthContext';

interface StartResponse {
  completed: boolean;
  index?: number;
  total?: number;
  score: number;
  remainingMs?: number;
  timeMs?: number;
  answeredCount?: number;
  item?: ArenaItemPublic;
  error?: string;
}

export function QualifierClient() {
  const { user, loading: authLoading, authHeaders, openAuthModal } = useArenaAuth();
  const [phase, setPhase] = useState<'loading' | 'idle' | 'playing' | 'completed' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [index, setIndex] = useState(0);
  const [total, setTotal] = useState(30);
  const [score, setScore] = useState(0);
  const [remainingMs, setRemainingMs] = useState(420000);
  const [finalTimeMs, setFinalTimeMs] = useState(0);
  const [item, setItem] = useState<ArenaItemPublic | null>(null);
  const [answer, setAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<{
    outcome: 'correct' | 'wrong' | 'pass';
    revealed?: string;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const timerTickRef = useRef<number | null>(null);

  const fetchStart = useCallback(async () => {
    if (!user || user.isAnonymous) {
      setPhase('idle');
      return;
    }
    setPhase('loading');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/arena/qualifier/start', {
        method: 'POST',
        headers: authHeaders(),
      });
      const json = (await res.json()) as StartResponse;
      if (!res.ok) {
        setErrorMsg(json.error || 'تعذر بدء جولة التصفيات.');
        setPhase('error');
        return;
      }
      if (json.completed) {
        setScore(json.score || 0);
        setFinalTimeMs(json.timeMs || 0);
        setTotal(json.answeredCount || 30);
        setPhase('completed');
        return;
      }
      setIndex(json.index || 0);
      setTotal(json.total || 30);
      setScore(json.score || 0);
      setRemainingMs(json.remainingMs || 420000);
      setItem(json.item || null);
      setPhase('playing');
    } catch {
      setErrorMsg('حدث خطأ في الاتصال بالخادم.');
      setPhase('error');
    }
  }, [user, authHeaders]);

  useEffect(() => {
    if (!authLoading) {
      fetchStart();
    }
  }, [authLoading, fetchStart]);

  // Display countdown timer (server still enforces authoritative timestamp on submission)
  useEffect(() => {
    if (phase !== 'playing') return;
    timerTickRef.current = window.setInterval(() => {
      setRemainingMs((prev) => Math.max(0, prev - 250));
    }, 250);
    return () => {
      if (timerTickRef.current) window.clearInterval(timerTickRef.current);
    };
  }, [phase]);

  // Soft anti-cheat signal on tab blur during active qualifier
  useEffect(() => {
    if (phase !== 'playing' || !user) return;
    const onVis = () => {
      if (document.hidden) {
        fetch('/api/arena/qualifier/flag', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({ phase: 'qualifier', reason: 'ترك تبويب التصفيات أثناء اللعب' }),
          keepalive: true,
        }).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [phase, user, authHeaders]);

  const submitAction = async (action: 'answer' | 'pass') => {
    if (submitting || phase !== 'playing') return;
    if (action === 'answer' && !answer.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/arena/qualifier/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ index, action, answer: answer.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        sfx.error();
        setErrorMsg(json.error || 'تعذر تسجيل الإجابة.');
        return;
      }

      if (json.outcome === 'correct') {
        sfx.success();
      } else if (json.outcome === 'wrong') {
        sfx.error();
      } else {
        sfx.pop();
      }

      setLastFeedback({ outcome: json.outcome, revealed: json.revealedAnswer });
      setScore(json.score);
      setRemainingMs(json.remainingMs ?? remainingMs);
      setAnswer('');

      if (json.completed) {
        sfx.victory();
        setFinalTimeMs(json.timeMs || 0);
        setTimeout(() => setPhase('completed'), 850);
      } else {
        setIndex(json.index);
        setItem(json.nextItem);
        setTimeout(() => inputRef.current?.focus(), 60);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const remSec = Math.ceil(remainingMs / 1000);
  const mm = Math.floor(remSec / 60);
  const ss = remSec % 60;

  if (phase === 'loading') {
    return (
      <div className="arcade-card flex min-h-[300px] items-center justify-center rounded-3xl border border-white/15 p-8">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-arcade-yellow border-t-transparent" />
      </div>
    );
  }

  if (phase === 'idle') {
    return (
      <div className="arcade-card mx-auto max-w-xl space-y-5 rounded-3xl border border-arcade-pink/50 p-8 text-center">
        <h1 className="arcade-text-shadow text-2xl font-black text-white sm:text-3xl">
          جولة التصفيات الفردية
        </h1>
        <p className="text-sm font-bold text-white/75">
          يتطلب دخول التصفيات حساباً مسجلاً غير مؤقت، والتسجيل أولاً في بطولة هذا الأسبوع.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('competitor')}
            className="arcade-btn rounded-2xl border border-white/35 bg-gradient-to-r from-[#FF1E8E] to-[#D60B72] px-6 py-3 text-sm font-black text-white"
          >
            تسجيل الدخول للمنافسة
          </button>
          <Link
            href="/arena"
            className="rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-black text-white/80"
          >
            العودة لساحة التحدي
          </Link>
        </div>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="arcade-card mx-auto max-w-xl space-y-5 rounded-3xl border border-arcade-pink/50 p-8 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-arcade-pink" />
        <h1 className="text-2xl font-black text-white">تعذر فتح التصفيات</h1>
        <p className="text-sm font-bold text-white/75">{errorMsg}</p>
        <div className="flex justify-center gap-3">
          <Link
            href="/arena"
            className="arcade-btn inline-flex items-center gap-2 rounded-2xl border border-white/30 bg-arcade-cyan px-6 py-3 text-sm font-black text-[#081224]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>الرجوع لساحة التحدي</span>
          </Link>
        </div>
      </div>
    );
  }

  if (phase === 'completed') {
    return (
      <div className="arcade-card mx-auto max-w-xl space-y-6 rounded-3xl border border-arcade-green/50 p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-arcade-yellow/50 bg-arcade-yellow/15 text-arcade-yellow">
          <Trophy className="h-8 w-8" />
        </div>
        <h1 className="arcade-text-shadow text-3xl font-black text-white">
          أنهيت جولة التصفيات!
        </h1>
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-2xl border border-white/15 bg-[#0D042B]/80 p-4">
            <div className="text-xs font-bold text-white/60">النتيجة المسجلة</div>
            <div className="num-western mt-1 text-3xl font-black text-arcade-yellow">
              {score} / {total}
            </div>
          </div>
          <div className="rounded-2xl border border-white/15 bg-[#0D042B]/80 p-4">
            <div className="text-xs font-bold text-white/60">الزمن الإجمالي</div>
            <div className="num-western mt-1 text-3xl font-black text-arcade-cyan">
              {(finalTimeMs / 1000).toFixed(1)}s
            </div>
          </div>
        </div>
        <p className="text-xs font-bold text-white/70">
          تُلعب جولة التصفيات مرة واحدة فقط لكل لاعب. تابع ترتيبك في جدول المتصدرين وانتظر انطلاق النهائيات!
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/arena/leaderboard"
            className="arcade-btn rounded-2xl border border-white/35 bg-gradient-to-r from-[#FFE600] to-[#FFB800] px-6 py-3 text-sm font-black text-[#110538]"
          >
            ترتيب التصفيات
          </Link>
          <Link
            href="/arena"
            className="rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-black text-white"
          >
            ساحة التحدي
          </Link>
        </div>
      </div>
    );
  }

  const pct = Math.round(((index + 1) / total) * 100);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Top Status Strip */}
      <div className="arcade-card flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/15 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="num-western rounded-xl bg-arcade-pink px-3 py-1 text-sm font-black text-white">
            {index + 1} / {total}
          </span>
          <span className="inline-flex items-center gap-1.5 text-sm font-black text-arcade-yellow">
            <Flame className="h-4 w-4" />
            <span className="num-western">{score}</span>
            <span>نقطة</span>
          </span>
        </div>

        <div
          className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-1.5 text-base font-black ${
            remSec <= 30
              ? 'animate-pulse border-arcade-pink bg-arcade-pink/20 text-arcade-pink'
              : 'border-arcade-cyan/50 bg-[#0D042B] text-arcade-cyan'
          }`}
        >
          <Clock className="h-4 w-4" />
          <span className="num-western">
            {String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#FFE600] transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Question Card */}
      {item && (
        <div className="arcade-card relative overflow-hidden rounded-3xl border border-arcade-cyan/45 p-6 sm:p-8">
          <div className="mb-4 flex items-center justify-between gap-2">
            <span
              className="rounded-full border border-white/15 bg-[#0D042B] px-3.5 py-1 text-xs font-black"
              style={{ color: item.category_color }}
            >
              {item.category_name}
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-0.5 text-[11px] font-bold text-white/65">
              {item.difficulty === 'easy' ? 'سهل' : item.difficulty === 'hard' ? 'صعب' : 'متوسط'}
            </span>
          </div>

          {item.image_url && (
            <div className="mb-5 overflow-hidden rounded-2xl border border-white/15 bg-[#0D042B]">
              <img
                src={item.image_url}
                alt="صورة السؤال"
                className="mx-auto max-h-64 w-full object-contain"
              />
            </div>
          )}

          <h2 className="mb-6 text-xl font-black leading-relaxed text-white sm:text-2xl">
            {item.prompt_text}
          </h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitAction('answer');
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              ref={inputRef}
              type="text"
              autoFocus
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="اكتب إجابتك هنا (عربي أو إنجليزي)..."
              disabled={submitting}
              className="flex-1 rounded-2xl border border-white/20 bg-[#0D042B] px-4 py-3.5 text-base font-bold text-white placeholder:text-white/35 focus:border-arcade-yellow focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting || !answer.trim()}
              className="arcade-btn inline-flex items-center justify-center gap-2 rounded-2xl border border-white/35 bg-gradient-to-r from-[#00FF87] to-[#00B86B] px-6 py-3.5 text-sm font-black text-[#061810] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>إرسال</span>
            </button>
            <button
              type="button"
              onClick={() => submitAction('pass')}
              disabled={submitting}
              className="arcade-btn inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 py-3.5 text-sm font-black text-white/90 hover:border-arcade-pink hover:text-arcade-pink"
            >
              <SkipForward className="h-4 w-4" />
              <span>تخطي</span>
            </button>
          </form>

          {lastFeedback && (
            <div
              className={`mt-4 flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-black ${
                lastFeedback.outcome === 'correct'
                  ? 'border-arcade-green/50 bg-arcade-green/15 text-arcade-green'
                  : lastFeedback.outcome === 'wrong'
                  ? 'border-arcade-pink/50 bg-arcade-pink/15 text-arcade-pink'
                  : 'border-arcade-yellow/40 bg-arcade-yellow/10 text-arcade-yellow'
              }`}
            >
              {lastFeedback.outcome === 'correct' ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>إجابة صحيحة! +1 نقطة</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4" />
                  <span>
                    {lastFeedback.outcome === 'wrong' ? 'إجابة غير دقيقة' : 'تم التخطي'} — الإجابة المعتمدة:{' '}
                    <span className="text-white">{lastFeedback.revealed}</span>
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
