-- ============================================================================
-- Rupooza Games — Supabase Database Schema (PostgreSQL) — 9 Games Edition
-- Run this script in your Supabase Dashboard -> SQL Editor.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Arcade Scores Table (Top Scores across all 9 games)
create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  game_slug text not null check (
    game_slug in (
      'schulte-table',
      'stroop-trap',
      'memory-rotation',
      'color-shade-eye',
      'pause-bullseye',
      'emoji-blitz',
      'speed-math',
      'logic-riddles',
      'pattern-sequence'
    )
  ),
  player_name text not null check (char_length(trim(player_name)) between 1 and 24),
  country_flag text not null default '🇲🇦' check (char_length(country_flag) between 1 and 12),
  score integer not null check (score >= 0 and score <= 1000000),
  metric_label text not null default '' check (char_length(metric_label) <= 48),
  accuracy integer not null default 100 check (accuracy >= 0 and accuracy <= 100),
  duration_ms integer not null default 0 check (duration_ms >= 0 and duration_ms <= 3600000),
  created_at timestamptz not null default now()
);

-- If upgrading an existing table from the 6-game schema, refresh the check constraint:
alter table public.scores drop constraint if exists scores_game_slug_check;
alter table public.scores add constraint scores_game_slug_check check (
  game_slug in (
    'schulte-table',
    'stroop-trap',
    'memory-rotation',
    'color-shade-eye',
    'pause-bullseye',
    'emoji-blitz',
    'speed-math',
    'logic-riddles',
    'pattern-sequence'
  )
);

-- 2. Composite index for blazing-fast Top Scores per game
create index if not exists idx_scores_game_top
  on public.scores (game_slug, score desc, created_at asc);

-- 3. Row-Level Security (Public Arcade Leaderboard: anyone can read & submit valid scores)
alter table public.scores enable row level security;

drop policy if exists "Public can read scores" on public.scores;
create policy "Public can read scores"
  on public.scores
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can submit valid scores" on public.scores;
create policy "Public can submit valid scores"
  on public.scores
  for insert
  to anon, authenticated
  with check (
    char_length(trim(player_name)) between 1 and 24
    and score >= 0
    and score <= 1000000
  );

-- 4. Handy View: Current #1 Champion per Game
create or replace view public.game_top_scores as
select distinct on (game_slug)
  id,
  game_slug,
  player_name,
  country_flag,
  score,
  metric_label,
  accuracy,
  duration_ms,
  created_at
from public.scores
order by game_slug, score desc, created_at asc;

-- 5. Optional Seed Data (Starter Arab Challengers to Beat on Launch)
insert into public.scores (game_slug, player_name, country_flag, score, metric_label, accuracy, duration_ms)
values
  ('schulte-table', 'يوسف_المغربي', '🇲🇦', 2940, 'تصاعدي • 48.20s', 100, 48200),
  ('schulte-table', 'سارة_الرياض', '🇸🇦', 2480, '24.80s', 96, 24800),
  ('stroop-trap', 'أحمد_الناصري', '🇪🇬', 3450, '15/15 • 14x', 100, 31200),
  ('stroop-trap', 'ليلى_دبي', '🇦🇪', 2980, '14/15 • 9x', 93, 35400),
  ('memory-rotation', 'كريم_تونس', '🇹🇳', 3150, 'المستوى 7 • 5×5', 94, 49000),
  ('memory-rotation', 'نورة_الكويت', '🇰🇼', 2250, 'المستوى 5 • 90°', 89, 38500),
  ('color-shade-eye', 'عمر_عين_الصقر', '🇲🇦', 3850, 'المستوى 19 • عين صقر', 95, 45000),
  ('color-shade-eye', 'ريم_جدة', '🇸🇦', 3100, 'المستوى 15 • 18 سنة', 91, 45000),
  ('pause-bullseye', 'طارق_جيمر', '🇯🇴', 5820, '5/7 PERFECT', 94, 38000),
  ('pause-bullseye', 'هند_الدوحة', '🇶🇦', 4910, '4/7 PERFECT', 88, 41500),
  ('emoji-blitz', 'آدم_السينما', '🇲🇦', 2650, '10/10 • دقة كاملة', 100, 34000),
  ('emoji-blitz', 'مريم_أوتاكو', '🇸🇦', 2380, '9/10 • متألق', 90, 39200),
  ('speed-math', 'زياد_أبوظبي', '🇦🇪', 4120, '24 معادلة • 18x', 96, 45000),
  ('logic-riddles', 'عادل_بغداد', '🇮🇶', 2740, '10/10 • محقق منطقي', 100, 52000),
  ('pattern-sequence', 'ياسين_مراكش', '🇲🇦', 3320, 'المستوى 11 • IQ خارق', 92, 61000);
