import { AppState } from 'react-native';
import * as Haptics from 'expo-haptics';
import { AudioContext, AudioManager, type AudioBuffer } from 'react-native-audio-api';

// Real mancala pieces dropped into a wooden board ("Mancala sounds" by jaybatzner, CC BY 4.0),
// cut by scripts/cut-sounds.py. Several drops so a long relay never sounds like a loop.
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

// Every sound is decoded once into memory and mixed into one audio output that stays open, the way
// games play sound effects. (A media player per sound made Android restart its output for every
// click, which cut the short drop sounds off entirely.)
type Bank = { drops: AudioBuffer[]; pickup: AudioBuffer; capture: AudioBuffer; turn: AudioBuffer };
let context: AudioContext | null = null;
let bank: Bank | null = null;
let ready: Promise<void> | null = null;

/** Loads every sound once for the life of the app. Safe to call repeatedly; everyone awaits the same promise. */
export function preloadFeedback(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    // iOS: game sounds mix with the player's music and respect the silent switch.
    AudioManager.setSystemOptions({ ios: { category: 'ambient' } });
    const ctx = new AudioContext();
    const decode = (source: number) => ctx.decodeAudioData(source);
    const [drops, pickup, capture, turn] = await Promise.all([
      Promise.all(DROPS.map(decode)),
      decode(PICKUP),
      decode(CAPTURE),
      decode(TURN),
    ]);
    context = ctx;
    bank = { drops, pickup, capture, turn };
    // The output opens now, so the first click isn't late, and stays open while the app is in use;
    // it rests in the background.
    if (AppState.currentState === 'active') ctx.resume().catch(() => {});
    AppState.addEventListener('change', (state) => {
      (state === 'active' ? ctx.resume() : ctx.suspend()).catch(() => {});
    });
  })().catch((err) => {
    console.warn('Sounds failed to load; the game plays on silently.', err); // e.g. audio unavailable
  });
  return ready;
}

let muted = false;

/** Silences every sound (vibration stays on). */
export function setMuted(value: boolean) {
  muted = value;
}

function play(buffer: AudioBuffer | undefined) {
  if (muted || !context || !buffer) return;
  try {
    if (context.state === 'suspended') context.resume().catch(() => {});
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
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
  /** Something in the room needs your attention (a player dropped out or left). */
  alert: () => buzz(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  won: () => buzz(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  lost: () => buzz(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
