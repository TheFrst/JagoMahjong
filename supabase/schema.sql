-- JagoMahjong: Supabase schema (accounts, leaderboard, Pro).
-- Run this once in Supabase > SQL Editor. It is safe to run again.
--
-- What it protects:
--   * players: anyone may read the board, but you can only write YOUR OWN row, and a trigger
--     rejects scores that can't be reached by actually playing (rating jumps, instant solves,
--     re-submitting a faster time for the same day, streaks growing by more than 1 a day, ...).
--   * entitlements: Pro status. Players can read their own row and nothing else. Nobody can
--     write it from the browser: only the service role (your payment webhook) can.

-- ---------------------------------------------------------------- players
create table if not exists public.players (
  id            uuid primary key references auth.users (id) on delete cascade,
  name          text        not null default 'Pemain',
  rating        integer     not null default 1000,
  streak        integer     not null default 0,
  best          integer     not null default 0,
  solved        integer     not null default 0,
  correct       integer     not null default 0,
  today         date,
  today_correct boolean     not null default false,
  today_ms      integer,
  last_daily    date,
  game_rating   integer     not null default 100,
  games         integer     not null default 0,
  updated_at    timestamptz not null default now()
);
alter table public.players add column if not exists game_rating integer not null default 100;
alter table public.players add column if not exists games       integer not null default 0;

create index if not exists players_rating_idx on public.players (rating desc);
create index if not exists players_today_idx  on public.players (today, today_ms) where today_correct;
create index if not exists players_game_idx   on public.players (game_rating desc) where games > 0;

alter table public.players enable row level security;

drop policy if exists "players are public"      on public.players;
drop policy if exists "insert own player row"   on public.players;
drop policy if exists "update own player row"   on public.players;
create policy "players are public"    on public.players for select using (true);
create policy "insert own player row" on public.players for insert with check (auth.uid() = id);
create policy "update own player row" on public.players for update using (auth.uid() = id) with check (auth.uid() = id);
-- no delete policy: rows are removed with the auth user (on delete cascade)

create or replace function public.players_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  wib_today date    := (now() at time zone 'Asia/Jakarta')::date;  -- the app's puzzle day (UTC+7)
  launch    date    := date '2026-11-07';
  elapsed   numeric;
  is_reset  boolean;
begin
  -- the server keeps the clock, not the browser
  new.updated_at := now();
  new.name := left(coalesce(nullif(btrim(new.name), ''), 'Pemain'), 24);

  -- values that can never happen, on insert or update
  if new.rating < 400 or new.rating > 3000
     or new.solved < 0 or new.correct < 0 or new.correct > new.solved
     or abs(new.rating - 1000) > 28 * new.solved                    -- each answer moves rating by < 28
     or new.streak < 0 or new.best < new.streak or new.best > new.solved
     or new.streak > (wib_today - launch) + 1
     or new.games < 0 or new.game_rating < 100
     or new.game_rating > 100 + 15 * new.games                       -- a win is worth at most +15
     or (new.today_ms is not null and (new.today_ms < 1000 or new.today_ms > 86400000))
     or (new.today is not null and new.today > wib_today)
     or (new.today_correct and new.today_ms is null)
  then
    raise exception 'jm_guard: impossible score' using errcode = 'check_violation';
  end if;

  if tg_op = 'UPDATE' then
    is_reset := new.solved = 0 and new.rating = 1000 and new.streak = 0 and new.best = 0
                and new.correct = 0 and new.games = 0 and new.game_rating = 100;
    if not is_reset then
      elapsed := extract(epoch from (now() - old.updated_at));

      -- progress only moves forward, and not faster than a person can play
      if new.solved < old.solved or new.games < old.games
         or new.solved - old.solved > 1 + floor(elapsed / 2)          -- at most one answer per 2 s
         or new.games  - old.games  > 1 + floor(elapsed / 60)         -- at most one match per minute
         or abs(new.rating - old.rating) > 28 * (new.solved - old.solved)
         or new.game_rating - old.game_rating > 15 * (new.games - old.games)
         or new.game_rating < old.game_rating                         -- game rating never goes down
      then
        raise exception 'jm_guard: progress too fast' using errcode = 'check_violation';
      end if;

      -- a streak grows by one, and only when a new day's daily was answered
      if new.streak > old.streak and (
           new.streak <> old.streak + 1
           or new.last_daily is null
           or (old.last_daily is not null and new.last_daily <= old.last_daily))
      then
        raise exception 'jm_guard: streak' using errcode = 'check_violation';
      end if;

    end if;

    -- one daily answer per day: the first time posted for a day stays (also across a progress reset),
    -- so answering again can't post a faster time. The rest of the save still goes through.
    if old.today is not null and new.today = old.today and old.today_ms is not null then
      new.today_correct := old.today_correct;
      new.today_ms := old.today_ms;
    end if;
  end if;

  -- today's result only counts on today's (or, around midnight, yesterday's) puzzle
  if new.today is not null and new.today < wib_today - 1 then
    new.today_correct := false;
    new.today_ms := null;
  end if;

  return new;
end $$;

drop trigger if exists players_guard on public.players;
create trigger players_guard before insert or update on public.players
  for each row execute function public.players_guard();

-- ---------------------------------------------------------------- Pro (entitlements)
create table if not exists public.entitlements (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  pro_until  timestamptz not null,
  source     text,                       -- e.g. 'qris:<order id>'
  updated_at timestamptz not null default now()
);
alter table public.entitlements enable row level security;
drop policy if exists "read own entitlement" on public.entitlements;
create policy "read own entitlement" on public.entitlements for select using (auth.uid() = user_id);
-- No insert/update/delete policies on purpose: the browser can't grant itself Pro.
-- Your payment webhook uses the service-role key (which skips RLS), for example:
--   insert into public.entitlements (user_id, pro_until, source)
--   values ('<user uuid>', now() + interval '30 days', 'qris:ORDER123')
--   on conflict (user_id) do update
--     set pro_until = greatest(entitlements.pro_until, now()) + interval '30 days',
--         source = excluded.source, updated_at = now();
