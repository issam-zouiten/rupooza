'use client';

import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Mail, User, UserCheck, X } from 'lucide-react';
import { ARAB_FLAGS } from '@/lib/games';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { sfx } from '@/lib/sfx';
import { useArenaAuth } from './ArenaAuthContext';

export type AuthModalMode = 'competitor' | 'chat';

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.2 16.5 6.4 14c.9 2 2.9 3.7 5.6 3.7 1.7 0 3.2-.6 4.3-1.6l3 2.3C17.5 20.3 15 21.8 12 21.8c-4.1 0-7.7-2.4-8.8-5.3z"
      />
      <path
        fill="#FBBC05"
        d="M6.4 14c-.3-.8-.4-1.4-.4-2s.2-1.3.4-2L3.2 7.5C2.5 8.9 2.2 10.4 2.2 12s.4 3.1 1 4.5L6.4 14z"
      />
      <path
        fill="#4285F4"
        d="M12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.1 14.6 2.2 12 2.2c-4.1 0-7.7 2.4-8.8 5.3L6.4 10c.9-2.2 2.9-4 5.6-4z"
      />
    </svg>
  );
}

export function AuthModal({
  mode,
  onClose,
}: {
  mode: AuthModalMode;
  onClose: () => void;
}) {
  const { refreshProfile } = useArenaAuth();
  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [countryFlag, setCountryFlag] = useState('🇲🇦');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const sb = getSupabaseBrowserClient();
    if (!sb) {
      sfx.error();
      setError('خدمة تسجيل الدخول غير مهيأة حالياً. يرجى المحاولة لاحقاً.');
      return;
    }

    setBusy(true);
    try {
      if (tab === 'signup') {
        const cleanName = displayName.trim();
        if (cleanName.length < 2) {
          setError('يرجى إدخال اسم لاعب من حرفين على الأقل.');
          setBusy(false);
          return;
        }
        const { error: err } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: cleanName.slice(0, 24), country_flag: countryFlag },
          },
        });
        if (err) throw err;
        sfx.success();
        setNotice('تم إنشاء حسابك بنجاح! يمكنك متابعة اللعب الآن.');
        await refreshProfile();
        onClose();
      } else {
        const { error: err } = await sb.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        sfx.success();
        await refreshProfile();
        onClose();
      }
    } catch (err) {
      sfx.error();
      setError(err instanceof Error ? err.message : 'تعذر إتمام عملية تسجيل الدخول.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    const sb = getSupabaseBrowserClient();
    if (!sb) {
      sfx.error();
      setError('خدمة تسجيل الدخول عبر Google غير مهيأة حالياً.');
      return;
    }
    setBusy(true);
    const { error: err } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.href },
    });
    if (err) {
      sfx.error();
      setError(err.message);
      setBusy(false);
    }
  };

  const handleGuestChat = async () => {
    setError(null);
    const sb = getSupabaseBrowserClient();
    if (!sb) {
      sfx.error();
      setError('خدمة الدردشة المباشرة غير متاحة حالياً.');
      return;
    }
    setBusy(true);
    try {
      const { error: err } = await sb.auth.signInAnonymously({
        options: {
          data: {
            display_name: displayName.trim().slice(0, 24) || 'متفرج',
            country_flag: countryFlag,
          },
        },
      });
      if (err) throw err;
      sfx.pop();
      await refreshProfile();
      onClose();
    } catch (err) {
      sfx.error();
      setError(err instanceof Error ? err.message : 'تعذر الدخول كضيف حالياً.');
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
        aria-labelledby="auth-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="arcade-card relative max-h-[92vh] w-full max-w-[440px] overflow-y-auto rounded-3xl border border-white/15 p-6 sm:p-7"
      >
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#FF1E8E] via-[#FFE600] to-[#00E5FF]" />

        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="absolute left-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/70 transition-colors hover:border-arcade-cyan hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Brand Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 h-14 w-14 overflow-hidden rounded-2xl border-2 border-arcade-yellow/70 bg-arcade-mid shadow-neon-yellow">
            <img
              src="/rupooza-logo.jpg"
              alt="Rupooza"
              className="h-full w-full scale-110 object-cover"
            />
          </div>
          <h2 id="auth-modal-title" className="arcade-text-shadow text-2xl font-black text-white">
            {mode === 'chat'
              ? 'الدخول إلى الدردشة'
              : tab === 'login'
              ? 'مرحباً بعودتك'
              : 'أنشئ حسابك مجاناً'}
          </h2>
          <p className="mt-1 max-w-xs text-xs font-bold leading-relaxed text-white/65">
            {mode === 'chat'
              ? 'سجّل بحسابك أو شارك كضيف في دردشة الجمهور المباشرة'
              : tab === 'login'
              ? 'سجّل الدخول لحفظ نتائجك والمنافسة على صدارة الترتيب'
              : 'اختر اسمك وعَلَم بلدك وابدأ بتحطيم الأرقام القياسية'}
          </p>
        </div>

        {/* Segmented Tab Switcher */}
        <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-[#0D042B]/90 p-1 text-xs font-black">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError(null);
            }}
            className={`rounded-xl py-2.5 transition-all ${
              tab === 'login'
                ? 'bg-gradient-to-r from-[#FF1E8E] to-[#D60B72] text-white shadow-sm'
                : 'text-white/65 hover:text-white'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('signup');
              setError(null);
            }}
            className={`rounded-xl py-2.5 transition-all ${
              tab === 'signup'
                ? 'bg-gradient-to-r from-[#FFE600] to-[#FFB800] text-[#110538] shadow-sm'
                : 'text-white/65 hover:text-white'
            }`}
          >
            حساب جديد
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleEmailAuth} className="space-y-3.5">
          {tab === 'signup' && (
            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="mb-1.5 block text-xs font-extrabold text-white/80">
                  اسم اللاعب
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                  <input
                    type="text"
                    required
                    maxLength={24}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="مثال: أمين_المغربي"
                    className="w-full rounded-xl border border-white/15 bg-[#0D042B] py-2.5 pl-3 pr-9 text-sm font-bold text-white placeholder:text-white/30 focus:border-arcade-cyan focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-extrabold text-white/80">
                  البلد
                </label>
                <select
                  value={countryFlag}
                  onChange={(e) => setCountryFlag(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0D042B] px-2.5 py-2.5 text-sm font-bold text-white focus:border-arcade-cyan focus:outline-none"
                >
                  {ARAB_FLAGS.map((f) => (
                    <option key={f.code} value={f.flag}>
                      {f.flag} {f.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-extrabold text-white/80">
              البريد الإلكتروني
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                dir="ltr"
                className="w-full rounded-xl border border-white/15 bg-[#0D042B] py-2.5 pl-3 pr-9 text-left text-sm font-bold text-white placeholder:text-white/30 focus:border-arcade-cyan focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-extrabold text-white/80">
              كلمة المرور
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
                className="w-full rounded-xl border border-white/15 bg-[#0D042B] py-2.5 pl-10 pr-9 text-left text-sm font-bold text-white placeholder:text-white/30 focus:border-arcade-cyan focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-white/45 hover:text-arcade-cyan"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-arcade-pink/50 bg-arcade-pink/15 px-3.5 py-2.5 text-xs font-bold text-arcade-pink">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-xl border border-arcade-green/50 bg-arcade-green/15 px-3.5 py-2.5 text-xs font-bold text-arcade-green">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className={`arcade-btn flex w-full items-center justify-center gap-2 rounded-2xl border border-white/35 py-3 text-sm font-black disabled:opacity-60 ${
              tab === 'login'
                ? 'bg-gradient-to-r from-[#FF1E8E] to-[#D60B72] text-white'
                : 'bg-gradient-to-r from-[#FFE600] to-[#FFB800] text-[#110538]'
            }`}
          >
            <span>
              {busy
                ? 'جاري المعالجة...'
                : tab === 'login'
                ? 'تسجيل الدخول'
                : 'إنشاء الحساب'}
            </span>
          </button>
        </form>

        {/* Divider */}
        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] font-bold text-white/45">أو المتابعة عبر</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        {/* Social & Chat Options */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleGoogle}
            disabled={busy}
            className="arcade-btn flex w-full items-center justify-center gap-2.5 rounded-2xl border border-white/20 bg-white py-2.5 text-xs font-black text-[#111827] hover:bg-slate-100 disabled:opacity-60"
          >
            <GoogleLogo />
            <span>المتابعة باستخدام Google</span>
          </button>

          {mode === 'chat' && (
            <button
              type="button"
              onClick={handleGuestChat}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold text-white/80 hover:bg-white/10 disabled:opacity-60"
            >
              <UserCheck className="h-4 w-4 text-arcade-green" />
              <span>الدخول كضيف للدردشة فقط</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
