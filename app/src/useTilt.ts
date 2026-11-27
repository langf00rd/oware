import { useEffect, useRef } from 'react';
import { Animated, Platform } from 'react-native';
import { Accelerometer, type AccelerometerMeasurement } from 'expo-sensors';

const MAX_DEG = 13; // the most the board turns either way
const FOLLOW = 0.65; // the board turns back about two thirds as far as the phone turns
const SMOOTHING = 0.4; // light low-pass (~40 ms): steadies hand shake without trailing behind the phone
const RECENTER = 0.002; // "level" slowly follows how you hold the phone (about 8 s to settle)
const UPDATE_MS = 16; // 60 readings a second, so the board moves with the phone

// iOS reports the pull of gravity; Android reports the push against it. Flip Android to match.
const SIGN = Platform.OS === 'android' ? -1 : 1;
const clamp = (deg: number) => Math.max(-MAX_DEG, Math.min(MAX_DEG, deg));
const DEG = 180 / Math.PI;

/** The phone's angles, from gravity: pitch is 90° held upright and 0° lying flat; roll is + with the right edge down. */
const angles = (x: number, y: number, z: number) => ({
  pitch: Math.atan2(-y, -z) * DEG,
  roll: Math.asin(Math.max(-1, Math.min(1, x))) * DEG,
});

/**
 * Turns the board against the phone's tilt, so it looks like it sits still in space while the phone
 * moves around it. Level is however the phone is held when the board appears.
 * Returns rotateX/rotateY in degrees; both stay at 0 while `enabled` is false.
 */
export function useTilt(enabled: boolean) {
  const rotateX = useRef(new Animated.Value(0)).current;
  const rotateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!enabled) return;
    let subscription: { remove: () => void } | null = null;
    let cancelled = false;
    let g: { x: number; y: number; z: number } | null = null;
    let level: { pitch: number; roll: number } | null = null;

    const onReading = ({ x, y, z }: AccelerometerMeasurement) => {
      const now = { x: x * SIGN, y: y * SIGN, z: z * SIGN };
      g = g ? { x: g.x + (now.x - g.x) * SMOOTHING, y: g.y + (now.y - g.y) * SMOOTHING, z: g.z + (now.z - g.z) * SMOOTHING } : now;
      const { pitch, roll } = angles(g.x, g.y, g.z);
      if (!level) {
        level = { pitch, roll };
        return;
      }
      level.pitch += (pitch - level.pitch) * RECENTER;
      level.roll += (roll - level.roll) * RECENTER;
      rotateX.setValue(clamp((pitch - level.pitch) * FOLLOW)); // top tips away from you: the board's top comes up
      rotateY.setValue(clamp((level.roll - roll) * FOLLOW)); // right edge dips: the board's right edge comes up
    };

    Accelerometer.isAvailableAsync()
      .then((available) => {
        if (!available || cancelled) return;
        Accelerometer.setUpdateInterval(UPDATE_MS);
        subscription = Accelerometer.addListener(onReading);
      })
      .catch(() => {}); // no sensor: the board just stays flat

    return () => {
      cancelled = true;
      subscription?.remove();
      rotateX.setValue(0);
      rotateY.setValue(0);
    };
  }, [enabled, rotateX, rotateY]);

  return {
    rotateX: rotateX.interpolate({ inputRange: [-MAX_DEG, MAX_DEG], outputRange: [`-${MAX_DEG}deg`, `${MAX_DEG}deg`] }),
    rotateY: rotateY.interpolate({ inputRange: [-MAX_DEG, MAX_DEG], outputRange: [`-${MAX_DEG}deg`, `${MAX_DEG}deg`] }),
  };
}
