// All database access. Plain SQL over a standard Postgres connection (DATABASE_URL),
// so moving from Supabase to a self-hosted Postgres is a connection-string change.
import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';
import { MIN_GAMES, REGION_TOP, ratingChanges } from '../shared/rating.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set (see server/.env.example)');

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  ssl: process.env.DATABASE_SSL === 'off' ? false : { rejectUnauthorized: false },
});

const hash = (token) => createHash('sha256').update(token).digest('hex');
const PUBLIC_FIELDS = 'id, name, gender, region, city, avatar, rating, wins, losses, draws';
// What a player sees about themselves (other players never get the email).
// Rank is your national leaderboard position, null until you've played enough rated games to be listed.
const RANK = `case when players.wins + players.losses + players.draws >= ${MIN_GAMES}
  then 1 + (select count(*)::int from players p
            where p.wins + p.losses + p.draws >= ${MIN_GAMES} and p.rating > players.rating)
  end as rank`;
const OWN_FIELDS = `${PUBLIC_FIELDS}, email, email is not null as "hasAccount", ${RANK}`;

/** Signs a phone in: a new random token, stored only as a hash. */
async function newSession(client, playerId) {
  const token = randomBytes(24).toString('hex');
  await client.query('insert into sessions (token_hash, player_id) values ($1, $2)', [hash(token), playerId]);
  return token;
}

/** Which unique field a clash was on: 'name' or 'email'. */
const clashOn = (err) => (err.code !== '23505' ? null : err.constraint === 'players_email_unique' ? 'email' : 'name');

/**
 * Creates a player with an email + password and signs this phone in.
 * Returns { player, token }, or { clash: 'name' | 'email' }.
 */
export async function createPlayer({ name, gender, region, city, avatar, email, passwordHash }) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const { rows } = await client.query(
      `insert into players (name, gender, region, city, avatar, email, password_hash)
       values ($1, $2, $3, $4, $5, $6, $7) returning ${OWN_FIELDS}`,
      [name, gender, region, city, avatar, email, passwordHash],
    );
    const token = await newSession(client, rows[0].id);
    await client.query('commit');
    return { player: rows[0], token };
  } catch (err) {
    await client.query('rollback');
    const clash = clashOn(err);
    if (clash) return { clash };
    throw err;
  } finally {
    client.release();
  }
}

/** The stored password hash for an email, to check a sign-in. */
export async function findLogin(email) {
  const { rows } = await pool.query('select id, password_hash from players where lower(email) = lower($1)', [email]);
  return rows[0];
}

/** Signs a phone in as a player whose password has been checked. */
export async function signIn(playerId) {
  const token = await newSession(pool, playerId);
  const { rows } = await pool.query(`select ${OWN_FIELDS} from players where id = $1`, [playerId]);
  return { player: rows[0], token };
}

/** The player signed in with this token, or undefined. */
export async function findPlayer(token) {
  const { rows } = await pool.query(
    `with s as (update sessions set last_seen_at = now() where token_hash = $1 returning player_id)
     update players set last_seen_at = now() from s where players.id = s.player_id returning ${OWN_FIELDS}`,
    [hash(token)],
  );
  return rows[0];
}

/** Adds an email + password to a player who predates accounts. Returns the player, or { clash }. */
export async function setAccount(playerId, email, passwordHash) {
  try {
    const { rows } = await pool.query(
      `update players set email = $2, password_hash = $3 where id = $1 and email is null returning ${OWN_FIELDS}`,
      [playerId, email, passwordHash],
    );
    return rows[0] ?? { clash: 'already' };
  } catch (err) {
    const clash = clashOn(err);
    if (clash) return { clash };
    throw err;
  }
}

/** Signs this phone out. */
export async function signOut(token) {
  await pool.query('delete from sessions where token_hash = $1', [hash(token)]);
}

/**
 * Saves a finished game and moves both ratings, atomically.
 * Returns [change0, change1].
 */
export async function recordGame({ code, isPublic, players, stores, winner, reason, startedAt, moves }) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    // Lock both rows in a fixed order so two games finishing at once can't deadlock.
    const { rows } = await client.query(
      'select id, rating from players where id = any($1) order by id for update',
      [players],
    );
    const rating = Object.fromEntries(rows.map((r) => [r.id, r.rating]));
    const changes = ratingChanges(rating[players[0]], rating[players[1]], winner);

    for (const [seat, id] of players.entries()) {
      const outcome = winner === null ? 'draws' : winner === seat ? 'wins' : 'losses';
      await client.query(`update players set rating = rating + $2, ${outcome} = ${outcome} + 1 where id = $1`, [
        id,
        changes[seat],
      ]);
    }
    await client.query(
      `insert into games (code, is_public, player0, player1, score0, score1, winner, reason,
                          rating_change0, rating_change1, started_at, moves)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [code, isPublic, players[0], players[1], stores[0], stores[1], winner, reason, changes[0], changes[1], startedAt, moves],
    );
    await client.query('commit');
    return changes;
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}

// A finished game as one of its players sees it: both player cards (as they are now), the score,
// and `seat`, which side the asker was on. Only games the asker played in are ever returned.
const GAME_FIELDS = `g.id::text as id, case when g.player0 = $1 then 0 else 1 end as seat,
  json_build_array(json_build_object('id', a.id, 'name', a.name, 'gender', a.gender, 'region', a.region,
                                     'city', a.city, 'avatar', a.avatar, 'rating', a.rating),
                   json_build_object('id', b.id, 'name', b.name, 'gender', b.gender, 'region', b.region,
                                     'city', b.city, 'avatar', b.avatar, 'rating', b.rating)) as players,
  json_build_array(g.score0, g.score1) as scores, g.winner, g.reason,
  json_build_array(g.rating_change0, g.rating_change1) as "ratingChanges",
  g.ended_at as "endedAt", g.moves is not null as replayable`;
const GAME_FROM = `from games g join players a on a.id = g.player0 join players b on b.id = g.player1`;

/** A player's most recent finished friend games, newest first. */
export async function myGames(playerId, limit = 50) {
  const { rows } = await pool.query(
    `select ${GAME_FIELDS} ${GAME_FROM}
     where g.player0 = $1 or g.player1 = $1
     order by g.ended_at desc limit $2`,
    [playerId, limit],
  );
  return rows;
}

/** One game with its moves, or null if it doesn't exist or the player wasn't in it. */
export async function gameReplay(gameId, playerId) {
  const { rows } = await pool.query(
    `select ${GAME_FIELDS}, g.moves ${GAME_FROM}
     where g.id = $2 and (g.player0 = $1 or g.player1 = $1)`,
    [playerId, gameId],
  );
  return rows[0] ?? null;
}

/** Top players nationally, in a region, or in a city (only players with enough rated games). */
export async function topPlayers({ region, city, limit = 50 }) {
  const { rows } = await pool.query(
    `select ${PUBLIC_FIELDS} from players
     where wins + losses + draws >= $1
       and ($2::text is null or region = $2)
       and ($3::text is null or city = $3)
     order by rating desc, wins desc limit $4`,
    [MIN_GAMES, region ?? null, city ?? null, limit],
  );
  return rows;
}

/** Regions ranked by the average rating of their top players. */
export async function topRegions() {
  const { rows } = await pool.query(
    `select region, round(avg(rating))::int as rating, count(*)::int as players
     from (select region, rating,
                  row_number() over (partition by region order by rating desc) as rank
           from players where wins + losses + draws >= $1) ranked
     where rank <= $2
     group by region
     order by rating desc`,
    [MIN_GAMES, REGION_TOP],
  );
  return rows;
}

/** Touches the heartbeat row; used by the keep-alive job. */
export async function heartbeat() {
  await pool.query('insert into heartbeat (id) values (1) on conflict (id) do update set beat_at = now()');
}

/** Hours since the last heartbeat, without touching it. */
export async function hoursSinceHeartbeat() {
  const { rows } = await pool.query('select extract(epoch from now() - beat_at) / 3600 as hours from heartbeat where id = 1');
  return rows[0] ? Number(rows[0].hours) : Infinity;
}
