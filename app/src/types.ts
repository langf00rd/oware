export type Seat = 0 | 1;
export type Gender = 'm' | 'f';

/** What happened during a move, in order, so it can be replayed seed by seed. */
export type Step =
  | { t: 'lift'; pit: number; n: number }
  | { t: 'drop'; pit: number }
  | { t: 'pickup'; pit: number; n: number }
  | { t: 'capture'; pit: number; by: Seat; n: number }
  | { t: 'sweep'; by: Seat; n: number };

export type GameState = {
  pits: number[];
  stores: [number, number];
  turn: Seat;
  lastMove: { player: Seat; pit: number; steps: Step[] } | null;
  result: { winner: Seat | null; reason: 'score' | 'stalled' | 'forfeit' } | null;
};

/** What a player chooses during onboarding. */
export type ProfileInput = { name: string; gender: Gender; region: string; city: string; avatar: string };

/** A player as everyone else sees them. */
export type PlayerCard = ProfileInput & { id: string; rating: number };
export type Player = PlayerCard & { wins: number; losses: number; draws: number; email: string | null; hasAccount: boolean; rank: number | null };

/** Email + password, for signing up or in. */
export type Credentials = { email: string; password: string };

export type Opponent = 'waiting' | 'connected' | 'away' | 'left';

export type Room = {
  code: string;
  seat: Seat | null; // null when watching
  game: GameState;
  legal: number[];
  opponent: Opponent;
  presence: [Opponent, Opponent]; // each seat's connection, as everyone in the room sees it
  players: [PlayerCard | null, PlayerCard | null];
  spectators: number;
  isPublic: boolean;
  ratings: [number, number] | null; // rating changes once a finished game is recorded
  vsBot: boolean;
};

export type LiveGame = {
  code: string;
  status: 'waiting' | 'playing';
  players: [PlayerCard | null, PlayerCard | null];
  stores: [number, number];
  spectators: number;
};

export type RegionRow = { region: string; rating: number; players: number };

/** A finished friend game, as one of its two players sees it. */
export type PastGame = {
  id: string;
  seat: Seat; // which side you were on
  players: [PlayerCard, PlayerCard];
  scores: [number, number];
  winner: Seat | null; // null: a draw
  reason: NonNullable<GameState['result']>['reason'];
  ratingChanges: [number, number];
  endedAt: string;
  replayable: boolean; // false for games played before replays existed
};

export type ServerMsg =
  | { t: 'welcome'; code: string; seat: Seat; token: string }
  | { t: 'watching'; code: string }
  | {
      t: 'state';
      code: string;
      seat: Seat | null;
      state: GameState;
      legal: number[];
      opponent: Opponent;
      presence?: [Opponent, Opponent]; // missing from servers older than this app
      players: [PlayerCard | null, PlayerCard | null];
      spectators: number;
      isPublic: boolean;
      ratings: [number, number] | null;
    }
  | { t: 'signed-in'; player: Player; token: string }
  | { t: 'signed-out' }
  | { t: 'me'; player: Player }
  | { t: 'auth-failed' }
  | { t: 'games'; games: LiveGame[] }
  | { t: 'leaderboard'; players: Player[] }
  | { t: 'regions'; regions: RegionRow[] }
  | { t: 'my-games'; games: PastGame[] }
  | { t: 'replay'; game: PastGame & { moves: number[] } }
  | { t: 'error'; message: string; field?: string }
  | { t: 'gone'; message: string };

export type ClientMsg =
  | ({ t: 'register' } & ProfileInput & Credentials)
  | ({ t: 'login' } & Credentials)
  | ({ t: 'set-account'; token: string } & Credentials)
  | { t: 'sign-out'; token: string }
  | { t: 'auth'; token: string }
  | { t: 'games' }
  | { t: 'leaderboard'; region?: string; city?: string }
  | { t: 'regions' }
  | { t: 'my-games'; token: string }
  | { t: 'replay'; token: string; id: string }
  | { t: 'create'; isPublic: boolean }
  | { t: 'join'; code: string }
  | { t: 'watch'; code: string }
  | { t: 'resume'; code: string; token: string }
  | { t: 'move'; pit: number }
  | { t: 'rematch' }
  | { t: 'leave' };
