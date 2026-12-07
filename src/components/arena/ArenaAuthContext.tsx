'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { savePlayerProfile } from '@/lib/leaderboard';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';
import { AuthModal, type AuthModalMode } from './AuthModal';
import { ProfileModal } from './ProfileModal';

export interface ArenaClientUser {
  userId: string;
  displayName: string;
  countryFlag: string;
  email: string | null;
  isAnonymous: boolean;
  isAdmin: boolean;
}

interface ArenaAuthContextValue {
  user: ArenaClientUser | null;
  loading: boolean;
  supabaseEnabled: boolean;
  authHeaders: () => Record<string, string>;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  openProfileModal: () => void;
  closeProfileModal: () => void;
  updateProfile: (opts: { displayName: string; countryFlag: string }) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const ArenaAuthContext = createContext<ArenaAuthContextValue | null>(null);

export function ArenaAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ArenaClientUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<AuthModalMode>('competitor');
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const supabaseEnabled = isSupabaseConfigured();

  const loadUserFromSupabase = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb) return;
    const { data } = await sb.auth.getSession();
    const session = data.session;
    if (!session?.user) {
      setUser(null);
      setAccessToken(null);
      return;
    }

    const u = session.user;
    setAccessToken(session.access_token);
    const isAnon = Boolean(
      (u as unknown as { is_anonymous?: boolean }).is_anonymous ||
        u.app_metadata?.provider === 'anonymous'
    );

    const { data: prof } = await sb
      .from('arena_profiles')
      .select('display_name, country_flag, role')
      .eq('user_id', u.id)
      .maybeSingle();

    const metaName =
      (u.user_metadata?.display_name as string) ||
      (u.user_metadata?.full_name as string) ||
      '';

    setUser({
      userId: u.id,
      displayName:
        prof?.display_name ||
        metaName ||
        (u.email ? u.email.split('@')[0] : isAnon ? 'متفرج' : 'لاعب'),
      countryFlag: prof?.country_flag || (u.user_metadata?.country_flag as string) || '🇲🇦',
      email: u.email || null,
      isAnonymous: isAnon,
      isAdmin: prof?.role === 'admin',
    });
  }, []);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    if (supabaseEnabled) {
      const sb = getSupabaseBrowserClient();
      loadUserFromSupabase().finally(() => setLoading(false));
      if (sb) {
        const { data } = sb.auth.onAuthStateChange(() => {
          loadUserFromSupabase();
        });
        unsub = () => data.subscription.unsubscribe();
      }
    } else {
      setLoading(false);
    }

    return () => {
      if (unsub) unsub();
    };
  }, [supabaseEnabled, loadUserFromSupabase]);

  const signOut = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (sb) {
      await sb.auth.signOut();
    }
    setAccessToken(null);
    setUser(null);
  }, []);

  const authHeaders = useCallback((): Record<string, string> => {
    if (accessToken) {
      return { Authorization: `Bearer ${accessToken}` };
    }
    return {};
  }, [accessToken]);

  const updateProfile = useCallback(
    async ({ displayName, countryFlag }: { displayName: string; countryFlag: string }) => {
      const cleanName = displayName.trim().slice(0, 24);
      const cleanFlag = countryFlag.trim().slice(0, 12) || '🇲🇦';
      if (cleanName.length < 2) {
        return { error: 'يجب أن يتكون الاسم من حرفين على الأقل.' };
      }

      const sb = getSupabaseBrowserClient();
      if (sb) {
        const { error: authErr } = await sb.auth.updateUser({
          data: { display_name: cleanName, country_flag: cleanFlag },
        });
        if (authErr) {
          return { error: authErr.message };
        }
      }

      if (accessToken) {
        const res = await fetch('/api/arena/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ displayName: cleanName, countryFlag: cleanFlag }),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          return { error: (j as { error?: string }).error || 'تعذر حفظ تعديل الاسم.' };
        }
      }

      savePlayerProfile(cleanName, cleanFlag);
      setUser((prev) =>
        prev ? { ...prev, displayName: cleanName, countryFlag: cleanFlag } : prev
      );
      return {};
    },
    [accessToken]
  );

  const openAuthModal = useCallback((mode: AuthModalMode = 'competitor') => {
    setModalMode(mode);
    setModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setModalOpen(false), []);
  const openProfileModal = useCallback(() => setProfileModalOpen(true), []);
  const closeProfileModal = useCallback(() => setProfileModalOpen(false), []);

  return (
    <ArenaAuthContext.Provider
      value={{
        user,
        loading,
        supabaseEnabled,
        authHeaders,
        openAuthModal,
        closeAuthModal,
        openProfileModal,
        closeProfileModal,
        updateProfile,
        signOut,
        refreshProfile: loadUserFromSupabase,
      }}
    >
      {children}
      {modalOpen && <AuthModal mode={modalMode} onClose={closeAuthModal} />}
      {profileModalOpen && user && <ProfileModal onClose={closeProfileModal} />}
    </ArenaAuthContext.Provider>
  );
}

export function useArenaAuth() {
  const ctx = useContext(ArenaAuthContext);
  if (!ctx) {
    throw new Error('useArenaAuth must be used inside ArenaAuthProvider');
  }
  return ctx;
}
