'use client';

import { Crown, Trophy } from 'lucide-react';
import type { ScoreEntry } from '@/lib/leaderboard';

interface LeaderboardTableProps {
  scores: ScoreEntry[];
  mode: 'supabase' | 'local';
  loading?: boolean;
  highlightId?: string | null;
  compact?: boolean;
  className?: string;
}

export function LeaderboardTable({
  scores,
  mode,
  loading = false,
  highlightId = null,
  compact = false,
  className = '',
}: LeaderboardTableProps) {
  return (
    <div
      className={`arcade-card flex flex-col rounded-3xl border border-arcade-cyan/35 p-4 sm:p-5 ${className}`}
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-arcade-yellow/40 bg-arcade-yellow/15 text-arcade-yellow">
            <Trophy className="h-4 w-4" strokeWidth={2.25} />
          </span>
          <div>
            <h3 className="text-base font-black text-white sm:text-lg">لوحة الصدارة</h3>
            <p className="text-[11px] font-bold text-white/55">أعلى النتائج المسجلة</p>
          </div>
        </div>

        {mode === 'supabase' && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-arcade-green/40 bg-arcade-green/10 px-2.5 py-1 text-[11px] font-extrabold text-arcade-green">
            <span className="h-2 w-2 rounded-full bg-arcade-green" />
            <span>مباشر</span>
          </span>
        )}
      </div>

      {/* Rows */}
      <div className="flex-1">
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-2xl bg-white/5" />
            ))}
          </div>
        ) : scores.length === 0 ? (
          <div className="flex h-40 items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/20 p-6 text-center text-sm font-bold text-white/70">
            لا توجد نتائج بعد — كن أول بطل يعتلي الصدارة
          </div>
        ) : (
          <div className="space-y-2">
            {scores.map((row, idx) => {
              const rank = idx + 1;
              const isHighlighted = highlightId && row.id === highlightId;

              const badgeStyle =
                rank === 1
                  ? 'border-arcade-yellow/80 bg-arcade-yellow text-[#110538]'
                  : rank === 2
                  ? 'border-slate-200/70 bg-slate-200 text-[#110538]'
                  : rank === 3
                  ? 'border-amber-300/70 bg-amber-400 text-[#110538]'
                  : 'border-white/15 bg-[#110538] text-arcade-cyan';

              return (
                <div
                  key={row.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 transition-all ${
                    isHighlighted
                      ? 'border-arcade-green bg-arcade-green/15'
                      : rank === 1
                      ? 'border-arcade-yellow/45 bg-arcade-yellow/10'
                      : 'border-white/10 bg-[#0D042B]/70'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border font-black ${badgeStyle}`}
                    >
                      {rank === 1 ? (
                        <Crown className="h-4 w-4" strokeWidth={2.5} />
                      ) : (
                        <span className="num-western text-sm leading-none">{rank}</span>
                      )}
                    </span>

                    <span className="shrink-0 text-lg leading-none" title="البلد">
                      {row.country_flag}
                    </span>

                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold text-white">
                        {row.player_name}
                      </div>
                      {!compact && row.metric_label && (
                        <div className="truncate text-[11px] font-bold text-arcade-cyan/90">
                          {row.metric_label}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 text-left">
                    <div className="num-western text-base font-black leading-tight text-arcade-yellow">
                      {row.score.toLocaleString('en-US')}
                    </div>
                    <div className="text-[10px] font-bold text-white/50">نقطة</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
