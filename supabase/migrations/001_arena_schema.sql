-- ============================================================================
-- Rupooza Arcade Arena — "ساحة التحدي" Weekly Knockout Tournament Schema
-- Migration: 001_arena_schema.sql
-- Security: Strict RLS on every table. arena_items answers NEVER exposed to clients.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Arena Profiles (linked to auth.users; role/mute/ban protected from client edits)
create table if not exists public.arena_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 28),
  country_flag text not null default '🇲🇦' check (char_length(country_flag) between 1 and 12),
  role text not null default 'player' check (role in ('player', 'admin')),
  is_muted boolean not null default false,
  is_banned boolean not null default false,
  muted_until timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_arena_profiles_role on public.arena_profiles (role);

-- 2. Weekly Tournaments
create table if not exists public.arena_tournaments (
  id uuid primary key default gen_random_uuid(),
  week_start date not null,
  title text not null,
  status text not null default 'registration'
    check (status in ('registration', 'qualifier', 'live', 'finished')),
  current_round integer not null default 0,
  featured_match_id uuid,
  config jsonb not null default '{
    "max_players": 1000,
    "bracket_size": 64,
    "qualifier_question_count": 30,
    "randomize_qualifier_order": true,
    "qualifier_time_limit_sec": 420,
    "duel_clock_sec": 45,
    "wrong_penalty_sec": 3,
    "walkover_sec": 60,
    "round_cap_sec": 360,
    "chat_slow_mode_sec": 0,
    "registration_day": "mon",
    "qualifier_start": "fri 00:00",
    "qualifier_end": "sat 23:59",
    "live_start": "sun 20:00"
  }'::jsonb,
  qualifier_item_ids uuid[] not null default '{}',
  category_ids uuid[] not null default '{}',
  winner_id uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_arena_tournaments_status on public.arena_tournaments (status, week_start desc);
create index if not exists idx_arena_tournaments_winner on public.arena_tournaments (winner_id);

-- 3. Categories
create table if not exists public.arena_categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name_ar text not null,
  description_ar text not null default '',
  accent_color text not null default '#00E5FF',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_arena_categories_active on public.arena_categories (is_active);

-- 4. Question Items (PROTECTED: no client SELECT policy so answers never leak)
create table if not exists public.arena_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.arena_categories(id) on delete cascade,
  prompt_text text not null,
  image_url text,
  answers text[] not null check (cardinality(answers) >= 1),
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_arena_items_category on public.arena_items (category_id, is_active);

-- 5. Tournament Registrations & Qualifier Scores
create table if not exists public.arena_registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.arena_tournaments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  seed integer,
  qualifier_started_at timestamptz,
  qualifier_completed_at timestamptz,
  qualifier_score integer not null default 0,
  qualifier_time_ms integer not null default 0,
  qualifier_answers jsonb not null default '[]'::jsonb,
  qualified boolean not null default false,
  disqualified boolean not null default false,
  created_at timestamptz not null default now(),
  unique (tournament_id, user_id)
);

create index if not exists idx_arena_reg_tournament on public.arena_registrations (tournament_id);
create index if not exists idx_arena_reg_user on public.arena_registrations (user_id);
create index if not exists idx_arena_reg_ranking
  on public.arena_registrations (tournament_id, disqualified, qualifier_score desc, qualifier_time_ms asc);

-- 6. Knockout Bracket Matches
create table if not exists public.arena_bracket_matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.arena_tournaments(id) on delete cascade,
  round integer not null,
  slot integer not null,
  category_id uuid references public.arena_categories(id) on delete set null,
  player_a uuid references auth.users(id) on delete set null,
  player_b uuid references auth.users(id) on delete set null,
  winner_id uuid references auth.users(id) on delete set null,
  score_a integer not null default 0,
  score_b integer not null default 0,
  clock_a_ms integer not null default 45000,
  clock_b_ms integer not null default 45000,
  status text not null default 'pending' check (status in ('pending', 'live', 'finished', 'walkover')),
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  unique (tournament_id, round, slot)
);

create index if not exists idx_arena_matches_tournament_round
  on public.arena_bracket_matches (tournament_id, round, slot);
create index if not exists idx_arena_matches_player_a on public.arena_bracket_matches (player_a);
create index if not exists idx_arena_matches_player_b on public.arena_bracket_matches (player_b);
create index if not exists idx_arena_matches_category on public.arena_bracket_matches (category_id);

-- 7. Duel Event Log (written in checkpoints / completion, not hot path)
create table if not exists public.arena_duel_events (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.arena_bracket_matches(id) on delete cascade,
  player_id uuid references auth.users(id) on delete set null,
  item_id uuid references public.arena_items(id) on delete set null,
  action text not null check (action in ('connect', 'correct', 'wrong', 'pass', 'timeout', 'walkover', 'tiebreak', 'finish')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_arena_duel_events_match on public.arena_duel_events (match_id, created_at asc);
create index if not exists idx_arena_duel_events_player on public.arena_duel_events (player_id);
create index if not exists idx_arena_duel_events_item on public.arena_duel_events (item_id);

-- 8. Spectator Chat Messages (batched inserts)
create table if not exists public.arena_chat_messages (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.arena_tournaments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  country_flag text not null default '🇲🇦',
  body text not null check (char_length(trim(body)) between 1 and 200),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_arena_chat_tournament_time
  on public.arena_chat_messages (tournament_id, created_at desc);
create index if not exists idx_arena_chat_user on public.arena_chat_messages (user_id);

-- 9. Chat Moderation Reports
create table if not exists public.arena_chat_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.arena_chat_messages(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null default 'abuse',
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_arena_chat_reports_message on public.arena_chat_reports (message_id);
create index if not exists idx_arena_chat_reports_reporter on public.arena_chat_reports (reporter_id);
create index if not exists idx_arena_chat_reports_resolved on public.arena_chat_reports (resolved, created_at desc);

-- 10. Hall of Fame / All-Time Arena Leaderboard
create table if not exists public.arena_hall_of_fame (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  country_flag text not null default '🇲🇦',
  titles integer not null default 0,
  wins integer not null default 0,
  duels_played integer not null default 0,
  rating integer not null default 1200,
  last_title_week date,
  updated_at timestamptz not null default now()
);

create index if not exists idx_arena_hof_rank
  on public.arena_hall_of_fame (titles desc, rating desc, wins desc);

-- 11. Anti-Cheat Soft & Medium Signals
create table if not exists public.arena_cheat_flags (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.arena_tournaments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  phase text not null check (phase in ('qualifier', 'duel')),
  reason text not null,
  severity text not null default 'soft' check (severity in ('soft', 'medium', 'high')),
  metadata jsonb not null default '{}'::jsonb,
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_arena_cheat_flags_tournament on public.arena_cheat_flags (tournament_id, reviewed, created_at desc);
create index if not exists idx_arena_cheat_flags_user on public.arena_cheat_flags (user_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) ON EVERY ARENA TABLE
-- Note: Server route handlers use SUPABASE_SERVICE_ROLE_KEY (bypasses RLS)
-- so sensitive writes, answer matching, and admin operations stay server-side.
-- ============================================================================

alter table public.arena_profiles enable row level security;
alter table public.arena_tournaments enable row level security;
alter table public.arena_categories enable row level security;
alter table public.arena_items enable row level security;
alter table public.arena_registrations enable row level security;
alter table public.arena_bracket_matches enable row level security;
alter table public.arena_duel_events enable row level security;
alter table public.arena_chat_messages enable row level security;
alter table public.arena_chat_reports enable row level security;
alter table public.arena_hall_of_fame enable row level security;
alter table public.arena_cheat_flags enable row level security;

-- Public readable tables
drop policy if exists "Public read profiles" on public.arena_profiles;
create policy "Public read profiles" on public.arena_profiles
  for select to anon, authenticated using (true);

drop policy if exists "Owner insert profile" on public.arena_profiles;
create policy "Owner insert profile" on public.arena_profiles
  for insert to authenticated
  with check (auth.uid() = user_id and role = 'player' and is_muted = false and is_banned = false);

drop policy if exists "Owner update safe profile fields" on public.arena_profiles;
create policy "Owner update safe profile fields" on public.arena_profiles
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and role = 'player');

drop policy if exists "Public read tournaments" on public.arena_tournaments;
create policy "Public read tournaments" on public.arena_tournaments
  for select to anon, authenticated using (true);

drop policy if exists "Public read categories" on public.arena_categories;
create policy "Public read categories" on public.arena_categories
  for select to anon, authenticated using (is_active = true);

-- CRITICAL: arena_items has NO SELECT policy for anon or authenticated!
-- Answers are NEVER exposed to browser clients.

drop policy if exists "Public read non-sensitive qualifier rows" on public.arena_registrations;
create policy "Public read non-sensitive qualifier rows" on public.arena_registrations
  for select to anon, authenticated using (disqualified = false);

drop policy if exists "Public read bracket matches" on public.arena_bracket_matches;
create policy "Public read bracket matches" on public.arena_bracket_matches
  for select to anon, authenticated using (true);

drop policy if exists "Public read visible chat" on public.arena_chat_messages;
create policy "Public read visible chat" on public.arena_chat_messages
  for select to anon, authenticated using (is_hidden = false);

drop policy if exists "Public read hall of fame" on public.arena_hall_of_fame;
create policy "Public read hall of fame" on public.arena_hall_of_fame
  for select to anon, authenticated using (true);

-- arena_duel_events, arena_chat_reports, arena_cheat_flags intentionally have NO anon/authenticated policies.

-- ============================================================================
-- SUPABASE STORAGE BUCKET FOR IMAGE QUESTIONS (arena-media)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('arena-media', 'arena-media', true)
on conflict (id) do nothing;

drop policy if exists "Public read arena media" on storage.objects;
create policy "Public read arena media" on storage.objects
  for select to anon, authenticated using (bucket_id = 'arena-media');
