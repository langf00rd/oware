import { memo, useMemo } from 'react';
import { SvgXml } from 'react-native-svg';
import { createAvatar } from '@dicebear/core';
import * as adventurer from '@dicebear/adventurer';
import type { Gender } from './types';

// "Adventurer" by Lisa Wischofsky (CC BY 4.0), via DiceBear. Generated on the phone from a seed,
// so a player's avatar is just a short string in the database.
const pad = (n: number) => String(n).padStart(2, '0');
const SHORT_HAIR = Array.from({ length: 19 }, (_, i) => `short${pad(i + 1)}`) as never[];
const LONG_HAIR = Array.from({ length: 26 }, (_, i) => `long${pad(i + 1)}`) as never[];
const BACKGROUNDS = ['e9a23b', 'f3c77a', 'c98b4f', 'b5d3a8', '9fc5d8', 'e6a5a1'];
// Darker skin tones first: Adventurer's palette, weighted towards the players this game is for.
const SKIN = ['763900', '9e5622', '763900', '9e5622', 'ecad80', 'f2d3b1'];

const cache = new Map<string, string>();

function svgFor(seed: string, gender: Gender) {
  const key = `${gender}:${seed}`;
  let svg = cache.get(key);
  if (!svg) {
    svg = createAvatar(adventurer, {
      seed: key,
      hair: gender === 'f' ? LONG_HAIR : SHORT_HAIR,
      earringsProbability: gender === 'f' ? 60 : 0,
      featuresProbability: gender === 'f' ? 20 : 35,
      features: (gender === 'f' ? ['blush', 'freckles'] : ['mustache', 'freckles']) as never[],
      skinColor: SKIN,
      backgroundColor: BACKGROUNDS,
      radius: 50,
    }).toString();
    cache.set(key, svg);
  }
  return svg;
}

export const Avatar = memo(function Avatar({ seed, gender, size }: { seed: string; gender: Gender; size: number }) {
  const xml = useMemo(() => svgFor(seed, gender), [seed, gender]);
  return <SvgXml xml={xml} width={size} height={size} />;
});

/** A handful of fresh avatar seeds to choose from. */
export const newSeeds = (count: number) =>
  Array.from({ length: count }, () => Math.random().toString(36).slice(2, 10));
