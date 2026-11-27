// Player ranking: a plain chess-style (Elo) rating.
// - Everyone starts at 1000.
// - After a rated game the winner takes points from the loser. Beating someone
//   stronger pays more than beating someone weaker; a draw pulls both ratings together.
// - You appear on leaderboards after a few rated games, so one lucky win can't top them.
// - Regions are ranked by the average rating of their top players, so a region
//   isn't punished for having lots of casual players.

export const START_RATING = 1000;
export const K = 32; // how far one game can move a rating
export const MIN_GAMES = 5; // rated games needed to appear on leaderboards
export const REGION_TOP = 10; // players per region that count towards its rating

/** Chance (0–1) that a player rated `a` beats one rated `b`. */
export const expected = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));

/**
 * Rating changes for both players. `winner` is 0, 1 or null for a draw.
 * Returns [change0, change1]; they always add up to zero.
 */
export function ratingChanges(rating0, rating1, winner) {
  const score0 = winner === null ? 0.5 : winner === 0 ? 1 : 0;
  const change0 = Math.round(K * (score0 - expected(rating0, rating1)));
  return [change0, -change0];
}
