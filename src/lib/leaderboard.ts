import type { GameSlug } from './games';

export interface ScoreEntry {
  id: string;
  game_slug: GameSlug;
  player_name: string;
  country_flag: string;
  score: number;
  metric_label: string;
  accuracy: number;
  duration_ms: number;
  created_at: string;
}

export interface SubmitScorePayload {
  game_slug: GameSlug;
  player_name: string;
  country_flag: string;
  score: number;
  metric_label: string;
  accuracy: number;
  duration_ms: number;
}

export interface LeaderboardResponse {
  mode: 'supabase' | 'local';
  scores: ScoreEntry[];
}

export interface SummaryResponse {
  mode: 'supabase' | 'local';
  topByGame: Partial<Record<GameSlug, ScoreEntry>>;
}

const STORAGE_KEY = 'rupooza_arcade_scores_v4';
const PROFILE_KEY = 'rupooza_player_profile_v1';

function readLocalScores(): ScoreEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ScoreEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalScores(scores: ScoreEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedPlayerProfile(): { player_name: string; country_flag: string } {
  if (typeof window === 'undefined') return { player_name: '', country_flag: '🇲🇦' };
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return { player_name: '', country_flag: '🇲🇦' };
    const parsed = JSON.parse(raw);
    return {
      player_name: typeof parsed.player_name === 'string' ? parsed.player_name : '',
      country_flag: typeof parsed.country_flag === 'string' ? parsed.country_flag : '🇲🇦',
    };
  } catch {
    return { player_name: '', country_flag: '🇲🇦' };
  }
}

export function savePlayerProfile(player_name: string, country_flag: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify({ player_name, country_flag }));
  } catch {
    // Ignore storage errors
  }
}

export async function fetchGameLeaderboard(gameSlug: GameSlug, limit = 15): Promise<LeaderboardResponse> {
  try {
    const res = await fetch(`/api/scores?game=${encodeURIComponent(gameSlug)}&limit=${limit}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as LeaderboardResponse;
      if (data.mode === 'supabase') {
        return data;
      }
    }
  } catch {
    // Fallback to local scores
  }

  const local = readLocalScores()
    .filter((s) => s.game_slug === gameSlug)
    .sort((a, b) => b.score - a.score || a.created_at.localeCompare(b.created_at))
    .slice(0, limit);

  return { mode: 'local', scores: local };
}

export async function fetchTopSummary(): Promise<SummaryResponse> {
  try {
    const res = await fetch('/api/scores?summary=true', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as SummaryResponse;
      if (data.mode === 'supabase') {
        return data;
      }
    }
  } catch {
    // Fallback to local scores
  }

  const all = readLocalScores();
  const topByGame: Partial<Record<GameSlug, ScoreEntry>> = {};
  for (const entry of all) {
    const existing = topByGame[entry.game_slug];
    if (!existing || entry.score > existing.score) {
      topByGame[entry.game_slug] = entry;
    }
  }
  return { mode: 'local', topByGame };
}

export async function submitGameScore(
  payload: SubmitScorePayload
): Promise<{ mode: 'supabase' | 'local'; entry: ScoreEntry; rank: number }> {
  savePlayerProfile(payload.player_name.trim(), payload.country_flag);

  try {
    const res = await fetch('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.mode === 'supabase' && data.entry) {
        return data;
      }
    }
  } catch {
    // Fallback to local persistence
  }

  const all = readLocalScores();
  const entry: ScoreEntry = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    game_slug: payload.game_slug,
    player_name: payload.player_name.trim().slice(0, 24) || 'لاعب_روبوزا',
    country_flag: payload.country_flag || '🇲🇦',
    score: Math.max(0, Math.round(payload.score)),
    metric_label: payload.metric_label.slice(0, 48),
    accuracy: Math.max(0, Math.min(100, Math.round(payload.accuracy))),
    duration_ms: Math.max(0, Math.round(payload.duration_ms)),
    created_at: new Date().toISOString(),
  };
  const updated = [entry, ...all];
  writeLocalScores(updated);

  const gameBoard = updated
    .filter((s) => s.game_slug === payload.game_slug)
    .sort((a, b) => b.score - a.score || a.created_at.localeCompare(b.created_at));
  const rank = gameBoard.findIndex((s) => s.id === entry.id) + 1;

  return { mode: 'local', entry, rank: rank > 0 ? rank : 1 };
}
