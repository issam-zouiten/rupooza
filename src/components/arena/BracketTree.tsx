'use client';

import { useMemo, useState } from 'react';
import { Crown, Radio, Swords } from 'lucide-react';
import type { BracketMatch } from '@/lib/arena/types';

function getRoundLabel(round: number, bracketSize: number): string {
  const playersInRound = Math.round(bracketSize / Math.pow(2, round - 1));
  if (playersInRound <= 2) return 'النهائي';
  if (playersInRound === 4) return 'نصف النهائي';
  if (playersInRound === 8) return 'ربع النهائي';
  return `دور ${playersInRound}`;
}

export function BracketTree({
  matches,
  bracketSize,
  featuredMatchId,
}: {
  matches: BracketMatch[];
  bracketSize: number;
  featuredMatchId: string | null;
}) {
  const rounds = useMemo(() => {
    const map = new Map<number, BracketMatch[]>();
    for (const m of matches) {
      const list = map.get(m.round) || [];
      list.push(m);
      map.set(m.round, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [matches]);

  const [selectedRound, setSelectedRound] = useState<number>(() =>
    rounds.length > 0 ? rounds[rounds.length - 1][0] : 1
  );

  if (matches.length === 0) {
    return (
      <div className="arcade-card rounded-3xl border border-white/15 p-8 text-center">
        <Swords className="mx-auto mb-3 h-10 w-10 text-white/40" />
        <h3 className="text-lg font-black text-white">جدول الإقصاء لم ينطلق بعد</h3>
        <p className="mt-1 text-xs font-bold text-white/60">
          تُنشأ مواجهات الدور الأول تلقائياً فور انتهاء مرحلة التصفيات.
        </p>
      </div>
    );
  }

  const activeRoundMatches =
    rounds.find(([r]) => r === selectedRound)?.[1] || rounds[0][1] || [];

  return (
    <div className="space-y-4">
      {/* Round Selector Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {rounds.map(([roundNum, list]) => {
          const isSel = roundNum === (rounds.some(([r]) => r === selectedRound) ? selectedRound : rounds[0][0]);
          const liveCount = list.filter((m) => m.status === 'live').length;
          return (
            <button
              key={roundNum}
              type="button"
              onClick={() => setSelectedRound(roundNum)}
              className={`arcade-btn inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-black transition-all ${
                isSel
                  ? 'border-arcade-yellow bg-arcade-pink text-white shadow-neon-pink'
                  : 'border-white/15 bg-[#180B44] text-white/80 hover:border-arcade-cyan'
              }`}
            >
              <span>{getRoundLabel(roundNum, bracketSize)}</span>
              <span className="num-western rounded-lg bg-black/25 px-1.5 py-0.5 text-[10px]">
                {list.length}
              </span>
              {liveCount > 0 && (
                <span className="h-2 w-2 animate-ping rounded-full bg-arcade-green" />
              )}
            </button>
          );
        })}
      </div>

      {/* Matches Grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {activeRoundMatches.map((m) => {
          const isFeatured = m.id === featuredMatchId;
          const isLive = m.status === 'live';
          const winA = Boolean(m.winner_id && m.winner_id === m.player_a);
          const winB = Boolean(m.winner_id && m.winner_id === m.player_b);

          return (
            <div
              key={m.id}
              className={`arcade-card relative overflow-hidden rounded-2xl border p-4 transition-all ${
                isFeatured
                  ? 'border-arcade-yellow shadow-neon-yellow'
                  : isLive
                  ? 'border-arcade-pink/65 shadow-neon-pink'
                  : 'border-white/15'
              }`}
            >
              <div className="mb-3 flex items-center justify-between text-[11px] font-extrabold">
                <span className="text-arcade-cyan">{m.category_name || 'تحدي عام'}</span>
                <div className="flex items-center gap-1.5">
                  {isFeatured && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-arcade-yellow px-2 py-0.5 text-[10px] font-black text-[#110538]">
                      <Radio className="h-3 w-3" />
                      <span>رئيسية</span>
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      isLive
                        ? 'animate-pulse bg-arcade-pink text-white'
                        : m.status === 'finished' || m.status === 'walkover'
                        ? 'bg-arcade-green/15 text-arcade-green'
                        : 'bg-white/10 text-white/65'
                    }`}
                  >
                    {isLive
                      ? 'مباشر'
                      : m.status === 'finished'
                      ? 'حُسمت'
                      : m.status === 'walkover'
                      ? 'انسحاب / BYE'
                      : 'قريباً'}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {[
                  { prof: m.player_a_profile, fallback: 'متأهل أ', score: m.score_a, won: winA },
                  { prof: m.player_b_profile, fallback: 'متأهل ب', score: m.score_b, won: winB },
                ].map((side, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-black ${
                      side.won
                        ? 'border-arcade-green/50 bg-arcade-green/15 text-white'
                        : 'border-white/10 bg-[#0D042B]/80 text-white/80'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {side.prof?.seed && (
                        <span className="num-western text-[10px] text-white/45">
                          #{side.prof.seed}
                        </span>
                      )}
                      <span className="truncate">
                        {side.prof ? `${side.prof.flag} ${side.prof.displayName}` : side.fallback}
                      </span>
                      {side.won && <Crown className="h-3.5 w-3.5 shrink-0 text-arcade-yellow" />}
                    </div>
                    <span className="num-western text-sm text-arcade-yellow">{side.score}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
