// Geometry for the upright board, in units of one house diameter (d).
// Your houses run up the right column, the opponent's run down the left,
// so sowing goes counter-clockwise. Each player's store sits at their end.

const U = { margin: 0.5, colGap: 0.2, rowGap: 0.1, store: 0.85, storeGap: 0.2, pad: 0.22 };
const UNITS_W = 2 * U.margin + 2 + U.colGap;
const UNITS_H = 2 * U.pad + 2 * U.store + 2 * U.storeGap + 6 + 5 * U.rowGap;

export type Point = { x: number; y: number };
export type Seed = Point & { rx: number; ry: number; variant: number };

export function boardGeometry(availW: number, availH: number) {
  const d = Math.min(availW / UNITS_W, availH / UNITS_H);
  const width = d * UNITS_W;
  const height = d * UNITS_H;
  const left = d * (U.margin + 0.5);
  const right = d * (U.margin + 1.5 + U.colGap);
  const rowY = (k: number) => d * (U.pad + U.store + U.storeGap + 0.5 + k * (1 + U.rowGap));
  const storeY = d * (U.pad + U.store / 2);

  return {
    d,
    width,
    height,
    pitR: d * 0.46,
    /** Column of 6 houses from the top: opponent's (left) or yours (right). */
    leftColumn: [0, 1, 2, 3, 4, 5].map((k) => ({ x: left, y: rowY(k) })),
    rightColumn: [5, 4, 3, 2, 1, 0].map((k) => ({ x: right, y: rowY(k) })),
    labelX: { left: (d * U.margin) / 2, right: width - (d * U.margin) / 2 },
    store: {
      rx: (right - left) / 2 + d * 0.45,
      ry: (d * U.store) / 2,
      top: { x: width / 2, y: storeY },
      bottom: { x: width / 2, y: height - storeY },
    },
  };
}

export type BoardGeometry = ReturnType<typeof boardGeometry>;

// Small deterministic RNG so a pile looks the same on every render.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GOLDEN_ANGLE = 2.39996;

/** Lay out `n` seeds as a natural-looking pile inside an ellipse. */
export function seedPile(n: number, center: Point, rx: number, ry: number, size: number, key: number): Seed[] {
  if (n <= 0) return [];
  const s = Math.min(size, Math.sqrt((rx * ry * 0.5) / n));
  const spread = Math.min(1, (s * Math.sqrt(n) * 1.3) / (rx - s)); // few seeds cluster in the middle
  const rand = rng(key * 7919 + n);
  const twist = rand() * Math.PI * 2;

  return Array.from({ length: n }, (_, k) => {
    const r = Math.sqrt((k + 0.5) / n) * spread;
    const a = k * GOLDEN_ANGLE + twist;
    const jitter = () => (rand() - 0.5) * s * 0.5;
    const oval = 0.82 + rand() * 0.15;
    const flip = rand() > 0.5;
    return {
      x: center.x + Math.cos(a) * r * (rx - s) + jitter(),
      y: center.y + Math.sin(a) * r * (ry - s) + jitter(),
      rx: flip ? s : s * oval,
      ry: flip ? s * oval : s,
      variant: Math.floor(rand() * 3),
    };
  });
}
