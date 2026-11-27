import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ratingChanges } from './rating.js';
import { REGIONS, isPlace } from './places.js';

test('evenly matched: win is +16, loss is -16', () => {
  assert.deepEqual(ratingChanges(1000, 1000, 0), [16, -16]);
  assert.deepEqual(ratingChanges(1000, 1000, 1), [-16, 16]);
});

test('an upset pays more than an expected win', () => {
  const [upset] = ratingChanges(900, 1100, 0);
  const [expectedWin] = ratingChanges(1100, 900, 0);
  assert.ok(upset > 20 && expectedWin < 12, `${upset} vs ${expectedWin}`);
});

test('a draw pulls ratings together', () => {
  const [weaker, stronger] = ratingChanges(900, 1100, null);
  assert.ok(weaker > 0 && stronger < 0);
});

test('changes always cancel out', () => {
  for (const [a, b, w] of [[1000, 1000, 0], [1234, 987, 1], [800, 1500, null]]) {
    const [c0, c1] = ratingChanges(a, b, w);
    assert.equal(c0 + c1, 0);
  }
});

test('places: 16 regions, and cities are checked against their region', () => {
  assert.equal(Object.keys(REGIONS).length, 16);
  assert.ok(isPlace('Ashanti', 'Kumasi'));
  assert.ok(!isPlace('Ashanti', 'Tamale'));
  assert.ok(!isPlace('Nowhere', 'Kumasi'));
});
