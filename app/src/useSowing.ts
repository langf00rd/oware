import { useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import type { Point } from './boardLayout';
import type { GameState, Seat } from './types';
import { applyMove } from './engine';
import { feedback, preloadFeedback } from './feedback';

type Frame = { pits: number[]; stores: number[] };

const OPPONENT_PAUSE_MS = 1000; // a beat after your seeds land before the other side moves
const STEP_MS = 300; // one seed, every move and every player: long relays take longer, they don't speed up
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Replays each move the way it's played by hand, from the server's step list:
 * lift a house, drop seeds one by one with a click each, lift again when the last
 * seed lands on seeds, and carry every 4 to whoever wins it. Moves that arrive
 * mid-animation queue up behind it.
 */
export function useSowing(
  game: GameState,
  seat: Seat,
  pitAt: (pit: number) => Point,
  storeAt: (player: Seat) => Point,
  /** False until the board is open; moves wait, and the opponent's first move gets its pause after opening. */
  ready: boolean,
  /** The board is closing: stop the move in progress, drop any waiting, and play nothing more. */
  stopped: boolean,
) {
  const [frame, setFrame] = useState<Frame>({ pits: game.pits, stores: game.stores });
  const [handCount, setHandCount] = useState(0);
  const [flyerCount, setFlyerCount] = useState(0);
  const [mover, setMover] = useState<Seat | null>(null); // whose move is being (or about to be) replayed
  const hand = useRef(new Animated.ValueXY()).current; // the seeds being sown
  const flyer = useRef(new Animated.ValueXY()).current; // a captured 4 on its way to a store

  const queue = useRef<GameState[]>([]);
  const shown = useRef(game);
  const running = useRef(false);
  const generation = useRef(0); // bumped on unmount/hot reload so an in-flight replay stops cleanly
  const lastLanded = useRef(0);
  const latest = useRef({ seat, pitAt, storeAt, ready });
  latest.current = { seat, pitAt, storeAt, ready };

  useEffect(() => {
    if (ready) lastLanded.current = Date.now(); // count the opening as the last thing that "landed"
  }, [ready]);

  /** Ends any replay on the spot: no more seeds move and no more sounds play. */
  function halt() {
    generation.current++;
    running.current = false;
    queue.current = [];
    hand.stopAnimation();
    flyer.stopAnimation();
    setHandCount(0);
    setFlyerCount(0);
    setMover(null);
  }

  useEffect(() => () => halt(), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (stopped) halt();
  }, [stopped]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (stopped) return;
    queue.current.push(game);
    if (!running.current) run();
    // run() only reads refs, so it's safe to call from here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);

  async function run() {
    const gen = generation.current;
    const current = () => gen === generation.current;
    running.current = true;
    await preloadFeedback(); // never replay a move before its sounds can play in sync
    while (!latest.current.ready && current()) await wait(100);
    while (queue.current.length && current()) {
      const next = queue.current.shift()!;
      const move = replayable(shown.current, next) ? next.lastMove! : null;
      if (move) {
        setMover(move.player);
        const since = Date.now() - lastLanded.current;
        if (move.player !== latest.current.seat && since < OPPONENT_PAUSE_MS) await wait(OPPONENT_PAUSE_MS - since);
        if (!current()) return;
        await animate(shown.current, next, current);
        lastLanded.current = Date.now();
        if (!current()) return;
      }
      shown.current = next;
      setFrame({ pits: next.pits, stores: next.stores }); // settle on the server's exact board
    }
    if (!current()) return;
    setMover(null);
    running.current = false;
  }

  async function animate(before: GameState, after: GameState, current: () => boolean) {
    const { steps } = after.lastMove!;
    const { pitAt, storeAt } = latest.current;
    const sfx = feedback;
    const pits = [...before.pits];
    const stores = [...before.stores];
    const show = () => setFrame({ pits: [...pits], stores: [...stores] });
    const glide = (value: Animated.ValueXY, to: Point, ms: number) =>
      new Promise<void>((resolve) =>
        Animated.timing(value, { toValue: to, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(
          () => resolve(),
        ),
      );

    let held = 0;
    let drops = 0;

    for (const s of steps) {
      if (!current()) return;
      switch (s.t) {
        case 'lift':
          hand.setValue(pitAt(s.pit));
          pits[s.pit] = 0;
          held = s.n;
          setHandCount(held);
          show();
          await wait(STEP_MS * 0.6);
          break;

        case 'drop':
          await glide(hand, pitAt(s.pit), STEP_MS * 0.6);
          if (!current()) return;
          pits[s.pit]++;
          setHandCount(--held);
          show();
          sfx.drop(drops++);
          await wait(STEP_MS * 0.4);
          break;

        case 'pickup': // last seed landed on seeds: scoop them up and carry on
          await wait(STEP_MS * 0.5);
          if (!current()) return;
          sfx.pickup();
          held += s.n;
          pits[s.pit] = 0;
          setHandCount(held);
          show();
          await wait(STEP_MS * 0.5);
          break;

        case 'capture': // a 4: lift it out and carry it to the winner's store
          sfx.capture();
          flyer.setValue(pitAt(s.pit));
          pits[s.pit] -= s.n;
          setFlyerCount(s.n);
          show();
          await glide(flyer, storeAt(s.by), 420);
          if (!current()) return;
          stores[s.by] += s.n;
          setFlyerCount(0);
          show();
          await wait(120);
          break;

        case 'sweep': // last-8 rule: the remaining seeds go to the same player
          sfx.capture();
          pits.fill(0);
          held = 0;
          setHandCount(0);
          stores[s.by] += s.n;
          show();
          await wait(400);
          break;
      }
    }
    if (current()) setHandCount(0);
  }

  return { pits: frame.pits, stores: frame.stores, hand, handCount, flyer, flyerCount, mover };
}

/**
 * Only animate a move that really leads from the board on screen to the new one: not after a
 * reconnect gap, not a repeat of the board already shown (the server re-sends it when someone
 * starts watching or a player drops and comes back), and not a step backwards in a replay.
 */
function replayable(before: GameState, after: GameState) {
  const move = after.lastMove;
  if (!move || sameBoard(before, after)) return false;
  try {
    return sameBoard(applyMove(before, move.pit), after);
  } catch {
    return false; // not a legal move from this board
  }
}

const sameBoard = (a: GameState, b: GameState) =>
  a.turn === b.turn && a.stores.every((n, i) => n === b.stores[i]) && a.pits.every((n, i) => n === b.pits[i]);
