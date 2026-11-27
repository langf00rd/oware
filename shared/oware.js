// Oware (Anenam / Anan-Anan rules). Pits 0-5 belong to player 0, pits 6-11 to player 1.
// Sowing runs in increasing index order, which is counter-clockwise on the board.
//
// - Lift every seed from one of your houses and drop them one by one, house to house.
// - If your last seed lands in a house that already had seeds, lift them all and keep sowing.
//   Your turn ends when your last seed lands in an empty house.
// - Any house that reaches 4 is captured: by its owner if it happens mid-sowing,
//   by you if it's your last seed (which also ends your turn).
// - When only 8 seeds are left, whoever captures the next 4 takes the last 4 too.
// - Most seeds wins; 24–24 is a draw.

export const PITS = 12;
export const WIN_SCORE = 25;
export const MAX_MOVES_WITHOUT_CAPTURE = 100;
const MAX_DROPS = 2000; // relay sowing can, very rarely, cycle forever; stop it there

const ownerOf = (pit) => (pit < 6 ? 0 : 1);
const sideOf = (player) => (player === 0 ? [0, 1, 2, 3, 4, 5] : [6, 7, 8, 9, 10, 11]);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const seedsOn = (pits, player) => sum(sideOf(player).map((i) => pits[i]));

export function newGame() {
  return {
    pits: Array(PITS).fill(4),
    stores: [0, 0],
    turn: 0,
    quietMoves: 0,
    lastMove: null,
    result: null, // null while playing, then { winner: 0 | 1 | null, reason }
  };
}

export function legalMoves(state) {
  if (state.result) return [];
  return sideOf(state.turn).filter((i) => state.pits[i] > 0);
}

/**
 * Sows from `from`, relaying and capturing as it goes. Returns the new board plus
 * `steps`, an exact record of what happened so the app can replay it seed by seed:
 *   { t: 'lift', pit, n }   pick up n seeds to start
 *   { t: 'drop', pit }      drop one seed
 *   { t: 'pickup', pit, n } last seed landed on seeds: lift them and keep going
 *   { t: 'capture', pit, by, n } a house hit 4 and player `by` took it
 *   { t: 'sweep', by, n }   last-8 rule: `by` also takes everything left
 */
function sow(state, from) {
  const player = state.turn;
  const pits = [...state.pits];
  const stores = [...state.stores];
  let hand = pits[from];
  pits[from] = 0;
  const steps = [{ t: 'lift', pit: from, n: hand }];
  let pos = from;

  for (let drops = 0; hand > 0 && drops < MAX_DROPS; drops++) {
    pos = (pos + 1) % PITS;
    pits[pos]++;
    hand--;
    steps.push({ t: 'drop', pit: pos });

    if (pits[pos] === 4) {
      const by = hand === 0 ? player : ownerOf(pos);
      pits[pos] = 0;
      stores[by] += 4;
      steps.push({ t: 'capture', pit: pos, by, n: 4 });
      const left = sum(pits) + hand;
      if (left === 4) {
        // There were 8; this capture takes the last 4 as well.
        pits.fill(0);
        hand = 0;
        stores[by] += left;
        steps.push({ t: 'sweep', by, n: left });
      }
      continue;
    }

    if (hand === 0 && pits[pos] > 1) {
      hand = pits[pos];
      pits[pos] = 0;
      steps.push({ t: 'pickup', pit: pos, n: hand });
    }
  }
  pits[pos] += hand; // only non-zero if the drop limit was hit
  return { pits, stores, steps };
}

function winnerOf(stores) {
  return stores[0] === stores[1] ? null : stores[0] > stores[1] ? 0 : 1;
}

function finish(state, reason) {
  // Seeds left on the board go to whoever has them on their side.
  const stores = [state.stores[0] + seedsOn(state.pits, 0), state.stores[1] + seedsOn(state.pits, 1)];
  return { ...state, pits: Array(PITS).fill(0), stores, result: { winner: winnerOf(stores), reason } };
}

export function applyMove(state, pit) {
  if (!legalMoves(state).includes(pit)) throw new Error('Illegal move');

  const player = state.turn;
  const { pits, stores, steps } = sow(state, pit);
  const captured = sum(stores) > sum(state.stores);

  let next = {
    ...state,
    pits,
    stores,
    turn: 1 - player,
    quietMoves: captured ? 0 : state.quietMoves + 1,
    lastMove: { player, pit, steps },
  };

  if (sum(pits) === 0 || stores.some((s) => s >= WIN_SCORE)) {
    return { ...next, result: { winner: winnerOf(stores), reason: 'score' } };
  }
  // A player with an empty side can't move, so the turn comes straight back.
  if (seedsOn(pits, next.turn) === 0) next = { ...next, turn: player };
  if (next.quietMoves >= MAX_MOVES_WITHOUT_CAPTURE) return finish(next, 'stalled');
  return next;
}
