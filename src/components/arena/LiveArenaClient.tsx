'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Crown, Eye, Radio, Swords, Trophy } from 'lucide-react';
import { arenaChannels, getRealtimeBus } from '@/lib/arena/realtime';
import type { BracketMatch, DuelPublicSnapshot } from '@/lib/arena/types';
import { useArenaAuth } from './ArenaAuthContext';
import { BracketTree } from './BracketTree';
import { SpectatorChat } from './SpectatorChat';

interface LiveStatePayload {
  activePlayerMatchId: string | null;
  tournament?: {
    id: string;
    title: string;
    status: string;
    current_round: number;
    featured_match_id: string | null;
    chat_slow_mode_sec: number;
    bracket_size: number;
  };
  featuredDuel?: DuelPublicSnapshot | null;
  matches?: BracketMatch[];
}

export function LiveArenaClient() {
  const router = useRouter();
  const { user, authHeaders } = useArenaAuth();
  const [data, setData] = useState<LiveStatePayload | null>(null);
  const [featured, setFeatured] = useState<DuelPublicSnapshot | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  const loadLiveState = useCallback(async () => {
    try {
      const res = await fetch('/api/arena/live/state', {
        headers: authHeaders(),
        cache: 'no-store',
      });
      if (!res.ok) return;
      const json = (await res.json()) as LiveStatePayload;

      // Strict separation: active duelists NEVER view spectator screen or chat
      if (json.activePlayerMatchId) {
        setRedirecting(true);
        router.replace(`/arena/duel/${json.activePlayerMatchId}`);
        return;
      }

      setData(json);
      if (json.featuredDuel) {
        setFeatured(json.featuredDuel);
      }
    } catch {
      // ignore
    }
  }, [authHeaders, router]);

  useEffect(() => {
    loadLiveState();
    const poll = window.setInterval(loadLiveState, 3500);
    return () => window.clearInterval(poll);
  }, [loadLiveState, user?.userId]);

  useEffect(() => {
    const tid = data?.tournament?.id;
    if (!tid || redirecting) return;

    const bus = getRealtimeBus();
    const unsub = bus.subscribe(
      arenaChannels.spectatorChannel(tid),
      'featured_duel',
      (payload) => {
        if (payload) setFeatured(payload as DuelPublicSnapshot);
      }
    );
    return () => unsub();
  }, [data?.tournament?.id, redirecting]);

  if (redirecting || !data || !data.tournament) {
    return (
      <div className="arcade-card flex min-h-[340px] items-center justify-center rounded-3xl border border-white/15">
        <div className="text-center">
          <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-arcade-pink border-t-transparent" />
          <p className="text-sm font-bold text-white/75">
            {redirecting ? 'يتم تحويلك إلى حلبة مواجهتك الآن...' : 'جاري فتح البث المباشر...'}
          </p>
        </div>
      </div>
    );
  }

  const { tournament, matches = [] } = data;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="arcade-card flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-arcade-pink/50 px-5 py-4">
        <div className="flex items-center gap-3">
          <Link
            href="/arena"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/80 hover:border-arcade-cyan"
          >
            <ArrowRight className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-arcade-pink px-2.5 py-0.5 text-[10px] font-black text-white">
                <Radio className="h-3 w-3 animate-pulse" />
                <span>بث الجمهور</span>
              </span>
              <h1 className="text-lg font-black text-white sm:text-2xl">{tournament.title}</h1>
            </div>
            <p className="text-xs font-bold text-arcade-cyan">
              المشاهدة مفتوحة للجميع مجاناً • لقطات محدثة كل 1.5 ثانية
            </p>
          </div>
        </div>

        <Link
          href="/arena/leaderboard"
          className="inline-flex items-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-black text-white/85 hover:border-arcade-yellow"
        >
          <Trophy className="h-4 w-4 text-arcade-yellow" />
          <span>قاعة المشاهير</span>
        </Link>
      </div>

      {/* Asymmetric Split: Featured Duel + Bracket (8 cols) & Spectator Chat (4 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {/* Featured Match Spectator Theater */}
          <section className="arcade-card relative overflow-hidden rounded-3xl border border-arcade-yellow/50 p-5 sm:p-6">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#FF1E8E] via-[#FFE600] to-[#00E5FF]" />
            <div className="mb-4 flex items-center justify-between text-xs font-black">
              <span className="inline-flex items-center gap-1.5 text-arcade-yellow">
                <Eye className="h-4 w-4" />
                <span>المواجهة الرئيسية المباشرة</span>
              </span>
              {featured && (
                <span style={{ color: featured.categoryColor }}>
                  فئة: {featured.categoryName}
                </span>
              )}
            </div>

            {featured ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { slot: featured.playerA, side: 'a' as const, ms: featured.clockAMs, score: featured.scoreA },
                    { slot: featured.playerB, side: 'b' as const, ms: featured.clockBMs, score: featured.scoreB },
                  ].map(({ slot, side, ms, score }) => {
                    const active = featured.status === 'active' && featured.turn === side;
                    const won = featured.winnerId === slot.userId;
                    return (
                      <div
                        key={side}
                        className={`rounded-2xl border p-3.5 ${
                          won
                            ? 'border-arcade-green bg-arcade-green/15'
                            : active
                            ? 'border-arcade-cyan bg-arcade-cyan/10 shadow-neon-cyan'
                            : 'border-white/10 bg-[#0D042B]/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-black text-white">
                            {slot.flag} {slot.displayName}
                          </span>
                          {won && <Crown className="h-4 w-4 text-arcade-yellow" />}
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="num-western text-xs font-bold text-white/65">
                            النقاط: {score}
                          </span>
                          <span className="num-western text-xl font-black text-arcade-yellow">
                            {(ms / 1000).toFixed(1)}s
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {featured.currentItem && featured.status === 'active' && (
                  <div className="rounded-2xl border border-white/15 bg-[#0D042B]/85 p-4 text-center">
                    <div className="mb-1 text-[11px] font-extrabold text-white/55">
                      السؤال الحالي على الشاشة (#<span className="num-western">{featured.itemIndex + 1}</span>)
                    </div>
                    <p className="text-base font-black text-white sm:text-lg">
                      {featured.currentItem.prompt_text}
                    </p>
                  </div>
                )}

                {featured.lastAction && (
                  <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center text-xs font-bold text-arcade-cyan">
                    {featured.lastAction.message}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-8 text-center text-sm font-bold text-white/60">
                <Swords className="mx-auto mb-2 h-8 w-8 text-white/35" />
                <span>لا توجد مواجهة نشطة في هذه اللحظة — استعرض الجدول أدناه.</span>
              </div>
            )}
          </section>

          {/* Animated Knockout Bracket */}
          <section className="space-y-3">
            <h2 className="arcade-text-shadow text-xl font-black text-white">
              شجرة الإقصاء المباشر
            </h2>
            <BracketTree
              matches={matches}
              bracketSize={tournament.bracket_size}
              featuredMatchId={tournament.featured_match_id}
            />
          </section>
        </div>

        {/* Isolated Spectator Chat */}
        <div className="lg:col-span-4">
          <SpectatorChat tournamentId={tournament.id} />
        </div>
      </div>
    </div>
  );
}
