'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Crown,
  Send,
  ShieldCheck,
  SkipForward,
  Swords,
  Zap,
} from 'lucide-react';
import { arenaChannels, getRealtimeBus } from '@/lib/arena/realtime';
import type { DuelPublicSnapshot } from '@/lib/arena/types';
import { sfx } from '@/lib/sfx';
import { useArenaAuth } from './ArenaAuthContext';

export function DuelStageClient({ matchId }: { matchId: string }) {
  const { user, authHeaders } = useArenaAuth();
  const [snap, setSnap] = useState<DuelPublicSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);

  const [dispA, setDispA] = useState(45000);
  const [dispB, setDispB] = useState(45000);
  const [waitRemMs, setWaitRemMs] = useState(60000);

  const skewMsRef = useRef(0);
  const lastActionKeyRef = useRef<number | null>(null);
  const tickSentRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const applySnapshot = useCallback((next: DuelPublicSnapshot) => {
    skewMsRef.current = next.serverNowMs - Date.now();
    setSnap(next);
    setDispA(next.clockAMs);
    setDispB(next.clockBMs);
    setWaitRemMs(next.walkoverRemainingMs);
    tickSentRef.current = false;

    if (next.lastAction && next.lastAction.atMs !== lastActionKeyRef.current) {
      lastActionKeyRef.current = next.lastAction.atMs;
      if (next.lastAction.type === 'correct') sfx.success();
      else if (next.lastAction.type === 'wrong') sfx.error();
      else if (next.lastAction.type === 'pass') sfx.pop();
      else if (next.status === 'finished' || next.status === 'walkover') sfx.victory();
    }
  }, []);

  const syncMatch = useCallback(async () => {
    try {
      const res = await fetch(`/api/arena/duel/${matchId}`, {
        headers: authHeaders(),
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'تعذر تحميل ساحة المواجهة.');
        return;
      }
      if (json.snapshot) applySnapshot(json.snapshot as DuelPublicSnapshot);
    } catch {
      setError('خطأ في الاتصال بساحة المواجهة.');
    }
  }, [matchId, authHeaders, applySnapshot]);

  // Connect player on mount + subscribe STRICTLY ONLY to duelChannel(matchId) (ZERO chat!)
  useEffect(() => {
    syncMatch();

    if (user && !user.isAnonymous) {
      fetch(`/api/arena/duel/${matchId}/join`, {
        method: 'POST',
        headers: authHeaders(),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (j?.snapshot) applySnapshot(j.snapshot as DuelPublicSnapshot);
        })
        .catch(() => {});
    }

    const bus = getRealtimeBus();
    const unsub = bus.subscribe(
      arenaChannels.duelChannel(matchId),
      'duel_state',
      (payload) => {
        if (payload) applySnapshot(payload as DuelPublicSnapshot);
      }
    );

    const poll = window.setInterval(syncMatch, 2500);
    return () => {
      unsub();
      window.clearInterval(poll);
    };
  }, [matchId, user, authHeaders, syncMatch, applySnapshot]);

  // Display-only clock ticker
  useEffect(() => {
    if (!snap) return;
    if (snap.status !== 'active' && snap.status !== 'waiting') return;

    const timer = window.setInterval(() => {
      const estServerNow = Date.now() + skewMsRef.current;

      if (snap.status === 'waiting') {
        const rem = Math.max(0, snap.walkoverRemainingMs - (estServerNow - snap.serverNowMs));
        setWaitRemMs(rem);
        if (rem <= 0 && !tickSentRef.current) {
          tickSentRef.current = true;
          fetch(`/api/arena/duel/${matchId}/tick`, { method: 'POST', headers: authHeaders() })
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => {
              if (j?.snapshot) applySnapshot(j.snapshot as DuelPublicSnapshot);
            })
            .catch(() => {});
        }
        return;
      }

      const elapsedSinceSnapshot = Math.max(0, estServerNow - snap.serverNowMs);
      const a = snap.turn === 'a' ? Math.max(0, snap.clockAMs - elapsedSinceSnapshot) : snap.clockAMs;
      const b = snap.turn === 'b' ? Math.max(0, snap.clockBMs - elapsedSinceSnapshot) : snap.clockBMs;
      setDispA(a);
      setDispB(b);

      if ((a <= 0 || b <= 0) && !tickSentRef.current) {
        tickSentRef.current = true;
        fetch(`/api/arena/duel/${matchId}/tick`, { method: 'POST', headers: authHeaders() })
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => {
            if (j?.snapshot) applySnapshot(j.snapshot as DuelPublicSnapshot);
          })
          .catch(() => {});
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [snap, matchId, authHeaders, applySnapshot]);

  const sendDuelAction = async (action: 'answer' | 'pass') => {
    if (busy || !snap || snap.status !== 'active') return;
    if (action === 'answer' && !answer.trim()) return;

    setBusy(true);
    try {
      const res = await fetch(`/api/arena/duel/${matchId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ action, answer: answer.trim() }),
      });
      const json = await res.json();
      if (json.snapshot) applySnapshot(json.snapshot as DuelPublicSnapshot);
      setAnswer('');
      setTimeout(() => inputRef.current?.focus(), 40);
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="arcade-card mx-auto max-w-xl space-y-4 rounded-3xl border border-arcade-pink/50 p-8 text-center">
        <AlertTriangle className="mx-auto h-11 w-11 text-arcade-pink" />
        <h1 className="text-2xl font-black text-white">حلبة المواجهة مغلقة</h1>
        <p className="text-sm font-bold text-white/75">{error}</p>
        <Link
          href="/arena/live"
          className="arcade-btn inline-flex items-center gap-2 rounded-2xl border border-white/30 bg-arcade-cyan px-6 py-3 text-sm font-black text-[#081224]"
        >
          <span>الذهاب لشاشة الجمهور</span>
        </Link>
      </div>
    );
  }

  if (!snap) {
    return (
      <div className="arcade-card flex min-h-[360px] items-center justify-center rounded-3xl border border-white/15">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-arcade-pink border-t-transparent" />
      </div>
    );
  }

  const isMyTurn =
    user &&
    ((snap.turn === 'a' && user.userId === snap.playerA.userId) ||
      (snap.turn === 'b' && user.userId === snap.playerB.userId));
  const isParticipant =
    user && (user.userId === snap.playerA.userId || user.userId === snap.playerB.userId);

  const fmtClock = (ms: number) => (ms / 1000).toFixed(1);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Top Arena Isolation Bar */}
      <div className="arcade-card flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/15 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <Link
            href="/arena"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/80 hover:border-arcade-cyan"
          >
            <ArrowRight className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <Swords className="h-4 w-4 text-arcade-pink" />
              <span className="text-sm font-black text-white sm:text-base">
                مواجهة 1 ضد 1 • الجولة <span className="num-western">{snap.round}</span>
              </span>
            </div>
            <div className="text-xs font-extrabold" style={{ color: snap.categoryColor }}>
              الفئة: {snap.categoryName}
            </div>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-arcade-green/45 bg-arcade-green/10 px-3 py-1 text-[11px] font-black text-arcade-green">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>وضع اللعب المعزول (بدون دردشة)</span>
        </span>
      </div>

      {/* Dual Clocks Face-Off */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[
          { slot: snap.playerA, side: 'a' as const, ms: dispA, score: snap.scoreA, connected: snap.connectedA },
          { slot: snap.playerB, side: 'b' as const, ms: dispB, score: snap.scoreB, connected: snap.connectedB },
        ].map(({ slot, side, ms, score, connected }) => {
          const active = snap.status === 'active' && snap.turn === side;
          const winner = snap.winnerId === slot.userId;
          const panic = active && ms <= 10000;
          return (
            <div
              key={side}
              className={`arcade-card relative overflow-hidden rounded-3xl border p-5 transition-all ${
                winner
                  ? 'border-arcade-green bg-arcade-green/10 shadow-neon-green'
                  : active
                  ? panic
                    ? 'animate-pulse border-arcade-pink shadow-neon-pink'
                    : 'border-arcade-cyan shadow-neon-cyan'
                  : 'border-white/15 opacity-85'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{slot.flag}</span>
                    <span className="truncate text-base font-black text-white sm:text-lg">
                      {slot.displayName}
                    </span>
                    {winner && <Crown className="h-5 w-5 text-arcade-yellow" />}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs font-bold text-white/60">
                    <span className="num-western">الإجابات: {score}</span>
                    <span>•</span>
                    <span className={connected ? 'text-arcade-green' : 'text-arcade-yellow'}>
                      {connected ? 'متصل' : 'بانتظار الدخول'}
                    </span>
                  </div>
                </div>

                <div
                  className={`rounded-2xl border px-4 py-2 text-center ${
                    active
                      ? panic
                        ? 'border-arcade-pink bg-arcade-pink/20 text-arcade-pink'
                        : 'border-arcade-cyan bg-arcade-cyan/15 text-arcade-cyan'
                      : 'border-white/10 bg-[#0D042B] text-white/75'
                  }`}
                >
                  <div className="num-western text-3xl font-black">{fmtClock(ms)}s</div>
                  {active && (
                    <div className="text-[10px] font-black uppercase tracking-wide">الدور نشط</div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Stage Card */}
      <div className="arcade-card rounded-3xl border border-arcade-yellow/45 p-6 sm:p-8">
        {snap.status === 'waiting' ? (
          <div className="space-y-4 py-6 text-center">
            <Clock className="mx-auto h-10 w-10 animate-pulse text-arcade-yellow" />
            <h2 className="text-2xl font-black text-white">في انتظار التحاق المنافسين</h2>
            <p className="text-sm font-bold text-white/70">
              إذا لم يلتحق أحد اللاعبين خلال{' '}
              <span className="num-western text-arcade-pink">
                {Math.ceil(waitRemMs / 1000)}s
              </span>{' '}
              يُحتسب الفوز بالانسحاب تلقائياً.
            </p>
          </div>
        ) : snap.status === 'finished' || snap.status === 'walkover' ? (
          <div className="space-y-5 py-6 text-center">
            <Crown className="mx-auto h-14 w-14 text-arcade-yellow" />
            <h2 className="arcade-text-shadow text-3xl font-black text-arcade-green">
              انتهت المواجهة!
            </h2>
            <p className="text-base font-black text-white">
              الفائز المتأهل:{' '}
              <span className="text-arcade-yellow">
                {snap.winnerId === snap.playerA.userId
                  ? `${snap.playerA.flag} ${snap.playerA.displayName}`
                  : `${snap.playerB.flag} ${snap.playerB.displayName}`}
              </span>
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <Link
                href="/arena/live"
                className="arcade-btn rounded-2xl border border-white/35 bg-gradient-to-r from-[#00E5FF] to-[#0099CC] px-6 py-3 text-sm font-black text-[#071324]"
              >
                متابعة جدول البطولة
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {snap.pendingReveal && (
              <div className="rounded-2xl border border-arcade-yellow/50 bg-arcade-yellow/15 px-4 py-2.5 text-center text-sm font-black text-arcade-yellow">
                الإجابة السابقة بعد التمرير: <span className="text-white">{snap.pendingReveal.answer}</span>
              </div>
            )}

            {snap.currentItem && (
              <>
                <div className="flex items-center justify-between text-xs font-extrabold text-white/65">
                  <span className="inline-flex items-center gap-1.5 text-arcade-cyan">
                    <Zap className="h-4 w-4 text-arcade-yellow" />
                    <span>سؤال رقم <span className="num-western">{snap.itemIndex + 1}</span></span>
                  </span>
                  <span>
                    الدور عند:{' '}
                    <strong className="text-arcade-yellow">
                      {snap.turn === 'a' ? snap.playerA.displayName : snap.playerB.displayName}
                    </strong>
                  </span>
                </div>

                {snap.currentItem.image_url && (
                  <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#0D042B]">
                    <img
                      src={snap.currentItem.image_url}
                      alt="عنصر المواجهة"
                      className="mx-auto max-h-60 w-full object-contain"
                    />
                  </div>
                )}

                <h2 className="text-center text-2xl font-black leading-relaxed text-white sm:text-3xl">
                  {snap.currentItem.prompt_text}
                </h2>
              </>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendDuelAction('answer');
              }}
              className="flex flex-col gap-3 sm:flex-row"
            >
              <input
                ref={inputRef}
                type="text"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                disabled={!isMyTurn || busy}
                placeholder={
                  isMyTurn
                    ? 'اكتب إجابتك بسرعة...'
                    : isParticipant
                    ? 'انتظر دور خصمك...'
                    : 'سجّل الدخول كمتنافس لهذه المباراة'
                }
                className="flex-1 rounded-2xl border border-white/20 bg-[#0D042B] px-4 py-3.5 text-base font-bold text-white placeholder:text-white/35 focus:border-arcade-yellow focus:outline-none disabled:opacity-55"
              />
              <button
                type="submit"
                disabled={!isMyTurn || busy || !answer.trim()}
                className="arcade-btn inline-flex items-center justify-center gap-2 rounded-2xl border border-white/35 bg-gradient-to-r from-[#00FF87] to-[#00B86B] px-6 py-3.5 text-sm font-black text-[#061810] disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
                <span>إجابة</span>
              </button>
              <button
                type="button"
                onClick={() => sendDuelAction('pass')}
                disabled={!isMyTurn || busy}
                className="arcade-btn inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 py-3.5 text-sm font-black text-white/90 hover:border-arcade-pink disabled:opacity-45"
              >
                <SkipForward className="h-4 w-4" />
                <span>تمرير</span>
              </button>
            </form>

            {snap.lastAction && (
              <div className="rounded-2xl border border-white/10 bg-[#0D042B]/80 px-4 py-2.5 text-center text-xs font-extrabold text-white/80">
                {snap.lastAction.message}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
