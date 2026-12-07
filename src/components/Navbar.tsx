'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutGrid, LogIn, LogOut, Pencil, Swords, Trophy, User, Volume2, VolumeX } from 'lucide-react';
import { isSfxMuted, setSfxMuted, sfx } from '@/lib/sfx';
import { getSavedPlayerProfile } from '@/lib/leaderboard';
import { useArenaAuth } from './arena/ArenaAuthContext';
import { ARENA_COMING_SOON } from '@/lib/arena/featureFlag';

export function Navbar() {
  const pathname = usePathname();
  const [muted, setMuted] = useState(false);
  const [localPlayer, setLocalPlayer] = useState<{ player_name: string; country_flag: string }>({
    player_name: '',
    country_flag: '🇲🇦',
  });
  const { user, openAuthModal, openProfileModal, signOut } = useArenaAuth();

  useEffect(() => {
    setMuted(isSfxMuted());
    setLocalPlayer(getSavedPlayerProfile());
  }, [pathname]);

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSfxMuted(next);
    if (!next) sfx.pop();
  };

  const onGames = pathname === '/' || pathname.startsWith('/play');
  const onArena = pathname.startsWith('/arena') || pathname.startsWith('/admin/arena');
  const onLeaderboard = pathname === '/leaderboard';

  const displayName = user?.displayName || localPlayer.player_name;
  const displayFlag = user?.countryFlag || localPlayer.country_flag;

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0D042B]/85 backdrop-blur-xl">
      <div className="mx-auto grid max-w-6xl grid-cols-2 items-center gap-2 px-3 py-2.5 sm:grid-cols-[1fr_auto_1fr] sm:gap-3 sm:px-6 sm:py-3">
        {/* Start Zone: Brand Lockup */}
        <div className="flex justify-start">
          <Link
            href="/"
            className="group inline-flex items-center gap-2 rounded-full border border-arcade-yellow/50 bg-[#180B44] py-1 pl-3 pr-1 shadow-sm transition-transform hover:scale-[1.02] sm:gap-3 sm:py-1.5 sm:pl-4 sm:pr-1.5"
          >
            <div className="h-8 w-8 overflow-hidden rounded-full border border-arcade-cyan/70 bg-arcade-mid sm:h-9 sm:w-9">
              <img
                src="/rupooza-logo.jpg"
                alt="Rupooza"
                className="h-full w-full scale-110 object-cover"
              />
            </div>
            <div className="flex flex-col text-right leading-tight">
              <span className="num-western text-sm font-black tracking-wide text-arcade-yellow sm:text-base">
                Rupooza
              </span>
              <span className="hidden text-[10px] font-bold tracking-wider text-arcade-cyan sm:block">
                ARCADE ARENA
              </span>
            </div>
          </Link>
        </div>

        {/* Center Zone: 3-Pill Segmented Navigation (Desktop Centered) */}
        <nav className="hidden justify-center sm:flex">
          <div className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#160A3F]/90 p-1">
            <Link
              href="/"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all lg:px-4 lg:text-sm ${onGames
                ? 'bg-arcade-yellow text-[#110538] shadow-sm'
                : 'text-white/75 hover:text-white'
                }`}
            >
              <LayoutGrid className="h-4 w-4" />
              <span>الألعاب</span>
            </Link>

            {ARENA_COMING_SOON ? (
              <button
                type="button"
                disabled
                title="ساحة التحدي قريباً"
                className="inline-flex cursor-not-allowed items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-extrabold text-white/60 opacity-75 lg:px-4 lg:text-sm"
              >
                <Swords className="h-4 w-4 text-arcade-pink" />
                <span>ساحة التحدي</span>
                <span className="rounded-full bg-arcade-yellow/20 px-2 py-0.5 text-[10px] font-black text-arcade-yellow">
                  قريباً
                </span>
              </button>
            ) : (
              <Link
                href="/arena"
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all lg:px-4 lg:text-sm ${onArena
                  ? 'bg-arcade-pink text-white shadow-neon-pink'
                  : 'text-white/85 hover:bg-arcade-pink/15 hover:text-white'
                  }`}
              >
                <Swords className="h-4 w-4" />
                <span>ساحة التحدي</span>
              </Link>
            )}

            <Link
              href="/leaderboard"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all lg:px-4 lg:text-sm ${onLeaderboard
                ? 'bg-arcade-cyan text-[#081224] shadow-sm'
                : 'text-white/75 hover:text-white'
                }`}
            >
              <Trophy className="h-4 w-4" />
              <span>لوحة الصدارة</span>
            </Link>
          </div>
        </nav>

        {/* End Zone: Mobile Nav + Auth/Player + Sound Toggle */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1 sm:hidden">
            <Link
              href="/"
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-1.5 text-[11px] font-black ${onGames
                ? 'border-arcade-yellow/60 bg-arcade-yellow text-[#110538]'
                : 'border-white/15 bg-white/5 text-white/80'
                }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>الألعاب</span>
            </Link>
            {ARENA_COMING_SOON ? (
              <button
                type="button"
                disabled
                title="ساحة التحدي قريباً"
                className="inline-flex cursor-not-allowed items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-1.5 text-[10px] font-black text-white/60 opacity-75"
              >
                <Swords className="h-3 w-3 text-arcade-pink" />
                <span>قريباً</span>
              </button>
            ) : (
              <Link
                href="/arena"
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-1.5 text-[11px] font-black ${onArena
                  ? 'border-arcade-yellow/60 bg-arcade-pink text-white'
                  : 'border-arcade-pink/40 bg-arcade-pink/15 text-arcade-pink'
                  }`}
              >
                <Swords className="h-3.5 w-3.5" />
                <span>الساحة</span>
              </Link>
            )}
            <Link
              href="/leaderboard"
              aria-label="لوحة الصدارة"
              className={`inline-flex items-center justify-center rounded-full border p-1.5 ${onLeaderboard
                ? 'border-arcade-yellow/60 bg-arcade-cyan text-[#081224]'
                : 'border-white/15 bg-white/5 text-white/80'
                }`}
            >
              <Trophy className="h-3.5 w-3.5" />
            </Link>
          </div>

          {user ? (
            <>
              <button
                type="button"
                onClick={openProfileModal}
                title="تعديل الاسم والبلد"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#180B44] text-sm text-white/90 transition-colors hover:border-arcade-yellow md:hidden"
              >
                <span>{displayFlag}</span>
              </button>

              <div className="hidden items-center gap-1 rounded-full border border-white/15 bg-[#180B44] py-1 pl-1.5 pr-2.5 text-xs font-bold text-white/90 md:inline-flex">
                <button
                  type="button"
                  onClick={openProfileModal}
                  title="تعديل الاسم والبلد"
                  className="group inline-flex items-center gap-1.5 rounded-full py-0.5 pl-1.5 pr-1 transition-colors hover:text-arcade-yellow"
                >
                  <span>{displayFlag}</span>
                  <span className="max-w-[96px] truncate">{displayName}</span>
                  <Pencil className="h-3 w-3 text-white/45 transition-colors group-hover:text-arcade-yellow" />
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  title="تسجيل الخروج"
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-white/5 text-white/60 hover:bg-arcade-pink/20 hover:text-arcade-pink"
                >
                  <LogOut className="h-3 w-3" />
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('competitor')}
              className="hidden items-center gap-1.5 rounded-full border border-arcade-cyan/45 bg-[#180B44] px-3 py-1.5 text-xs font-extrabold text-arcade-cyan transition-colors hover:border-arcade-yellow hover:text-arcade-yellow md:inline-flex"
            >
              {displayName ? (
                <>
                  <User className="h-3.5 w-3.5 text-arcade-yellow" />
                  <span>{displayFlag}</span>
                  <span className="max-w-[85px] truncate">{displayName}</span>
                </>
              ) : (
                <>
                  <LogIn className="h-3.5 w-3.5" />
                  <span>دخول</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={toggleSound}
            aria-label={muted ? 'تفعيل الصوت' : 'كتم الصوت'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#180B44] text-arcade-cyan transition-colors hover:border-arcade-yellow hover:text-arcade-yellow sm:h-10 sm:w-10"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
