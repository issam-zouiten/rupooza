export type TournamentStatus = 'registration' | 'qualifier' | 'live' | 'finished';

export interface TournamentConfig {
  max_players: number;
  bracket_size: 32 | 64 | 128;
  qualifier_question_count: number;
  randomize_qualifier_order: boolean;
  qualifier_time_limit_sec: number;
  duel_clock_sec: number;
  wrong_penalty_sec: number;
  walkover_sec: number;
  round_cap_sec: number;
  chat_slow_mode_sec: number;
  registration_day: string;
  qualifier_start: string;
  qualifier_end: string;
  live_start: string;
}

export const DEFAULT_TOURNAMENT_CONFIG: TournamentConfig = {
  max_players: 1000,
  bracket_size: 64,
  qualifier_question_count: 30,
  randomize_qualifier_order: true,
  qualifier_time_limit_sec: 420,
  duel_clock_sec: 45,
  wrong_penalty_sec: 3,
  walkover_sec: 60,
  round_cap_sec: 360,
  chat_slow_mode_sec: 0,
  registration_day: 'mon',
  qualifier_start: 'fri 00:00',
  qualifier_end: 'sat 23:59',
  live_start: 'sun 20:00',
};

export interface ArenaProfile {
  user_id: string;
  display_name: string;
  country_flag: string;
  role: 'player' | 'admin';
  is_muted: boolean;
  is_banned: boolean;
  muted_until: string | null;
}

export interface ArenaTournament {
  id: string;
  week_start: string;
  title: string;
  status: TournamentStatus;
  current_round: number;
  featured_match_id: string | null;
  config: TournamentConfig;
  qualifier_item_ids: string[];
  category_ids: string[];
  winner_id: string | null;
  winner_name?: string | null;
  winner_flag?: string | null;
  archived_at: string | null;
  created_at: string;
}

export interface ArenaCategory {
  id: string;
  slug: string;
  name_ar: string;
  description_ar: string;
  accent_color: string;
  is_active: boolean;
}

/** Public item shape sent to browsers — NEVER includes answers[]. */
export interface ArenaItemPublic {
  id: string;
  category_id: string;
  category_name: string;
  category_color: string;
  prompt_text: string;
  image_url: string | null;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface ArenaItemAdmin extends ArenaItemPublic {
  answers: string[];
  is_active: boolean;
}

export interface QualifierAnswerLog {
  index: number;
  item_id: string;
  submitted: string;
  outcome: 'correct' | 'wrong' | 'pass';
  elapsed_ms: number;
  answered_at: number;
}

export interface ArenaRegistration {
  id: string;
  tournament_id: string;
  user_id: string;
  display_name?: string;
  country_flag?: string;
  seed: number | null;
  qualifier_started_at: string | null;
  qualifier_completed_at: string | null;
  qualifier_score: number;
  qualifier_time_ms: number;
  qualifier_answers: QualifierAnswerLog[];
  qualified: boolean;
  disqualified: boolean;
  created_at: string;
}

export interface ArenaPlayerSlot {
  userId: string;
  displayName: string;
  flag: string;
  seed: number | null;
}

export interface BracketMatch {
  id: string;
  tournament_id: string;
  round: number;
  slot: number;
  category_id: string | null;
  category_name?: string;
  player_a: string | null;
  player_b: string | null;
  player_a_profile?: ArenaPlayerSlot | null;
  player_b_profile?: ArenaPlayerSlot | null;
  winner_id: string | null;
  score_a: number;
  score_b: number;
  clock_a_ms: number;
  clock_b_ms: number;
  status: 'pending' | 'live' | 'finished' | 'walkover';
  started_at: string | null;
  ended_at: string | null;
}

/** Stored in Upstash Redis (or in-memory fallback) during live duel hot path. */
export interface LiveDuelState {
  matchId: string;
  tournamentId: string;
  round: number;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  playerA: ArenaPlayerSlot;
  playerB: ArenaPlayerSlot;
  status: 'waiting' | 'active' | 'finished' | 'walkover';
  connectedA: boolean;
  connectedB: boolean;
  openedAt: number;
  startedAt: number | null;
  turn: 'a' | 'b';
  turnStartedAt: number;
  clockAMs: number;
  clockBMs: number;
  scoreA: number;
  scoreB: number;
  itemIndex: number;
  itemIds: string[];
  /** Present ONLY briefly after a player passes an item. */
  pendingReveal: { answer: string; untilMs: number; itemId: string } | null;
  lastAction: {
    actor: 'a' | 'b' | 'system';
    type: 'connect' | 'correct' | 'wrong' | 'pass' | 'timeout' | 'walkover' | 'tiebreak';
    message: string;
    atMs: number;
  } | null;
  winnerId: string | null;
  winReason: 'timeout' | 'walkover' | 'tiebreak' | 'admin' | null;
  eventsSinceCheckpoint: number;
  wrongPenaltyMs: number;
  walkoverMs: number;
  roundCapMs: number;
}

/** Public view of a live duel (NO raw item answers[]). */
export interface DuelPublicSnapshot {
  matchId: string;
  tournamentId: string;
  round: number;
  categoryName: string;
  categoryColor: string;
  playerA: ArenaPlayerSlot;
  playerB: ArenaPlayerSlot;
  status: LiveDuelState['status'];
  connectedA: boolean;
  connectedB: boolean;
  openedAt: number;
  startedAt: number | null;
  turn: 'a' | 'b';
  turnStartedAt: number;
  serverNowMs: number;
  clockAMs: number;
  clockBMs: number;
  scoreA: number;
  scoreB: number;
  itemIndex: number;
  currentItem: ArenaItemPublic | null;
  pendingReveal: { answer: string; untilMs: number; itemId: string } | null;
  lastAction: LiveDuelState['lastAction'];
  winnerId: string | null;
  winReason: LiveDuelState['winReason'];
  walkoverRemainingMs: number;
}

export interface ChatMessage {
  id: string;
  tournament_id: string;
  user_id: string;
  display_name: string;
  country_flag: string;
  body: string;
  is_hidden?: boolean;
  created_at: string;
}

export interface ChatReport {
  id: string;
  message_id: string;
  reporter_id: string;
  reason: string;
  resolved: boolean;
  created_at: string;
  message_body?: string;
  message_author?: string;
  message_user_id?: string;
}

export interface HallOfFameEntry {
  user_id: string;
  display_name: string;
  country_flag: string;
  titles: number;
  wins: number;
  duels_played: number;
  rating: number;
  last_title_week: string | null;
}

export interface CheatFlag {
  id: string;
  tournament_id: string;
  user_id: string;
  display_name?: string;
  country_flag?: string;
  phase: 'qualifier' | 'duel';
  reason: string;
  severity: 'soft' | 'medium' | 'high';
  metadata: Record<string, unknown>;
  reviewed: boolean;
  created_at: string;
}
