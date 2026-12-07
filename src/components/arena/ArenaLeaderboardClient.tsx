'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Award, Crown, Flame, History, Swords, Trophy } from 'lucide-react';
import { RankTierIcon } from '@/components/GameIcon';
import type { HallOfFameEntry } from '@/lib/arena/types';

interface ArenaLeaderboardPayload {
  tournament: {
    id: string;
    title: string;
    status: string;
    bracket_size: number;
  };
  hallOfFame: HallOfFameEntry[];
  qualifiers: {
    rank: number;
    user_id: string;
    display_name: string;
    country_flag: string;
    qualifier_score: number;
    qualifier_time_ms: number;
    qualified: boolean;
    seed: number | null;
  }[];
  pastWinners: {
    tournamentId: string;
    title: string;
    weekStart: string;
    winnerName: string;
    winnerFlag: string;
  }[];
}

export function ArenaLeaderboardClient() {
  const [data, setData] = useState<ArenaLeaderboardPayload | null>(null);
  const [tab, setTab] = useState<'hof' | 'qualifiers' | 'history'>('hof');

  useEffect(() => {
    fetch('/api/arena/leaderboard')
      .then((r) => r.json())
      .then((json) => setData(json as ArenaLeaderboardPayload))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="arcade-card relative overflow-hidden rounded-3xl border border-arcade-yellow/45 p-6">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#FFE600] via-[#FF1E8E] to-[#00E5FF]" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/arena"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/80 hover:border-arcade-cyan hover:text-arcade-cyan"
            >
              <ArrowRight className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="arcade-text-shadow flex items-center gap-2 text-2xl font-black text-white sm:text-3xl">
                <Trophy className="h-6 w-6 text-arcade-yellow" />
                <span>تصنيف وقاعة مشاهير ساحة التحدي</span>
              </h1>
              <p className="text-xs font-bold text-arcade-cyan sm:text-sm">
                الأبطال المتوّجون، نقاط التصنيف، وترتيب تصفيات هذا الأسبوع
              </p>
            </div>
          </div>

          <Link
            href="/arena/live"
            className="arcade-btn inline-flex items-center gap-2 rounded-2xl border border-white/30 bg-gradient-to-r from-[#FF1E8E] to-[#D60B72] px-4 py-2.5 text-xs font-black text-white sm:text-sm"
          >
            <Swords className="h-4 w-4" />
            <span>البث والجدول</span>
          </Link>
        </div>
      </div>

      {/* 3 Symmetric Tabs */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setTab('hof')}
          className={`arcade-btn flex items-center justify-center gap-2 rounded-2xl border py-3 text-xs font-black sm:text-sm ${
            tab === 'hof'
              ? 'border-arcade-yellow bg-arcade-yellow text-[#110538]'
              : 'border-white/15 bg-[#180B44] text-white/80'
          }`}
        >
          <Crown className="h-4 w-4" />
          <span>قاعة المشاهير</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('qualifiers')}
          className={`arcade-btn flex items-center justify-center gap-2 rounded-2xl border py-3 text-xs font-black sm:text-sm ${
            tab === 'qualifiers'
              ? 'border-arcade-cyan bg-arcade-cyan text-[#081224]'
              : 'border-white/15 bg-[#180B44] text-white/80'
          }`}
        >
          <Flame className="h-4 w-4" />
          <span>تصفيات الأسبوع</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('history')}
          className={`arcade-btn flex items-center justify-center gap-2 rounded-2xl border py-3 text-xs font-black sm:text-sm ${
            tab === 'history'
              ? 'border-arcade-pink bg-arcade-pink text-white'
              : 'border-white/15 bg-[#180B44] text-white/80'
          }`}
        >
          <History className="h-4 w-4" />
          <span>أرشيف الأبطال</span>
        </button>
      </div>

      {!data ? (
        <div className="arcade-card flex h-56 items-center justify-center rounded-3xl border border-white/15">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-arcade-cyan border-t-transparent" />
        </div>
      ) : tab === 'hof' ? (
        <div className="arcade-card rounded-3xl border border-arcade-yellow/40 p-5 sm:p-6">
          <div className="space-y-3">
            {data.hallOfFame.map((row, idx) => (
              <div
                key={row.user_id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 ${
                  idx === 0
                    ? 'border-arcade-yellow/60 bg-arcade-yellow/10'
                    : 'border-white/10 bg-[#0D042B]/80'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="num-western flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-sm font-black text-arcade-yellow">
                    #{idx + 1}
                  </span>
                  {idx < 3 && (
                    <RankTierIcon
                      tier={idx === 0 ? 'legend' : idx === 1 ? 'pro' : 'challenger'}
                      color={idx === 0 ? '#FFE600' : idx === 1 ? '#00E5FF' : '#FF1E8E'}
                    />
                  )}
                  <div>
                    <div className="text-sm font-black text-white sm:text-base">
                      {row.country_flag} {row.display_name}
                    </div>
                    <div className="num-western text-xs font-bold text-white/60">
                      {row.titles} لقب أسبوعي • {row.wins} فوز / {row.duels_played} مواجهة
                    </div>
                  </div>
                </div>
                <div className="text-left">
                  <div className="num-western text-xl font-black text-arcade-cyan">{row.rating}</div>
                  <div className="text-[10px] font-bold text-white/55">التقييم</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'qualifiers' ? (
        <div className="arcade-card rounded-3xl border border-arcade-cyan/40 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between text-xs font-extrabold text-white/70">
            <span>{data.tournament.title}</span>
            <span className="num-western text-arcade-green">
              أعلى {data.tournament.bracket_size} يتأهلون للنهائيات
            </span>
          </div>
          <div className="space-y-2.5">
            {data.qualifiers.map((q) => (
              <div
                key={q.user_id}
                className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                  q.qualified
                    ? 'border-arcade-green/40 bg-arcade-green/10'
                    : 'border-white/10 bg-[#0D042B]/80'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="num-western flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-xs font-black text-arcade-yellow">
                    {q.rank}
                  </span>
                  <div>
                    <div className="text-sm font-black text-white">
                      {q.country_flag} {q.display_name}
                    </div>
                    <div className="text-[11px] font-bold text-arcade-green">
                      {q.qualified ? 'متأهل للنهائيات' : 'في قائمة الانتظار'}
                    </div>
                  </div>
                </div>
                <div className="text-left">
                  <div className="num-western text-lg font-black text-arcade-yellow">
                    {q.qualifier_score} / 30
                  </div>
                  <div className="num-western text-[11px] font-bold text-arcade-cyan">
                    {(q.qualifier_time_ms / 1000).toFixed(1)}s
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.pastWinners.map((w) => (
            <div
              key={w.tournamentId}
              className="arcade-card rounded-3xl border border-arcade-pink/45 p-5"
            >
              <div className="mb-2 flex items-center justify-between">
                <Award className="h-6 w-6 text-arcade-yellow" />
                <span className="num-western rounded-full border border-white/15 bg-white/5 px-3 py-0.5 text-[11px] font-bold text-white/70">
                  {w.weekStart}
                </span>
              </div>
              <h3 className="text-lg font-black text-white">
                {w.winnerFlag} {w.winnerName}
              </h3>
              <p className="mt-1 text-xs font-bold text-arcade-cyan">{w.title}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
