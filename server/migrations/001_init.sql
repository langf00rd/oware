-- Plain PostgreSQL (13+): no extensions and nothing Supabase-specific, so the same file
-- runs unchanged on Supabase today and on a self-hosted Postgres later.

create table players (
  id           uuid primary key default gen_random_uuid(),
  token_hash   text not null,                         -- sha256 of the secret the phone keeps
  name         text not null check (length(name) between 2 and 20),
  gender       text not null check (gender in ('m', 'f')),
  region       text not null,
  city         text not null,
  avatar       text not null,                         -- seed for the generated avatar
  rating       integer not null default 1000,
  wins         integer not null default 0,
  losses       integer not null default 0,
  draws        integer not null default 0,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

-- Names are unique regardless of capitals, so nobody can pose as someone else on the board.
create unique index players_name_unique on players (lower(name));
create index players_rating on players (rating desc);
create index players_region_rating on players (region, rating desc);

-- One row per finished rated game: the record the leaderboard is built from.
create table games (
  id             bigint generated always as identity primary key,
  code           text not null,
  is_public      boolean not null,
  player0        uuid not null references players (id),
  player1        uuid not null references players (id),
  score0         integer not null,
  score1         integer not null,
  winner         smallint check (winner in (0, 1)),   -- null means a draw
  reason         text not null,                       -- score, stalled or forfeit
  rating_change0 integer not null,
  rating_change1 integer not null,
  started_at     timestamptz not null,
  ended_at       timestamptz not null default now()
);

create index games_ended_at on games (ended_at desc);
create index games_player0 on games (player0);
create index games_player1 on games (player1);

-- Touched by the keep-alive job so a free Supabase project never looks idle.
create table heartbeat (
  id      smallint primary key default 1 check (id = 1),
  beat_at timestamptz not null default now()
);

-- Only the game server (the table owner) reads and writes these tables. Row-level security
-- with no policies shuts out everyone else, including Supabase's auto-generated web API.
-- Plain Postgres, so it's harmless after moving to a self-hosted database.
alter table players enable row level security;
alter table games enable row level security;
alter table heartbeat enable row level security;
alter table schema_migrations enable row level security;
