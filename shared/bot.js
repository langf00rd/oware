import { applyMove, legalMoves } from './oware.js';

const WIN = 1000;

// Minimax with alpha-beta pruning. Score = my store minus theirs.
function search(state, depth, me, alpha, beta) {
  if (state.result) {
    const { winner } = state.result;
    return winner === null ? 0 : winner === me ? WIN : -WIN;
  }
  if (depth === 0) return state.stores[me] - state.stores[1 - me];

  const maximizing = state.turn === me;
  let best = maximizing ? -Infinity : Infinity;
  for (const move of legalMoves(state)) {
    const value = search(applyMove(state, move), depth - 1, me, alpha, beta);
    if (maximizing) {
      best = Math.max(best, value);
      alpha = Math.max(alpha, value);
    } else {
      best = Math.min(best, value);
      beta = Math.min(beta, value);
    }
    if (beta <= alpha) break;
  }
  return best;
}

/** Pick a move for whoever's turn it is. Ties are broken randomly so games vary. */
export function bestMove(state, depth = 6) {
  const me = state.turn;
  const moves = legalMoves(state).sort(() => Math.random() - 0.5);
  let best = moves[0];
  let bestValue = -Infinity;
  for (const move of moves) {
    const value = search(applyMove(state, move), depth - 1, me, -Infinity, Infinity);
    if (value > bestValue) {
      bestValue = value;
      best = move;
    }
  }
  return best;
}
