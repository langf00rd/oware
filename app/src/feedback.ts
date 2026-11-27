import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

// Real mancala pieces dropped into a wooden board ("Mancala sounds" by jaybatzner, CC BY 4.0),
// cut by scripts/cut-sounds.py. Several drops so a long relay never sounds like a loop.
// Each drop starts with 50 ms of silence: Android swallows the first few tens of milliseconds
// of a sound it restarts, and a drop's click lives right at its start.
const DROPS = [
  require('../assets/sounds/drop1.wav'),
  require('../assets/sounds/drop2.wav'),
  require('../assets/sounds/drop3.wav'),
  require('../assets/sounds/drop4.wav'),
  require('../assets/sounds/drop5.wav'),
  require('../assets/sounds/drop6.wav'),
  require('../assets/sounds/drop7.wav'),
  require('../assets/sounds/drop8.wav'),
];
const PICKUP = require('../assets/sounds/pickup.wav');
const CAPTURE = require('../assets/sounds/capture.wav');
const TURN = require('../assets/sounds/turn.wav'); // a soft two-note chime, made by hand (E5 then B5)

const LOAD_TIMEOUT_MS = 3000;
const WARM_UP_MS = 300;

type Bank = { drops: AudioPlayer[]; pickup: AudioPlayer; capture: AudioPlayer; turn: AudioPlayer };
let bank: Bank | null = null;
let ready: Promise<void> | null = null;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Loads every sound once for the life of the app and plays each one silently, so the
 * very first real drop sounds the instant the seed lands instead of arriving late.
 * Safe to call repeatedly; everyone awaits the same promise.
 */
export function preloadFeedback(): Promise<void> {
  if (ready) return ready;
  const drops = DROPS.map((source) => createAudioPlayer(source));
  bank = { drops, pickup: createAudioPlayer(PICKUP), capture: createAudioPlayer(CAPTURE), turn: createAudioPlayer(TURN) };
  const all = [...drops, bank.pickup, bank.capture, bank.turn];

  // Rewind each sound the moment it finishes, so the next play() starts with no seek.
  // Pause first: on Android a finished player is still set to play, so rewinding alone replays it forever.
  for (const player of all) {
    player.addListener('playbackStatusUpdate', (status) => {
      if (!status.didJustFinish) return;
      player.pause();
      player.seekTo(0).catch(() => {});
    });
  }

  ready = (async () => {
    const deadline = Date.now() + LOAD_TIMEOUT_MS;
    while (all.some((p) => !p.isLoaded) && Date.now() < deadline) await wait(50);
    for (const p of all) {
      p.volume = 0;
      p.play();
    }
    await wait(WARM_UP_MS);
    await Promise.all(
      all.map(async (p) => {
        p.pause();
        await p.seekTo(0).catch(() => {});
        p.volume = 1;
      }),
    );
  })();
  return ready;
}

let muted = false;

/** Silences every sound (vibration stays on). */
export function setMuted(value: boolean) {
  muted = value;
}

function play(player: AudioPlayer | undefined) {
  if (muted) return;
  try {
    player?.play();
  } catch {
    // A sound failing must never stop the game.
  }
}

const buzz = (vibrate: () => Promise<void>) => {
  vibrate().catch(() => {}); // some devices have no motor
};

/** Sound and vibration for every physical moment. Vibration goes first: it never waits on audio. */
export const feedback = {
  /** One seed lands: the lightest tick and a click. */
  drop(k: number) {
    buzz(Haptics.selectionAsync);
    play(bank?.drops[(k * 5) % DROPS.length]); // step through the variations out of order
  },
  /** Last seed landed on seeds: scoop them up. */
  pickup() {
    buzz(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    play(bank?.pickup);
  },
  /** A 4 is taken. */
  capture() {
    buzz(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    play(bank?.capture);
  },
  /** The other side has finished: your move. Sound only, so it never nags through the phone's motor. */
  yourTurn: () => play(bank?.turn),
  tap: () => buzz(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  won: () => buzz(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  lost: () => buzz(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
