import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedAnonClient: SupabaseClient | null = null;
let cachedBrowserClient: SupabaseClient | null = null;
let cachedServiceClient: SupabaseClient | null = null;

function isPlaceholder(val: string): boolean {
  return (
    !val ||
    val.includes('your-project-id') ||
    val.includes('your-supabase-') ||
    val.includes('replace-with')
  );
}

export function getSupabaseUrl(): string {
  const fromPublic = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  if (fromPublic) return fromPublic;
  if (typeof window === 'undefined') {
    return process.env.SUPABASE_URL || '';
  }
  return '';
}

export function getSupabasePublishableKey(): string {
  const fromPublic =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';
  if (fromPublic) return fromPublic;
  if (typeof window === 'undefined') {
    return process.env.SUPABASE_PUBLISHABLE_KEY || '';
  }
  return '';
}

/** Server-only secret/service-role key. Always returns '' in browser bundles. */
export function getSupabaseSecretKey(): string {
  if (typeof window !== 'undefined') return '';
  return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
}

/** Server-only JWKS URL for asymmetric JWT verification. Always returns '' in browser bundles. */
export function getSupabaseJwksUrl(): string {
  if (typeof window !== 'undefined') return '';
  if (process.env.SUPABASE_JWKS_URL) {
    return process.env.SUPABASE_JWKS_URL;
  }
  const url = getSupabaseUrl();
  return !isPlaceholder(url) ? `${url.replace(/\/$/, '')}/auth/v1/.well-known/jwks.json` : '';
}

export function isSupabaseConfigured(): boolean {
  const url = getSupabaseUrl();
  const key = getSupabasePublishableKey();
  return !isPlaceholder(url) && !isPlaceholder(key);
}

export function isSupabaseServiceConfigured(): boolean {
  const secret = getSupabaseSecretKey();
  return isSupabaseConfigured() && !isPlaceholder(secret);
}

/** Server-safe stateless public client (used by /api/scores). */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!cachedAnonClient) {
    cachedAnonClient = createClient(getSupabaseUrl(), getSupabasePublishableKey(), {
      auth: {
        persistSession: false,
      },
    });
  }
  return cachedAnonClient;
}

/** Browser client with persisted Supabase Auth session & realtime support. */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) {
    return null;
  }
  if (!cachedBrowserClient) {
    cachedBrowserClient = createClient(getSupabaseUrl(), getSupabasePublishableKey(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }
  return cachedBrowserClient;
}

/** Server-only secret key client that bypasses RLS for server-validated Arena writes & item answers. */
export function getSupabaseServiceClient(): SupabaseClient | null {
  if (typeof window !== 'undefined' || !isSupabaseServiceConfigured()) {
    return null;
  }
  if (!cachedServiceClient) {
    cachedServiceClient = createClient(getSupabaseUrl(), getSupabaseSecretKey(), {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedServiceClient;
}
