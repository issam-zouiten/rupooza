import crypto from 'node:crypto';
import { ARENA_SEED_CATEGORIES, ARENA_SEED_ITEMS } from '@/data/arenaSeed';
import { getSupabaseServiceClient } from '@/lib/supabase';
import {
  DEFAULT_TOURNAMENT_CONFIG,
  type ArenaCategory,
  type ArenaItemAdmin,
  type ArenaItemPublic,
  type ArenaProfile,
  type ArenaRegistration,
  type ArenaTournament,
  type BracketMatch,
  type ChatMessage,
  type ChatReport,
  type CheatFlag,
  type HallOfFameEntry,
  type TournamentConfig,
} from './types';

export interface MemArenaDb {
  profiles: Map<string, ArenaProfile>;
  categories: ArenaCategory[];
  items: ArenaItemAdmin[];
  tournaments: ArenaTournament[];
  registrations: ArenaRegistration[];
  matches: BracketMatch[];
  chatMessages: ChatMessage[];
  chatReports: ChatReport[];
  hallOfFame: HallOfFameEntry[];
  cheatFlags: CheatFlag[];
  duelEvents: { match_id: string; player_id: string | null; item_id: string | null; action: string; payload: Record<string, unknown>; created_at: string }[];
}

declare global {
  var __rupoozaArenaMemDb: MemArenaDb | undefined;
}

function getCurrentMondayIso(): string {
  const now = new Date();
  const day = now.getUTCDay();
  const diff = (day === 0 ? -6 : 1) - day;
  const mon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diff));
  return mon.toISOString().slice(0, 10);
}

function createInitialMemDb(): MemArenaDb {
  const categories: ArenaCategory[] = ARENA_SEED_CATEGORIES.map((c) => ({
    ...c,
    is_active: true,
  }));
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const items: ArenaItemAdmin[] = ARENA_SEED_ITEMS.map((it) => {
    const cat = catMap.get(it.category_id)!;
    return {
      id: it.id,
      category_id: it.category_id,
      category_name: cat.name_ar,
      category_color: cat.accent_color,
      prompt_text: it.prompt_text,
      image_url: it.image_url,
      answers: [...it.answers],
      difficulty: it.difficulty,
      is_active: true,
    };
  });

  const tournamentId = '30000000-0000-4000-8000-000000000001';
  const profiles = new Map<string, ArenaProfile>();
  const hallOfFame: HallOfFameEntry[] = [];
  const qualifierItemIds = items.slice(0, 30).map((it) => it.id);

  const tournaments: ArenaTournament[] = [
    {
      id: tournamentId,
      week_start: getCurrentMondayIso(),
      title: 'بطولة ساحة التحدي — الأسبوع الحالي',
      status: 'registration',
      current_round: 0,
      featured_match_id: null,
      config: { ...DEFAULT_TOURNAMENT_CONFIG },
      qualifier_item_ids: qualifierItemIds,
      category_ids: categories.map((c) => c.id),
      winner_id: null,
      archived_at: null,
      created_at: new Date().toISOString(),
    },
  ];

  const registrations: ArenaRegistration[] = [];
  const matches: BracketMatch[] = [];
  const chatMessages: ChatMessage[] = [];

  return {
    profiles,
    categories,
    items,
    tournaments,
    registrations,
    matches,
    chatMessages,
    chatReports: [],
    hallOfFame,
    cheatFlags: [],
    duelEvents: [],
  };
}

export function getMemDb(): MemArenaDb {
  if (!globalThis.__rupoozaArenaMemDb) {
    globalThis.__rupoozaArenaMemDb = createInitialMemDb();
  }
  return globalThis.__rupoozaArenaMemDb;
}

export function toPublicItem(item: ArenaItemAdmin): ArenaItemPublic {
  return {
    id: item.id,
    category_id: item.category_id,
    category_name: item.category_name,
    category_color: item.category_color,
    prompt_text: item.prompt_text,
    image_url: item.image_url,
    difficulty: item.difficulty,
  };
}

export function deterministicShuffle<T>(arr: T[], seedStr: string): T[] {
  const copy = [...arr];
  let hash = crypto.createHash('sha256').update(seedStr).digest();
  for (let i = copy.length - 1; i > 0; i--) {
    const idxOffset = (i * 4) % (hash.length - 4);
    if (i % 7 === 0) {
      hash = crypto.createHash('sha256').update(hash).digest();
    }
    const rand = hash.readUInt32BE(idxOffset);
    const j = rand % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function getActiveTournament(): Promise<ArenaTournament> {
  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data } = await svc
      .from('arena_tournaments')
      .select('*')
      .order('week_start', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      return normalizeTournamentRow(data);
    }
  }

  const mem = getMemDb();
  const active =
    mem.tournaments.find((t) => t.status !== 'finished') ||
    mem.tournaments[mem.tournaments.length - 1];
  return active;
}

export async function getAllTournaments(): Promise<ArenaTournament[]> {
  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data } = await svc
      .from('arena_tournaments')
      .select('*')
      .order('week_start', { ascending: false })
      .limit(25);
    if (data) {
      return data.map(normalizeTournamentRow);
    }
  }
  return [...getMemDb().tournaments].sort((a, b) => b.week_start.localeCompare(a.week_start));
}

function normalizeTournamentRow(row: Record<string, unknown>): ArenaTournament {
  return {
    id: String(row.id),
    week_start: String(row.week_start),
    title: String(row.title),
    status: row.status as ArenaTournament['status'],
    current_round: Number(row.current_round || 0),
    featured_match_id: row.featured_match_id ? String(row.featured_match_id) : null,
    config: {
      ...DEFAULT_TOURNAMENT_CONFIG,
      ...((row.config as Partial<TournamentConfig>) || {}),
    },
    qualifier_item_ids: Array.isArray(row.qualifier_item_ids)
      ? row.qualifier_item_ids.map(String)
      : [],
    category_ids: Array.isArray(row.category_ids) ? row.category_ids.map(String) : [],
    winner_id: row.winner_id ? String(row.winner_id) : null,
    archived_at: row.archived_at ? String(row.archived_at) : null,
    created_at: String(row.created_at || new Date().toISOString()),
  };
}

export async function getCategories(includeInactive = false): Promise<ArenaCategory[]> {
  const svc = getSupabaseServiceClient();
  if (svc) {
    let q = svc.from('arena_categories').select('*').order('slug', { ascending: true });
    if (!includeInactive) q = q.eq('is_active', true);
    const { data } = await q;
    if (data) return data as ArenaCategory[];
  }
  const cats = getMemDb().categories;
  return includeInactive ? cats : cats.filter((c) => c.is_active);
}

/** Server-only item loader (includes answers[]). */
export async function getItemsServer(filter?: {
  categoryId?: string;
  ids?: string[];
  includeInactive?: boolean;
}): Promise<ArenaItemAdmin[]> {
  const cats = await getCategories(true);
  const catMap = new Map(cats.map((c) => [c.id, c]));

  const svc = getSupabaseServiceClient();
  if (svc) {
    let q = svc.from('arena_items').select('*').order('created_at', { ascending: true });
    if (filter?.categoryId) q = q.eq('category_id', filter.categoryId);
    if (filter?.ids && filter.ids.length > 0) q = q.in('id', filter.ids);
    if (!filter?.includeInactive) q = q.eq('is_active', true);

    const { data } = await q;
    if (data) {
      return data.map((row: Record<string, unknown>) => {
        const c = catMap.get(String(row.category_id));
        return {
          id: String(row.id),
          category_id: String(row.category_id),
          category_name: c?.name_ar || 'فئة عامة',
          category_color: c?.accent_color || '#00E5FF',
          prompt_text: String(row.prompt_text),
          image_url: row.image_url ? String(row.image_url) : null,
          answers: Array.isArray(row.answers) ? row.answers.map(String) : [],
          difficulty: (row.difficulty as ArenaItemAdmin['difficulty']) || 'medium',
          is_active: Boolean(row.is_active ?? true),
        };
      });
    }
  }

  let list = getMemDb().items;
  if (!filter?.includeInactive) list = list.filter((it) => it.is_active);
  if (filter?.categoryId) list = list.filter((it) => it.category_id === filter.categoryId);
  if (filter?.ids && filter.ids.length > 0) {
    const idSet = new Set(filter.ids);
    list = list.filter((it) => idSet.has(it.id));
  }
  return list;
}

export async function getRegistrationCount(tournamentId: string): Promise<number> {
  const svc = getSupabaseServiceClient();
  if (svc) {
    const { count } = await svc
      .from('arena_registrations')
      .select('id', { count: 'exact', head: true })
      .eq('tournament_id', tournamentId);
    return count ?? 0;
  }
  return getMemDb().registrations.filter((r) => r.tournament_id === tournamentId).length;
}

export async function getRegistrationForUser(
  tournamentId: string,
  userId: string
): Promise<ArenaRegistration | null> {
  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data } = await svc
      .from('arena_registrations')
      .select('*')
      .eq('tournament_id', tournamentId)
      .eq('user_id', userId)
      .maybeSingle();
    return (data as ArenaRegistration) || null;
  }
  return (
    getMemDb().registrations.find(
      (r) => r.tournament_id === tournamentId && r.user_id === userId
    ) || null
  );
}

export async function listRegistrationsRanked(
  tournamentId: string,
  limit = 100
): Promise<ArenaRegistration[]> {
  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data } = await svc
      .from('arena_registrations')
      .select('*')
      .eq('tournament_id', tournamentId)
      .eq('disqualified', false)
      .order('qualifier_score', { ascending: false })
      .order('qualifier_time_ms', { ascending: true })
      .limit(limit);

    if (data) {
      const userIds = data.map((r: { user_id: string }) => r.user_id);
      const profileMap = await getProfilesMap(userIds);
      return (data as ArenaRegistration[]).map((r) => {
        const prof = profileMap.get(r.user_id);
        return {
          ...r,
          display_name: prof?.display_name || 'متحدي',
          country_flag: prof?.country_flag || '🇲🇦',
        };
      });
    }
  }

  const mem = getMemDb();
  return mem.registrations
    .filter((r) => r.tournament_id === tournamentId && !r.disqualified)
    .sort((a, b) => {
      if (b.qualifier_score !== a.qualifier_score) return b.qualifier_score - a.qualifier_score;
      return (a.qualifier_time_ms || 9999999) - (b.qualifier_time_ms || 9999999);
    })
    .slice(0, limit)
    .map((r) => {
      const p = mem.profiles.get(r.user_id);
      return {
        ...r,
        display_name: r.display_name || p?.display_name || 'متحدي',
        country_flag: r.country_flag || p?.country_flag || '🇲🇦',
      };
    });
}

export async function getProfilesMap(userIds: string[]): Promise<Map<string, ArenaProfile>> {
  const map = new Map<string, ArenaProfile>();
  if (userIds.length === 0) return map;

  const unique = Array.from(new Set(userIds));
  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data } = await svc.from('arena_profiles').select('*').in('user_id', unique);
    if (data) {
      for (const row of data as ArenaProfile[]) {
        map.set(row.user_id, row);
      }
      return map;
    }
  }

  const mem = getMemDb();
  for (const id of unique) {
    const p = mem.profiles.get(id);
    if (p) map.set(id, p);
  }
  return map;
}

export async function getHallOfFame(limit = 30): Promise<HallOfFameEntry[]> {
  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data } = await svc
      .from('arena_hall_of_fame')
      .select('*')
      .order('titles', { ascending: false })
      .order('rating', { ascending: false })
      .order('wins', { ascending: false })
      .limit(limit);
    if (data && data.length > 0) return data as HallOfFameEntry[];
  }
  return [...getMemDb().hallOfFame]
    .sort((a, b) => b.titles - a.titles || b.rating - a.rating || b.wins - a.wins)
    .slice(0, limit);
}

export async function getArchivedWinners(): Promise<
  { tournamentId: string; title: string; weekStart: string; winnerName: string; winnerFlag: string }[]
> {
  const all = await getAllTournaments();
  const finished = all.filter((t) => t.status === 'finished' && t.winner_id);
  const profileMap = await getProfilesMap(
    finished.map((t) => t.winner_id!).filter(Boolean)
  );
  return finished.map((t) => {
    const prof = t.winner_id ? profileMap.get(t.winner_id) : undefined;
    return {
      tournamentId: t.id,
      title: t.title,
      weekStart: t.week_start,
      winnerName: prof?.display_name || t.winner_name || 'بطل الأسبوع',
      winnerFlag: prof?.country_flag || t.winner_flag || '🏆',
    };
  });
}

export async function ensureProfileInMemOrDb(profile: ArenaProfile): Promise<void> {
  const svc = getSupabaseServiceClient();
  if (svc) {
    await svc.from('arena_profiles').upsert(profile, { onConflict: 'user_id' });
    return;
  }
  getMemDb().profiles.set(profile.user_id, profile);
}

export async function recordCheatFlag(input: {
  tournamentId: string;
  userId: string;
  phase: 'qualifier' | 'duel';
  reason: string;
  severity: 'soft' | 'medium' | 'high';
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const svc = getSupabaseServiceClient();
  if (svc) {
    await svc.from('arena_cheat_flags').insert({
      tournament_id: input.tournamentId,
      user_id: input.userId,
      phase: input.phase,
      reason: input.reason,
      severity: input.severity,
      metadata: input.metadata || {},
    });
    return;
  }
  getMemDb().cheatFlags.unshift({
    id: `flag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    tournament_id: input.tournamentId,
    user_id: input.userId,
    phase: input.phase,
    reason: input.reason,
    severity: input.severity,
    metadata: input.metadata || {},
    reviewed: false,
    created_at: new Date().toISOString(),
  });
}

export async function listBracketMatches(tournamentId: string): Promise<BracketMatch[]> {
  const cats = await getCategories(true);
  const catMap = new Map(cats.map((c) => [c.id, c]));

  const svc = getSupabaseServiceClient();
  if (svc) {
    const { data } = await svc
      .from('arena_bracket_matches')
      .select('*')
      .eq('tournament_id', tournamentId)
      .order('round', { ascending: true })
      .order('slot', { ascending: true });

    if (data) {
      const ids = new Set<string>();
      for (const m of data) {
        if (m.player_a) ids.add(String(m.player_a));
        if (m.player_b) ids.add(String(m.player_b));
      }
      const [profiles, regs] = await Promise.all([
        getProfilesMap(Array.from(ids)),
        svc
          .from('arena_registrations')
          .select('user_id, seed')
          .eq('tournament_id', tournamentId)
          .in('user_id', Array.from(ids)),
      ]);
      const seedMap = new Map<string, number | null>(
        (regs.data || []).map((r: { user_id: string; seed: number | null }) => [r.user_id, r.seed])
      );

      return data.map((row: Record<string, unknown>) => {
        const pa = row.player_a ? String(row.player_a) : null;
        const pb = row.player_b ? String(row.player_b) : null;
        const profA = pa ? profiles.get(pa) : undefined;
        const profB = pb ? profiles.get(pb) : undefined;
        const cat = row.category_id ? catMap.get(String(row.category_id)) : undefined;

        return {
          id: String(row.id),
          tournament_id: String(row.tournament_id),
          round: Number(row.round),
          slot: Number(row.slot),
          category_id: row.category_id ? String(row.category_id) : null,
          category_name: cat?.name_ar || 'تحدي عام',
          player_a: pa,
          player_b: pb,
          player_a_profile: pa
            ? {
                userId: pa,
                displayName: profA?.display_name || 'متأهل أ',
                flag: profA?.country_flag || '🇲🇦',
                seed: seedMap.get(pa) ?? null,
              }
            : null,
          player_b_profile: pb
            ? {
                userId: pb,
                displayName: profB?.display_name || 'متأهل ب',
                flag: profB?.country_flag || '🇸🇦',
                seed: seedMap.get(pb) ?? null,
              }
            : null,
          winner_id: row.winner_id ? String(row.winner_id) : null,
          score_a: Number(row.score_a || 0),
          score_b: Number(row.score_b || 0),
          clock_a_ms: Number(row.clock_a_ms || 45000),
          clock_b_ms: Number(row.clock_b_ms || 45000),
          status: row.status as BracketMatch['status'],
          started_at: row.started_at ? String(row.started_at) : null,
          ended_at: row.ended_at ? String(row.ended_at) : null,
        };
      });
    }
  }

  return getMemDb()
    .matches.filter((m) => m.tournament_id === tournamentId)
    .sort((a, b) => a.round - b.round || a.slot - b.slot);
}

export async function getActiveMatchForPlayer(
  tournamentId: string,
  userId: string
): Promise<BracketMatch | null> {
  const matches = await listBracketMatches(tournamentId);
  return (
    matches.find(
      (m) =>
        (m.status === 'live' || m.status === 'pending') &&
        (m.player_a === userId || m.player_b === userId)
    ) || null
  );
}
