'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Copy,
  Crown,
  RotateCcw,
  Send,
} from 'lucide-react';
import { ARAB_FLAGS, GAME_MAP, GAMES, type GameSlug } from '@/lib/games';
import {
  fetchGameLeaderboard,
  getSavedPlayerProfile,
  submitGameScore,
  type ScoreEntry,
} from '@/lib/leaderboard';
import { sfx } from '@/lib/sfx';
import { useArenaAuth } from './arena/ArenaAuthContext';
import { GameIcon, RankTierIcon } from './GameIcon';
import { LeaderboardTable } from './LeaderboardTable';

export interface GameResult {
  score: number;
  metricLabel: string;
  accuracy: number;
  durationMs: number;
  summaryText: string;
}

interface GameShellProps {
  slug: GameSlug;
  children: (props: { onFinish: (result: GameResult) => void }) => React.ReactNode;
}

export function GameShell({ slug, children }: GameShellProps) {
  const game = GAME_MAP[slug];
  const { user, openProfileModal } = useArenaAuth();
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [mode, setMode] = useState<'supabase' | 'local'>('local');
  const [loadingBoard, setLoadingBoard] = useState(true);

  const [gameKey, setGameKey] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [countryFlag, setCountryFlag] = useState('🇲🇦');
  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{ entry: ScoreEntry; rank: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const autoSavedRunRef = useRef<number | null>(null);

  const loadBoard = useCallback(async () => {
    setLoadingBoard(true);
    const res = await fetchGameLeaderboard(slug, 8);
    setScores(res.scores);
    setMode(res.mode);
    setLoadingBoard(false);
  }, [slug]);

  useEffect(() => {
    const profile = getSavedPlayerProfile();
    if (profile.player_name) setPlayerName(profile.player_name);
    if (profile.country_flag) setCountryFlag(profile.country_flag);
    loadBoard();
  }, [loadBoard]);

  useEffect(() => {
    if (user && !user.isAnonymous) {
      if (user.displayName) setPlayerName(user.displayName.slice(0, 24));
      if (user.countryFlag) setCountryFlag(user.countryFlag);
    }
  }, [user]);

  const persistScore = useCallback(
    async (res: GameResult, cleanName: string, flag: string) => {
      setSubmitting(true);
      setErrorMsg('');
      try {
        const saved = await submitGameScore({
          game_slug: slug,
          player_name: cleanName,
          country_flag: flag,
          score: res.score,
          metric_label: res.metricLabel,
          accuracy: res.accuracy,
          duration_ms: res.durationMs,
        });
        setSubmittedInfo({ entry: saved.entry, rank: saved.rank });
        sfx.success();
        await loadBoard();
      } catch {
        setErrorMsg('تعذّر حفظ النتيجة، حاول مجدداً.');
      } finally {
        setSubmitting(false);
      }
    },
    [slug, loadBoard]
  );

  const handleFinish = useCallback(
    (res: GameResult) => {
      setResult(res);
      setSubmittedInfo(null);
      setErrorMsg('');
      sfx.victory();
      if (typeof window !== 'undefined' && res.score > 0) {
        confetti({
          particleCount: 65,
          spread: 64,
          origin: { y: 0.6 },
          colors: ['#FFE600', '#00E5FF', '#FF1E8E', '#00FF87'],
        });
      }

      if (user && !user.isAnonymous && user.displayName.trim() && autoSavedRunRef.current !== gameKey) {
        autoSavedRunRef.current = gameKey;
        const cleanName = user.displayName.trim().slice(0, 24);
        const flag = user.countryFlag || '🇲🇦';
        void persistScore(res, cleanName, flag);
      }
    },
    [user, gameKey, persistScore]
  );

  const handleReplay = () => {
    sfx.pop();
    autoSavedRunRef.current = null;
    setResult(null);
    setSubmittedInfo(null);
    setErrorMsg('');
    setGameKey((k) => k + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result) return;
    const cleanName = playerName.trim().slice(0, 24);
    if (!cleanName) {
      setErrorMsg('اكتب اسمك أو لقبك أولاً لحفظ النتيجة.');
      return;
    }
    await persistScore(result, cleanName, countryFlag);
  };

  const handleCopyChallenge = async () => {
    if (!result) return;
    const text = `تحدّيت نفسي في «${game.title}» على @Rupooza Arcade\nالنتيجة: ${result.score.toLocaleString('en-US')} نقطة (${result.metricLabel})\nهل تقدر تكسر رقمي؟`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      sfx.pop();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const champion = scores[0];
  const nextGame = GAMES[(GAMES.findIndex((g) => g.slug === slug) + 1) % GAMES.length];
  const rankBadge = result ? game.getRankLabel(result.score) : null;

  return (
    <div className="space-y-5">
      {/* Symmetric Header Bar */}
      <div className="arcade-card flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/15 px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            aria-label="العودة لكل الألعاب"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/85 transition-colors hover:border-arcade-cyan hover:text-arcade-cyan"
          >
            <ArrowRight className="h-4 w-4" />
          </Link>
          <div className="hidden h-11 w-[78px] shrink-0 overflow-hidden rounded-xl border border-white/20 bg-[#0D042B] sm:block">
            <img
              src={game.coverImage}
              alt={game.title}
              className="h-full w-full object-cover"
            />
          </div>
          <GameIcon slug={slug} size="md" />
          <div className="min-w-0">
            <h1 className="arcade-text-shadow truncate text-lg font-black text-white sm:text-2xl">
              {game.title}
            </h1>
            <p className="truncate text-xs font-bold text-arcade-cyan sm:text-sm">
              {game.subtitle}
            </p>
          </div>
        </div>

        {champion && (
          <div className="flex max-w-full items-center gap-2.5 rounded-2xl border border-arcade-yellow/45 bg-[#0D042B]/80 px-3.5 py-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-arcade-yellow/15 text-arcade-yellow">
              <Crown className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <div className="min-w-0 text-xs sm:text-sm">
              <div className="text-[10px] font-bold text-white/55">الرقم القياسي الحالي</div>
              <div className="flex items-center gap-1.5 font-black text-white">
                <span className="truncate">
                  {champion.country_flag} {champion.player_name}
                </span>
                <span className="text-white/30">•</span>
                <span className="num-western text-arcade-yellow">
                  {champion.score.toLocaleString('en-US')}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Symmetric 12-Column Stretched Bento Grid */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* Primary 8 Columns: Game Stage + Symmetric 3-Column Rules Row */}
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-8">
          <div
            className={`arcade-card relative flex flex-1 flex-col justify-center overflow-hidden rounded-3xl border ${game.borderClass} p-5 sm:p-8`}
          >
            {/* Subtle top accent gradient line */}
            <div
              className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${game.topBarGradient}`}
            />

            {!result ? (
              <div key={gameKey} className="w-full">
                {children({ onFinish: handleFinish })}
              </div>
            ) : (
              <div className="space-y-6 py-2 text-center">
                <div className="inline-flex items-center gap-2 rounded-full border border-arcade-yellow/40 bg-arcade-yellow/10 px-4 py-1.5 text-xs font-black text-arcade-yellow">
                  <Award className="h-4 w-4" />
                  <span>نتيجة التحدي</span>
                </div>

                <div className="space-y-2">
                  {rankBadge && (
                    <RankTierIcon tier={rankBadge.tier} color={rankBadge.color} />
                  )}
                  <div
                    className="text-2xl font-black sm:text-3xl"
                    style={{ color: rankBadge?.color }}
                  >
                    {rankBadge?.label}
                  </div>
                  <div className="num-western text-5xl font-black text-arcade-yellow arcade-text-shadow sm:text-6xl">
                    {result.score.toLocaleString('en-US')}
                  </div>
                  <div className="text-xs font-bold text-white/60">نقطة إجمالية</div>
                </div>

                <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-arcade-cyan/35 bg-[#0D042B]/80 p-3.5">
                    <div className="text-[11px] font-bold text-white/55">الأداء</div>
                    <div className="mt-1 text-sm font-black text-arcade-cyan sm:text-base">
                      {result.metricLabel}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-arcade-green/35 bg-[#0D042B]/80 p-3.5">
                    <div className="text-[11px] font-bold text-white/55">الدقة</div>
                    <div className="num-western mt-1 text-sm font-black text-arcade-green sm:text-base">
                      {result.accuracy}%
                    </div>
                  </div>
                </div>

                <p className="mx-auto max-w-lg text-sm font-bold text-white/80">
                  {result.summaryText}
                </p>

                {submittedInfo ? (
                  <div className="mx-auto max-w-md rounded-2xl border border-arcade-green/60 bg-arcade-green/15 p-4">
                    <div className="text-base font-black text-arcade-green">
                      تم حفظ نتيجتك بنجاح
                    </div>
                    <div className="mt-1 flex items-center justify-center gap-2 text-xs font-bold text-white/80">
                      <span>
                        {submittedInfo.entry.country_flag} {submittedInfo.entry.player_name}
                      </span>
                      {user && !user.isAnonymous && (
                        <button
                          type="button"
                          onClick={openProfileModal}
                          className="text-[11px] font-extrabold text-arcade-cyan underline-offset-2 hover:text-arcade-yellow hover:underline"
                        >
                          تغيير الاسم
                        </button>
                      )}
                    </div>
                    <div className="mt-1.5 text-sm font-bold text-white">
                      ترتيبك الحالي:{' '}
                      <span className="num-western text-lg font-black text-arcade-yellow">
                        #{submittedInfo.rank}
                      </span>
                    </div>
                  </div>
                ) : user && !user.isAnonymous && submitting ? (
                  <div className="mx-auto flex max-w-md items-center justify-center gap-3 rounded-2xl border border-arcade-cyan/45 bg-arcade-cyan/10 p-4 text-sm font-black text-arcade-cyan">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-arcade-cyan border-t-transparent" />
                    <span>جاري حفظ نتيجتك تلقائياً بحسابك ({user.displayName})...</span>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSubmit}
                    className="mx-auto max-w-md space-y-3 rounded-2xl border border-arcade-yellow/45 bg-[#0D042B]/85 p-4 text-right"
                  >
                    <div className="text-center text-sm font-black text-arcade-yellow">
                      سجّل نتيجتك في لوحة الصدارة
                    </div>

                    <div className="flex gap-2">
                      <select
                        value={countryFlag}
                        onChange={(e) => setCountryFlag(e.target.value)}
                        aria-label="اختر علم بلدك"
                        className="rounded-xl border border-white/20 bg-[#180B44] px-3 py-2.5 text-sm font-bold text-white outline-none focus:border-arcade-yellow"
                      >
                        {ARAB_FLAGS.map((c) => (
                          <option key={c.flag} value={c.flag}>
                            {c.flag} {c.name}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        maxLength={24}
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        placeholder="اكتب اسمك أو لقبك..."
                        className="w-full rounded-xl border border-white/20 bg-[#180B44] px-4 py-2.5 text-sm font-bold text-white placeholder-white/40 outline-none focus:border-arcade-yellow"
                      />
                    </div>

                    {errorMsg && (
                      <div className="text-center text-xs font-bold text-arcade-pink">
                        {errorMsg}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="arcade-btn flex w-full items-center justify-center gap-2 rounded-xl border border-white/40 bg-gradient-to-r from-[#FFE600] to-[#FFB800] py-3 text-sm font-black text-[#110538] disabled:opacity-60 sm:text-base"
                    >
                      <Send className="h-4 w-4" />
                      <span>{submitting ? 'جاري الحفظ...' : 'حفظ في لوحة الصدارة'}</span>
                    </button>
                  </form>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="arcade-btn inline-flex items-center gap-2 rounded-full border border-white/40 bg-arcade-cyan px-6 py-2.5 text-sm font-black text-[#081224]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>العب مرة أخرى</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyChallenge}
                    className="arcade-btn inline-flex items-center gap-2 rounded-full border border-white/30 bg-arcade-pink px-6 py-2.5 text-sm font-black text-white"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{copied ? 'تم نسخ التحدي' : 'نسخ تحدي الأصدقاء'}</span>
                  </button>

                  <Link
                    href={`/play/${nextGame.slug}`}
                    className="arcade-btn inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-black text-white hover:border-arcade-yellow"
                  >
                    <span>اللعبة التالية</span>
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Symmetric 3-Column Horizontal Rules Bar */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {game.rules.map((rule, idx) => (
              <div
                key={idx}
                className="arcade-card flex flex-col justify-between gap-2.5 rounded-2xl border border-white/10 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="num-western rounded-lg border border-arcade-pink/40 bg-arcade-pink/15 px-2 py-0.5 text-xs font-black text-arcade-pink">
                    0{idx + 1}
                  </span>
                  <span className="text-[11px] font-bold text-white/45">قانون اللعبة</span>
                </div>
                <p className="text-xs font-bold leading-relaxed text-white/85">{rule}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Secondary 4 Columns: Full-Height Balanced Leaderboard */}
        <div className="min-w-0 lg:col-span-4">
          <LeaderboardTable
            scores={scores}
            mode={mode}
            loading={loadingBoard}
            highlightId={submittedInfo?.entry.id ?? null}
            className="h-full"
          />
        </div>
      </div>
    </div>
  );
}
