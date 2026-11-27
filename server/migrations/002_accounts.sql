-- Email + password accounts, and one session per signed-in phone. Plain PostgreSQL.

-- A phone stays signed in with a random token; only its hash is stored. One player can
-- be signed in on several phones, and signing out removes just that phone's session.
create table sessions (
  token_hash   text primary key,
  player_id    uuid not null references players (id) on delete cascade,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index sessions_player on sessions (player_id);
alter table sessions enable row level security;

-- Existing phones keep working: their tokens become sessions.
insert into sessions (token_hash, player_id) select token_hash, id from players;
alter table players drop column token_hash;

-- Email + password. Null only for players created before accounts existed;
-- the app asks those players to add them.
alter table players add column email text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');
alter table players add column password_hash text;    -- "scrypt:N:r:p:salt:hash", see server/passwords.js
create unique index players_email_unique on players (lower(email));
