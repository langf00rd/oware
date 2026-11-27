import { randomBytes, randomInt } from 'node:crypto';
import { createServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { newGame, legalMoves, applyMove } from '../shared/oware.js';
import { isPlace } from '../shared/places.js';
import * as db from './db.js';
import { hashPassword, verifyPassword } from './passwords.js';

const PORT = Number(process.env.PORT) || 8080;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1 to avoid mix-ups
const ROOM_TTL_MS = 30 * 60 * 1000;
const LOGIN_TRIES = 10; // wrong passwords allowed per email…
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // …in this window

/** email -> { failures, since }: slows down password guessing. */
const loginFailures = new Map();

/**
 * code -> {
 *   state, moves, starter, isPublic, startedAt, recorded, ratings,  // moves: houses played this match
 *   seats: [{ token, ws, player, left }, ...],  // player = public profile from the database
 *   spectators: Set<ws>, idleSince
 * }
 */
const rooms = new Map();

function makeCode() {
  let code;
  do {
    code = Array.from({ length: 5 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
  } while (rooms.has(code));
  return code;
}

const makeToken = () => randomBytes(16).toString('hex');
const send = (ws, msg) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg));
/** Sends an error; `field` (when given) says which input it's about, so the app can point at it. */
const fail = (ws, message, field) => send(ws, { t: 'error', message, ...(field && { field }) });

const card = (p) => p && { id: p.id, name: p.name, gender: p.gender, region: p.region, city: p.city, avatar: p.avatar, rating: p.rating };

function opponentStatus(seat) {
  if (!seat.token) return 'waiting';
  if (seat.left) return 'left';
  return seat.ws ? 'connected' : 'away';
}

/** What one viewer sees: a player (seat 0/1) or a spectator (seat null). */
function view(room, code, seat) {
  const ready = room.seats.every((s) => s.token);
  return {
    t: 'state',
    code,
    seat,
    state: room.state,
    legal: seat !== null && ready && room.state.turn === seat ? legalMoves(room.state) : [],
    opponent: seat === null ? 'connected' : opponentStatus(room.seats[1 - seat]),
    presence: room.seats.map(opponentStatus), // each player's connection, so everyone (spectators too) can be told
    players: room.seats.map((s) => card(s.player)),
    spectators: room.spectators.size,
    isPublic: room.isPublic,
    ratings: room.ratings, // rating changes once a finished game has been recorded
  };
}

function broadcast(room, code) {
  room.seats.forEach((s, i) => send(s.ws, view(room, code, i)));
  for (const ws of room.spectators) send(ws, view(room, code, null));
}

function attach(ws, code, seatIndex) {
  const room = rooms.get(code);
  const seat = room.seats[seatIndex];
  if (seat.ws && seat.ws !== ws) seat.ws.close(4000, 'Replaced by a newer connection');
  seat.ws = ws;
  ws.code = code;
  ws.seat = seatIndex;
  room.idleSince = null;
  send(ws, { t: 'welcome', code, seat: seatIndex, token: seat.token });
  broadcast(room, code);
}

/** Saves a finished game between two players and moves their ratings, then tells everyone. */
async function record(room, code) {
  const [a, b] = room.seats.map((s) => s.player);
  if (room.recorded || !a || !b) return;
  room.recorded = true;
  const { state } = room;
  try {
    room.ratings = await db.recordGame({
      code,
      isPublic: room.isPublic,
      players: [a.id, b.id],
      stores: state.stores,
      winner: state.result.winner,
      reason: state.result.reason,
      startedAt: room.startedAt,
      moves: room.moves,
    });
    a.rating += room.ratings[0];
    b.rating += room.ratings[1];
    if (rooms.get(code) === room) broadcast(room, code);
  } catch (err) {
    console.error('could not record game', code, err.message);
  }
}

function cleanProfile({ name, gender, region, city, avatar } = {}) {
  const clean = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (!/^[\p{L}\p{N} ._-]{2,20}$/u.test(clean)) return { error: 'Names are 2–20 letters, numbers, spaces, dots or dashes.', field: 'name' };
  if (gender !== 'm' && gender !== 'f') return { error: 'Pick male or female.', field: 'gender' };
  if (!isPlace(region, city)) return { error: 'Pick your region and city.', field: 'region' };
  if (typeof avatar !== 'string' || !avatar || avatar.length > 40) return { error: 'Pick an avatar.', field: 'avatar' };
  return { profile: { name: clean, gender, region, city, avatar } };
}

function cleanAccount({ email, password } = {}) {
  const address = String(email ?? '').trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address) || address.length > 254) return { error: 'Enter a valid email address.', field: 'email' };
  if (typeof password !== 'string' || password.length < 8) return { error: 'Passwords need at least 8 characters.', field: 'password' };
  if (password.length > 200) return { error: 'That password is too long.', field: 'password' };
  return { email: address, password };
}

const CLASH = {
  name: 'That name is taken. Try another.',
  email: 'An account with that email already exists. Sign in instead.',
  already: 'This account already has an email.',
};

/** The player behind this connection: already signed in on it, or by the token in the message. */
async function signedIn(ws, { token }) {
  return ws.player ?? (typeof token === 'string' ? await db.findPlayer(token) : null);
}

const handlers = {
  // --- accounts --------------------------------------------------------------
  async register(ws, msg) {
    const { profile, error, field } = cleanProfile(msg);
    if (error) return fail(ws, error, field);
    const account = cleanAccount(msg);
    if (account.error) return fail(ws, account.error, account.field);
    const created = await db.createPlayer({ ...profile, email: account.email, passwordHash: await hashPassword(account.password) });
    if (created.clash) return fail(ws, CLASH[created.clash], created.clash);
    ws.player = created.player;
    send(ws, { t: 'signed-in', player: created.player, token: created.token });
  },

  async login(ws, { email, password }) {
    const key = String(email ?? '').trim().toLowerCase();
    const now = Date.now();
    const tries = loginFailures.get(key);
    if (tries && now - tries.since < LOGIN_WINDOW_MS && tries.failures >= LOGIN_TRIES) {
      return fail(ws, 'Too many wrong passwords. Try again in 15 minutes.');
    }
    const login = key && typeof password === 'string' ? await db.findLogin(key) : null;
    if (!login || !(await verifyPassword(password, login.password_hash))) {
      const fresh = !tries || now - tries.since >= LOGIN_WINDOW_MS;
      loginFailures.set(key, { failures: fresh ? 1 : tries.failures + 1, since: fresh ? now : tries.since });
      return fail(ws, 'Wrong email or password.'); // never say which, so emails can't be probed
    }
    loginFailures.delete(key);
    const { player, token } = await db.signIn(login.id);
    ws.player = player;
    send(ws, { t: 'signed-in', player, token });
  },

  async auth(ws, { token }) {
    // A database error must not look like "unknown token": that would sign the phone out.
    // Let it throw, so the client gets a retryable error and keeps its session.
    const player = typeof token === 'string' ? await db.findPlayer(token) : null;
    if (!player) return send(ws, { t: 'auth-failed' });
    ws.player = player;
    send(ws, { t: 'me', player });
  },

  /** For players created before accounts existed: add an email + password. */
  async 'set-account'(ws, msg) {
    const player = await signedIn(ws, msg);
    if (!player) return fail(ws, 'Sign in first.');
    const account = cleanAccount(msg);
    if (account.error) return fail(ws, account.error, account.field);
    const result = await db.setAccount(player.id, account.email, await hashPassword(account.password));
    if (result.clash) return fail(ws, CLASH[result.clash], result.clash);
    ws.player = result;
    send(ws, { t: 'me', player: result });
  },

  async 'sign-out'(ws, { token }) {
    if (typeof token === 'string') await db.signOut(token);
    send(ws, { t: 'signed-out' });
  },

  // --- lists -----------------------------------------------------------------
  games(ws) {
    const list = [...rooms.entries()]
      .filter(([, r]) => r.isPublic && !r.state.result && r.seats[0].ws && !r.seats.some((s) => s.left))
      .map(([code, r]) => ({
        code,
        status: r.seats[1].token ? 'playing' : 'waiting',
        players: r.seats.map((s) => card(s.player)),
        stores: r.state.stores,
        spectators: r.spectators.size,
      }));
    send(ws, { t: 'games', games: list });
  },

  async leaderboard(ws, { region, city }) {
    send(ws, { t: 'leaderboard', players: await db.topPlayers({ region, city }) });
  },

  async regions(ws) {
    send(ws, { t: 'regions', regions: await db.topRegions() });
  },

  // --- replays (only games you played in) --------------------------------------
  async 'my-games'(ws, msg) {
    const player = await signedIn(ws, msg);
    if (!player) return fail(ws, 'Sign in first.');
    send(ws, { t: 'my-games', games: await db.myGames(player.id) });
  },

  async replay(ws, msg) {
    const player = await signedIn(ws, msg);
    if (!player) return fail(ws, 'Sign in first.');
    const id = String(msg.id ?? '');
    const game = /^\d{1,18}$/.test(id) ? await db.gameReplay(id, player.id) : null;
    if (!game?.moves) return fail(ws, "That game can't be replayed.");
    send(ws, { t: 'replay', game });
  },

  // --- games -----------------------------------------------------------------
  create(ws, { isPublic }) {
    if (!ws.player) return fail(ws, 'Set up your profile first.');
    const code = makeCode();
    rooms.set(code, {
      state: newGame(),
      moves: [],
      starter: 0,
      isPublic: Boolean(isPublic),
      startedAt: new Date(),
      recorded: false,
      ratings: null,
      seats: [
        { token: makeToken(), ws: null, player: ws.player },
        { token: null, ws: null, player: null },
      ],
      spectators: new Set(),
      idleSince: null,
    });
    attach(ws, code, 0);
  },

  join(ws, { code }) {
    if (!ws.player) return fail(ws, 'Set up your profile first.');
    const key = String(code ?? '').trim().toUpperCase();
    const room = rooms.get(key);
    if (!room) return fail(ws, 'No game with that code.');
    // The code is also a re-invite: a player who dropped out (lost signal, closed the app) gets
    // their own seat back. Nobody else can take it.
    const mine = room.seats.findIndex((s) => s.token && s.player?.id === ws.player.id);
    if (mine >= 0) {
      if (room.seats[mine].left) return fail(ws, 'You left that game, so it has ended.');
      if (!room.seats[1].token) return fail(ws, "That's your own game. Share the code with a friend.");
      return attach(ws, key, mine);
    }
    if (room.seats[1].token) return fail(ws, 'That game is already full. You can watch it instead.');
    room.seats[1] = { token: makeToken(), ws: null, player: ws.player };
    room.startedAt = new Date();
    attach(ws, key, 1);
  },

  watch(ws, { code }) {
    const key = String(code ?? '').trim().toUpperCase();
    const room = rooms.get(key);
    if (!room) return fail(ws, 'No game with that code.');
    room.spectators.add(ws);
    ws.code = key;
    ws.seat = null;
    send(ws, { t: 'watching', code: key });
    broadcast(room, key); // players see the spectator count go up
  },

  resume(ws, { code, token }) {
    const room = rooms.get(code);
    const seat = room?.seats.findIndex((s) => s.token && s.token === token && !s.left);
    if (seat === undefined || seat < 0) return send(ws, { t: 'gone', message: 'That game has ended.' });
    attach(ws, code, seat);
  },

  move(ws, { pit }) {
    const room = rooms.get(ws.code);
    if (!room || ws.seat === null || room.state.turn !== ws.seat || !room.seats[1].token) return;
    try {
      room.state = applyMove(room.state, pit);
    } catch {
      return fail(ws, 'That move is not allowed.');
    }
    room.moves.push(pit);
    broadcast(room, ws.code);
    if (room.state.result) record(room, ws.code);
  },

  rematch(ws) {
    const room = rooms.get(ws.code);
    if (!room?.state.result || ws.seat === null) return;
    room.starter = 1 - room.starter; // take turns going first
    room.state = { ...newGame(), turn: room.starter };
    room.moves = [];
    room.startedAt = new Date();
    room.recorded = false;
    room.ratings = null;
    broadcast(room, ws.code);
  },

  leave(ws) {
    const room = rooms.get(ws.code);
    if (!room) return;
    const code = ws.code;
    ws.code = null;
    if (ws.seat === null) {
      room.spectators.delete(ws);
      return broadcast(room, code);
    }
    const seat = room.seats[ws.seat];
    seat.ws = null;
    seat.left = true;
    // Walking out of a live rated game is a forfeit, so nobody can dodge a loss.
    if (!room.state.result && room.seats[1].token && !room.seats[1 - ws.seat].left) {
      room.state = { ...room.state, result: { winner: 1 - ws.seat, reason: 'forfeit' } };
      record(room, code);
    }
    if (room.seats.every((s) => !s.ws)) rooms.delete(code);
    else broadcast(room, code);
  },
};

// Plain web requests get a short "ok" (hosting providers check this to know the server is alive);
// the app's WebSocket connections are upgraded on the same port.
const http = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/plain' });
  res.end('oware server ok');
});
const wss = new WebSocketServer({ server: http });
http.listen(PORT);

wss.on('connection', (ws) => {
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));

  // Handle this connection's messages one at a time, in the order they arrived. Some handlers wait
  // on the database (e.g. "auth"), and the next message ("create") depends on them having finished.
  let queue = Promise.resolve();
  ws.on('message', (raw) => {
    queue = queue.then(async () => {
      let msg;
      try {
        msg = JSON.parse(raw);
        await handlers[msg?.t]?.(ws, msg);
      } catch (err) {
        console.error('message failed:', msg?.t, err.message); // one bad message must not kill every game
        fail(ws, 'Something went wrong. Try again.');
      }
    });
  });

  ws.on('close', () => {
    const room = rooms.get(ws.code);
    if (!room) return;
    if (ws.seat === null) {
      room.spectators.delete(ws);
      return broadcast(room, ws.code);
    }
    if (room.seats[ws.seat].ws !== ws) return;
    room.seats[ws.seat].ws = null;
    if (room.seats.every((s) => !s.ws)) room.idleSince = Date.now();
    broadcast(room, ws.code);
  });
});

// Drop dead sockets (phones that lost signal) and forget abandoned games.
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) ws.terminate();
    else {
      ws.alive = false;
      ws.ping();
    }
  }
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (room.idleSince && now - room.idleSince > ROOM_TTL_MS) rooms.delete(code);
  }
}, 30_000);

console.log(`Oware server listening on port ${PORT}`);
