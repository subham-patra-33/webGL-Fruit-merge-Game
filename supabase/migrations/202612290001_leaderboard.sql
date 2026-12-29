-- Shared Global Leaderboard Schema for Fruit Merge & Block Puzzle (Blocksmith)
-- Run via Supabase CLI (`supabase db push`) or Supabase SQL Editor.

create extension if not exists pgcrypto;

-- 1. Players table
create table if not exists public.players (
  id uuid primary key,
  display_name text not null check (char_length(trim(display_name)) between 2 and 16),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Game sessions table (one-time token per run to prevent replay & duplicate submissions)
create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  game_slug text not null check (game_slug in ('fruit-merge', 'block-puzzle')),
  nonce text not null,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  status text not null default 'active' check (status in ('active', 'submitted', 'rejected'))
);

create index if not exists idx_game_sessions_player_started
  on public.game_sessions (player_id, started_at desc);

-- 3. Leaderboard scores table
create table if not exists public.leaderboard_scores (
  id bigserial primary key,
  game_slug text not null check (game_slug in ('fruit-merge', 'block-puzzle')),
  player_id uuid not null references public.players(id) on delete cascade,
  session_id uuid unique references public.game_sessions(id) on delete set null,
  display_name text not null check (char_length(trim(display_name)) between 2 and 16),
  score integer not null check (score >= 0 and score <= 500000),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Composite indexes for fast All-Time, Daily, and Weekly Top-10 queries
create index if not exists idx_leaderboard_alltime
  on public.leaderboard_scores (game_slug, score desc, created_at asc);

create index if not exists idx_leaderboard_period
  on public.leaderboard_scores (game_slug, created_at desc, score desc);

create index if not exists idx_leaderboard_player
  on public.leaderboard_scores (game_slug, player_id, score desc);

-- 4. Row Level Security (RLS)
alter table public.players enable row level security;
alter table public.game_sessions enable row level security;
alter table public.leaderboard_scores enable row level security;

-- Public read-only access to leaderboard_scores; all writes MUST go through Edge Functions
drop policy if exists "Public can read leaderboard scores" on public.leaderboard_scores;
create policy "Public can read leaderboard scores"
  on public.leaderboard_scores
  for select
  to anon, authenticated
  using (true);

-- Explicitly deny direct anon/authenticated writes on all tables (service_role bypasses RLS)
revoke insert, update, delete on public.players from anon, authenticated;
revoke insert, update, delete on public.game_sessions from anon, authenticated;
revoke insert, update, delete on public.leaderboard_scores from anon, authenticated;

-- 5. RPC for fast Daily / Weekly / All-Time Top 10 + Player Rank
create or replace function public.get_leaderboard_rankings(
  p_game_slug text,
  p_period text default 'all',
  p_player_id uuid default null,
  p_limit integer default 10
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_since timestamptz := null;
  v_limit integer := least(greatest(coalesce(p_limit, 10), 1), 50);
  v_top jsonb;
  v_player_best jsonb := null;
begin
  if p_game_slug not in ('fruit-merge', 'block-puzzle') then
    raise exception 'Invalid game_slug: %', p_game_slug;
  end if;

  if p_period = 'daily' then
    v_since := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
  elsif p_period = 'weekly' then
    v_since := date_trunc('week', now() at time zone 'UTC') at time zone 'UTC';
  end if;

  with ranked as (
    select
      row_number() over (order by best.score desc, best.created_at asc)::integer as rank,
      best.player_id,
      best.display_name,
      best.score,
      best.created_at
    from (
      select distinct on (ls.player_id)
        ls.player_id,
        ls.display_name,
        ls.score,
        ls.created_at
      from public.leaderboard_scores ls
      where ls.game_slug = p_game_slug
        and (v_since is null or ls.created_at >= v_since)
      order by ls.player_id, ls.score desc, ls.created_at asc
    ) best
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'rank', r.rank,
        'playerId', r.player_id,
        'displayName', r.display_name,
        'score', r.score,
        'createdAt', r.created_at
      )
      order by r.rank asc
    ),
    '[]'::jsonb
  )
  into v_top
  from ranked r
  where r.rank <= v_limit;

  if p_player_id is not null then
    with ranked as (
      select
        row_number() over (order by best.score desc, best.created_at asc)::integer as rank,
        best.player_id,
        best.display_name,
        best.score,
        best.created_at
      from (
        select distinct on (ls.player_id)
          ls.player_id,
          ls.display_name,
          ls.score,
          ls.created_at
        from public.leaderboard_scores ls
        where ls.game_slug = p_game_slug
          and (v_since is null or ls.created_at >= v_since)
        order by ls.player_id, ls.score desc, ls.created_at asc
      ) best
    )
    select jsonb_build_object(
      'rank', r.rank,
      'playerId', r.player_id,
      'displayName', r.display_name,
      'score', r.score,
      'createdAt', r.created_at
    )
    into v_player_best
    from ranked r
    where r.player_id = p_player_id
    limit 1;
  end if;

  return jsonb_build_object(
    'gameSlug', p_game_slug,
    'period', p_period,
    'top', v_top,
    'playerBest', v_player_best
  );
end;
$$;

grant execute on function public.get_leaderboard_rankings(text, text, uuid, integer) to anon, authenticated;
