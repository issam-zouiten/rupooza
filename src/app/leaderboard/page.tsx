'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Play, Trophy } from 'lucide-react';
import { GAME_MAP, GAMES, type GameSlug } from '@/lib/games';
import { fetchGameLeaderboard, type ScoreEntry } from '@/lib/leaderboard';
import { GameIcon } from '@/components/GameIcon';
import { LeaderboardTable } from '@/components/LeaderboardTable';

export default function LeaderboardPage() {
  const [activeSlug, setActiveSlug] = useState<GameSlug>('schulte-table');
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [mode, setMode] = useState<'supabase' | 'local'>('local');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchGameLeaderboard(activeSlug, 25).then((res) => {
      if (cancelled) return;
      setScores(res.scores);
      setMode(res.mode);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [activeSlug]);

  const activeGame = GAME_MAP[activeSlug];

  return (
    <div className="space-y-5">
      <div className="arcade-card flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-arcade-yellow/40 p-5 sm:p-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/30 bg-arcade-yellow text-[#110538]">
            <Trophy className="h-6 w-6" strokeWidth={2.3} />
          </div>
          <div>
            <h1 className="arcade-text-shadow text-xl font-black text-white sm:text-3xl">
              لوحة الصدارة العالمية
            </h1>
            <p className="text-xs font-bold text-arcade-cyan sm:text-sm">
              أقوى <span className="num-western">25</span> لاعباً في كل تحدٍ — اختر اللعبة واكسر الرقم القياسي
            </p>
          </div>
        </div>

        <Link
          href={`/play/${activeSlug}`}
          className="arcade-btn inline-flex items-center gap-2 rounded-full border border-white/40 bg-gradient-to-r from-[#FF1E8E] to-[#FFE600] px-6 py-2.5 text-sm font-black text-[#110538]"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>العب {activeGame.title}</span>
        </Link>
      </div>

      {/* Symmetric 3x3 Game Selector Pills */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-3">
        {GAMES.map((g) => {
          const isActive = g.slug === activeSlug;
          return (
            <button
              key={g.slug}
              type="button"
              onClick={() => setActiveSlug(g.slug)}
              className={`arcade-btn flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-black transition-all ${
                isActive
                  ? 'border-arcade-yellow bg-arcade-cyan text-[#081224]'
                  : 'border-white/15 bg-[#180B44] text-white/85 hover:border-arcade-yellow/60'
              }`}
            >
              <GameIcon slug={g.slug} size="sm" />
              <span className="truncate">{g.title}</span>
            </button>
          );
        })}
      </div>

      <LeaderboardTable scores={scores} mode={mode} loading={loading} />
    </div>
  );
}
