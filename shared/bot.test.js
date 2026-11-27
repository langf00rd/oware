import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, legalMoves, applyMove } from './oware.js';
import { bestMove } from './bot.js';

test('takes the winning capture when it is there', () => {
  // Pit 5's single seed makes pit 6 a 4 (and the last-8 rule hands over the rest); pit 0 does nothing.
  const s = { ...newGame(), pits: [1, 0, 0, 0, 0, 1, 3, 0, 0, 0, 0, 3], stores: [20, 20] };
  assert.equal(bestMove(s), 5);
});

test('always returns a legal move', () => {
  let s = newGame();
  for (let n = 0; n < 60 && !s.result; n++) {
    const move = bestMove(s, 3);
    assert.ok(legalMoves(s).includes(move));
    s = applyMove(s, move);
  }
});

test('beats random play', () => {
  // Draws (24–24) are common in Anenam, so count wins over a decent sample, from both seats.
  let wins = 0;
  const games = 40;
  for (let game = 0; game < games; game++) {
    const botSeat = game % 2;
    let s = newGame();
    while (!s.result) {
      const moves = legalMoves(s);
      s = applyMove(s, s.turn === botSeat ? bestMove(s) : moves[Math.floor(Math.random() * moves.length)]);
    }
    if (s.result.winner === botSeat) wins++;
  }
  assert.ok(wins >= 32, `bot won only ${wins}/${games}`);
});

test('thinks fast enough at full depth', () => {
  const start = performance.now();
  bestMove(newGame());
  assert.ok(performance.now() - start < 500);
});
