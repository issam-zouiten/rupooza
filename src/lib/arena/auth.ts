import * as crypto from 'node:crypto';
import type { JsonWebKey as NodeJsonWebKey } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getSupabaseClient,
  getSupabaseJwksUrl,
  getSupabaseServiceClient,
  isSupabaseConfigured,
} from '@/lib/supabase';
import type { ArenaProfile } from './types';

export interface RequestAuthUser {
  userId: string;
  email: string | null;
  isAnonymous: boolean;
  profile: ArenaProfile;
}

interface VerifiedJwtClaims {
  sub: string;
  email?: string;
  is_anonymous?: boolean;
  app_metadata?: { provider?: string };
  user_metadata?: { display_name?: string; full_name?: string; country_flag?: string };
  exp?: number;
}

interface StoredJwk extends NodeJsonWebKey {
  kid?: string;
  alg?: string;
  kty?: string;
}

interface JwksCacheEntry {
  keys: StoredJwk[];
  fetchedAt: number;
}

let jwksCache: JwksCacheEntry | null = null;
const JWKS_TTL_MS = 10 * 60 * 1000;

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

export function verifyJwtWithJwk(
  token: string,
  jwk: StoredJwk,
  nowSec = Math.floor(Date.now() / 1000)
): VerifiedJwtClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'ES256' && header.alg !== 'RS256') {
      return null;
    }

    const signingInput = Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8');
    const signature = base64UrlDecode(parts[2]);
    const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });

    const ok =
      header.alg === 'ES256'
        ? crypto.verify('sha256', signingInput, { key: publicKey, dsaEncoding: 'ieee-p1363' }, signature)
        : crypto.verify('sha256', signingInput, publicKey, signature);

    if (!ok) return null;

    const claims = JSON.parse(base64UrlDecode(parts[1]).toString('utf8')) as VerifiedJwtClaims;
    if (!claims.sub || (typeof claims.exp === 'number' && claims.exp <= nowSec)) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

async function fetchJwksKeys(forceRefresh = false): Promise<StoredJwk[]> {
  const url = getSupabaseJwksUrl();
  if (!url) return [];
  if (!forceRefresh && jwksCache && Date.now() - jwksCache.fetchedAt < JWKS_TTL_MS) {
    return jwksCache.keys;
  }
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return jwksCache?.keys || [];
    const data = (await res.json()) as { keys?: StoredJwk[] };
    const keys = Array.isArray(data.keys) ? data.keys : [];
    jwksCache = { keys, fetchedAt: Date.now() };
    return keys;
  } catch {
    return jwksCache?.keys || [];
  }
}

async function verifyJwtViaJwks(token: string): Promise<VerifiedJwtClaims | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let header: { alg?: string; kid?: string };
  try {
    header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
  } catch {
    return null;
  }

  // Legacy HS256 tokens fall back to Supabase auth.getUser(token)
  if (header.alg !== 'ES256' && header.alg !== 'RS256') {
    return null;
  }

  let keys = await fetchJwksKeys(false);
  let matchedKey = header.kid ? keys.find((k) => k.kid === header.kid) : keys[0];

  if (!matchedKey && header.kid) {
    keys = await fetchJwksKeys(true);
    matchedKey = keys.find((k) => k.kid === header.kid);
  }
  if (!matchedKey) return null;

  return verifyJwtWithJwk(token, matchedKey);
}

function parseAdminAllowlist(): Set<string> {
  const raw = process.env.ARENA_ADMIN_EMAILS || '';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

export async function getRequestUser(req: NextRequest): Promise<RequestAuthUser | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : req.cookies.get('sb-access-token')?.value || '';

  if (!token) return null;

  let userId: string | null = null;
  let email: string | null = null;
  let isAnon = false;
  let userMeta: { display_name?: string; full_name?: string; country_flag?: string } = {};

  // 1) Prefer stateless asymmetric JWKS verification via SUPABASE_JWKS_URL
  const jwksClaims = await verifyJwtViaJwks(token);
  if (jwksClaims) {
    userId = jwksClaims.sub;
    email = jwksClaims.email || null;
    isAnon = Boolean(
      jwksClaims.is_anonymous || jwksClaims.app_metadata?.provider === 'anonymous'
    );
    userMeta = jwksClaims.user_metadata || {};
  } else {
    // 2) Fallback for symmetric HS256 tokens via Supabase Auth endpoint
    const verifier = getSupabaseServiceClient() || getSupabaseClient();
    if (verifier) {
      const { data, error } = await verifier.auth.getUser(token);
      if (!error && data.user) {
        const u = data.user;
        userId = u.id;
        email = u.email || null;
        isAnon = Boolean(
          (u as unknown as { is_anonymous?: boolean }).is_anonymous ||
            u.app_metadata?.provider === 'anonymous'
        );
        userMeta = (u.user_metadata || {}) as typeof userMeta;
      }
    }
  }

  if (!userId) return null;

  const allowlist = parseAdminAllowlist();
  const isAllowlistedAdmin = Boolean(email && allowlist.has(email.toLowerCase()));

  let profile: ArenaProfile = {
    user_id: userId,
    display_name:
      userMeta.display_name ||
      userMeta.full_name ||
      (email ? email.split('@')[0] : isAnon ? 'متفرج' : 'لاعب'),
    country_flag: userMeta.country_flag || '🇲🇦',
    role: isAllowlistedAdmin ? 'admin' : 'player',
    is_muted: false,
    is_banned: false,
    muted_until: null,
  };

  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data: existing } = await svc
      .from('arena_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (existing) {
      profile = existing as ArenaProfile;
      if (isAllowlistedAdmin && profile.role !== 'admin') {
        profile.role = 'admin';
      }
    } else {
      await svc.from('arena_profiles').upsert({
        user_id: userId,
        display_name: profile.display_name.slice(0, 28),
        country_flag: profile.country_flag.slice(0, 12),
        role: profile.role,
      });
    }
  }

  return {
    userId,
    email,
    isAnonymous: isAnon,
    profile,
  };
}

export async function requireCompetitor(
  req: NextRequest
): Promise<{ user: RequestAuthUser } | { error: NextResponse }> {
  const user = await getRequestUser(req);
  if (!user) {
    return {
      error: NextResponse.json(
        { error: 'يجب تسجيل الدخول للمشاركة في ساحة التحدي.' },
        { status: 401 }
      ),
    };
  }
  if (user.isAnonymous) {
    return {
      error: NextResponse.json(
        { error: 'حساب الضيف مخصص للدردشة فقط. سجّل بالبريد الإلكتروني أو Google للمنافسة.' },
        { status: 403 }
      ),
    };
  }
  if (user.profile.is_banned) {
    return {
      error: NextResponse.json({ error: 'تم حظر هذا الحساب من المنافسة.' }, { status: 403 }),
    };
  }
  return { user };
}

export async function requireChatUser(
  req: NextRequest
): Promise<{ user: RequestAuthUser } | { error: NextResponse }> {
  const user = await getRequestUser(req);
  if (!user) {
    return {
      error: NextResponse.json(
        { error: 'يرجى تسجيل الدخول (أو الدخول كضيف) للمشاركة في الدردشة.' },
        { status: 401 }
      ),
    };
  }
  if (user.profile.is_banned) {
    return {
      error: NextResponse.json({ error: 'تم حظرك من الدردشة.' }, { status: 403 }),
    };
  }
  if (
    user.profile.is_muted &&
    (!user.profile.muted_until || new Date(user.profile.muted_until).getTime() > Date.now())
  ) {
    return {
      error: NextResponse.json({ error: 'حسابك مكتوم مؤقتاً من الإرسال في الدردشة.' }, { status: 403 }),
    };
  }
  return { user };
}

export async function requireAdmin(
  req: NextRequest
): Promise<{ user: RequestAuthUser } | { error: NextResponse }> {
  const user = await getRequestUser(req);
  if (!user) {
    return {
      error: NextResponse.json({ error: 'مطلوب تسجيل دخول المشرف.' }, { status: 401 }),
    };
  }
  if (user.profile.role !== 'admin') {
    return {
      error: NextResponse.json({ error: 'صلاحيات المشرف مطلوبة.' }, { status: 403 }),
    };
  }
  return { user };
}
