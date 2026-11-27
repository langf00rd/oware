import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, legalMoves, applyMove } from './oware.js';

/** Builds a state; fills the stores so the total is always 48. */
const board = (pits, extra = {}) => {
  const onBoard = pits.reduce((a, b) => a + b, 0);
  const rest = 48 - onBoard;
  return { ...newGame(), pits, stores: [Math.floor(rest / 2), Math.ceil(rest / 2)], ...extra };
};
const kinds = (s) => s.lastMove.steps.map((x) => x.t).join(',');

test('opening: any of your six houses', () => {
  assert.deepEqual(legalMoves(newGame()), [0, 1, 2, 3, 4, 5]);
});

test('turn ends when the last seed lands in an empty house', () => {
  const s = applyMove(board([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]), 0);
  assert.deepEqual(s.pits.slice(0, 2), [0, 1]);
  assert.equal(s.turn, 1);
  assert.equal(kinds(s), 'lift,drop');
});

test('last seed on seeds: lift them and keep sowing', () => {
  // 2 from pit 0: pit 1 (empty→1), pit 2 (1→2, last) → lift 2 → pits 3, 4 (empty) → stop.
  const s = applyMove(board([2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 2]), 0);
  assert.deepEqual(s.pits.slice(0, 6), [0, 1, 0, 1, 1, 0]);
  assert.equal(kinds(s), 'lift,drop,drop,pickup,drop,drop');
  assert.deepEqual(s.lastMove.steps[3], { t: 'pickup', pit: 2, n: 2 });
});

test('the starting house is not skipped on a long lap', () => {
  const s = applyMove(board([12, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1]), 0);
  const drops = s.lastMove.steps.filter((x) => x.t === 'drop').map((x) => x.pit);
  assert.equal(drops[11], 0); // 12th seed goes back into the starting house
});

test('your last seed making 4 is yours, and ends the turn', () => {
  const s = applyMove(board([1, 3, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5]), 0);
  assert.equal(s.pits[1], 0);
  assert.equal(s.stores[0] - board([1, 3, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5]).stores[0], 4);
  assert.equal(s.turn, 1);
  assert.equal(kinds(s), 'lift,drop,capture');
});

test('a 4 made mid-sowing goes to the owner of that house', () => {
  // Player 0 sows 2 from pit 5: pit 6 (3→4, one still in hand) → player 1 takes it.
  const before = board([0, 0, 0, 0, 2, 2, 3, 0, 1, 1, 1, 1]);
  const s = applyMove(before, 5);
  assert.equal(s.stores[1] - before.stores[1], 4);
  assert.equal(s.stores[0], before.stores[0]);
  assert.deepEqual(s.lastMove.steps[2], { t: 'capture', pit: 6, by: 1, n: 4 });
});

test('last 8: capturing the next 4 takes the final 4 too', () => {
  const s = applyMove(board([1, 3, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0], { stores: [20, 20] }), 0);
  assert.deepEqual(s.stores, [28, 20]);
  assert.deepEqual(s.result, { winner: 0, reason: 'score' });
  assert.deepEqual(s.lastMove.steps.at(-1), { t: 'sweep', by: 0, n: 4 });
});

test('24–24 is a draw', () => {
  const s = applyMove(board([1, 3, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0], { stores: [16, 24] }), 0);
  assert.deepEqual(s.stores, [24, 24]);
  assert.deepEqual(s.result, { winner: null, reason: 'score' });
});

test('if the other side is empty, the turn comes back to you', () => {
  const s = applyMove(board([1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0]), 0);
  assert.equal(s.turn, 0);
});

test('rejects illegal moves', () => {
  assert.throws(() => applyMove(newGame(), 6));
  assert.throws(() => applyMove(board([0, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4]), 0));
});

test('replaying the steps reproduces the board', () => {
  let s = newGame();
  for (let n = 0; n < 40 && !s.result; n++) {
    const pits = [...s.pits];
    const stores = [...s.stores];
    const moves = legalMoves(s);
    s = applyMove(s, moves[Math.floor(Math.random() * moves.length)]);
    let hand = 0;
    for (const step of s.lastMove.steps) {
      if (step.t === 'lift' || step.t === 'pickup') { hand += step.n; pits[step.pit] = 0; }
      if (step.t === 'drop') { pits[step.pit]++; hand--; }
      if (step.t === 'capture') { pits[step.pit] -= 4; stores[step.by] += 4; }
      if (step.t === 'sweep') { pits.fill(0); hand = 0; stores[step.by] += step.n; }
    }
    if (!s.result || s.result.reason === 'score') {
      assert.deepEqual(pits, s.pits);
      assert.deepEqual(stores, s.stores);
    }
  }
});

test('seed count is conserved and random games finish', () => {
  for (let game = 0; game < 50; game++) {
    let s = newGame();
    for (let n = 0; n < 2000 && !s.result; n++) {
      const moves = legalMoves(s);
      s = applyMove(s, moves[Math.floor(Math.random() * moves.length)]);
      assert.equal(s.pits.reduce((a, b) => a + b, 0) + s.stores[0] + s.stores[1], 48);
    }
    assert.ok(s.result, 'random game should finish');
  }
});
