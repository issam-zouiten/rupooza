'use client';

import { useEffect, useState } from 'react';
import { Check, LogOut, User, X } from 'lucide-react';
import { ARAB_FLAGS } from '@/lib/games';
import { sfx } from '@/lib/sfx';
import { useArenaAuth } from './ArenaAuthContext';

export function ProfileModal({ onClose }: { onClose: () => void }) {
  const { user, updateProfile, signOut } = useArenaAuth();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [countryFlag, setCountryFlag] = useState(user?.countryFlag || '🇲🇦');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = displayName.trim().slice(0, 24);
    if (trimmed.length < 2) {
      sfx.error();
      setError('يجب أن يتكون الاسم من حرفين على الأقل.');
      return;
    }

    setBusy(true);
    try {
      const res = await updateProfile({ displayName: trimmed, countryFlag });
      if (res.error) {
        sfx.error();
        setError(res.error);
      } else {
        sfx.success();
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060215]/80 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="arcade-card relative max-h-[92vh] w-full max-w-[420px] overflow-y-auto rounded-3xl border border-white/15 p-6 sm:p-7"
      >
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#00E5FF] via-[#FFE600] to-[#FF1E8E]" />

        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="absolute left-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/70 transition-colors hover:border-arcade-cyan hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-arcade-cyan/60 bg-[#180B44] text-2xl shadow-neon-cyan">
            {countryFlag}
          </div>
          <h2 id="profile-modal-title" className="arcade-text-shadow text-xl font-black text-white sm:text-2xl">
            تعديل اسمك المعروض
          </h2>
          <p className="mt-1 text-xs font-bold text-white/60">
            يظهر هذا الاسم في الشريط العلوي ولوحة الصدارة عند حفظ نتائجك
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold">
              <label className="text-white/80">الاسم أو اللقب</label>
              <span className="num-western text-white/45">{displayName.trim().length}/24</span>
            </div>
            <div className="relative">
              <User className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                required
                autoFocus
                maxLength={24}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="اكتب اسمك المفضل..."
                className="w-full rounded-xl border border-white/15 bg-[#0D042B] py-2.5 pl-3 pr-9 text-sm font-bold text-white placeholder:text-white/30 focus:border-arcade-yellow focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-extrabold text-white/80">
              علم البلد
            </label>
            <select
              value={countryFlag}
              onChange={(e) => setCountryFlag(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#0D042B] px-3 py-2.5 text-sm font-bold text-white focus:border-arcade-yellow focus:outline-none"
            >
              {ARAB_FLAGS.map((f) => (
                <option key={f.code} value={f.flag}>
                  {f.flag} {f.name}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div className="rounded-xl border border-arcade-pink/50 bg-arcade-pink/15 px-3.5 py-2.5 text-xs font-bold text-arcade-pink">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="arcade-btn flex w-full items-center justify-center gap-2 rounded-2xl border border-white/35 bg-gradient-to-r from-[#FFE600] to-[#FFB800] py-3 text-sm font-black text-[#110538] disabled:opacity-60"
          >
            <Check className="h-4 w-4" />
            <span>{busy ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
          </button>
        </form>

        <div className="mt-4 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={async () => {
              await signOut();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 py-2.5 text-xs font-bold text-white/70 transition-colors hover:border-arcade-pink/40 hover:bg-arcade-pink/15 hover:text-arcade-pink"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>
    </div>
  );
}
