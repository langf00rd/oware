import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { boardGeometry, seedPile, type BoardGeometry, type Point, type Seed } from './boardLayout';
import { colors, fonts } from './theme';
import type { GameState, Seat } from './types';
import { useSowing } from './useSowing';
import { useTilt } from './useTilt';
import { feedback } from './feedback';

type Props = {
  game: GameState;
  seat: Seat;
  legal: number[];
  onMove: (pit: number) => void;
  /** Called with the player whose move is animating, or null once the board has caught up. */
  onMoverChange?: (mover: Seat | null) => void;
  /** Set to fold the board shut and fade it out; `onClosed` fires when that's done. */
  closing?: boolean;
  onClosed?: () => void;
  /** Lean the board against the phone's tilt (a 3D effect the player can switch on). */
  tilt?: boolean;
};

const SEED_SHADES = [
  ['#F1EFE7', '#A6A498', '#5C5A51'], // stone grey
  ['#E9ECDD', '#979E88', '#525846'], // grey-green
  ['#EFE6D8', '#AA9985', '#5E5144'], // warm grey
];

// A leaning board's near edge comes toward you and grows; leave it room so it never covers the labels.
const TILT_ROOM = 0.86;

export function Board(props: Props) {
  const [space, setSpace] = useState<{ width: number; height: number } | null>(null);
  const room = props.tilt ? TILT_ROOM : 1;
  const g = useMemo(() => space && boardGeometry(space.width * room, space.height * room), [space, room]);
  return (
    <View style={styles.fill} onLayout={(e) => setSpace(e.nativeEvent.layout)}>
      {g && <BoardDrawing {...props} g={g} />}
    </View>
  );
}

const PITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

function BoardDrawing({ game, seat, legal, onMove, onMoverChange, closing = false, onClosed, tilt = false, g }: Props & { g: BoardGeometry }) {
  // Your houses go up the right column; the opponent's come down the left.
  const pitAt = (pit: number): Point => (Math.floor(pit / 6) === seat ? g.rightColumn : g.leftColumn)[pit % 6];
  const storeAt = (player: Seat): Point => (player === seat ? g.store.bottom : g.store.top);

  // What's on screen trails the real game while a move is being sown.
  const { open, opened, fade } = useOpening(closing, onClosed);
  const lean = useTilt(tilt && !closing);
  const { pits, stores, hand, handCount, flyer, flyerCount, mover } = useSowing(game, seat, pitAt, storeAt, opened, closing);
  const playable = opened && mover === null ? legal : [];
  useEffect(() => onMoverChange?.(mover), [mover, onMoverChange]);

  const piles = useMemo(
    () => [
      ...PITS.map((i) => seedPile(pits[i], pitAt(i), g.pitR * 0.86, g.pitR * 0.86, g.d * 0.12, i)),
      seedPile(stores[1 - seat], g.store.top, g.store.rx * 0.9, g.store.ry * 0.8, g.d * 0.1, 20),
      seedPile(stores[seat], g.store.bottom, g.store.rx * 0.9, g.store.ry * 0.8, g.d * 0.1, 21),
    ],
    // pitAt only depends on g and seat, which are listed.
    [pits, stores, g, seat],
  );

  const surface = (
      <Svg width={g.width} height={g.height}>
        <Defs>
          <LinearGradient id="wood" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#B57638" />
            <Stop offset="0.5" stopColor="#8E5527" />
            <Stop offset="1" stopColor="#6A3A16" />
          </LinearGradient>
          <LinearGradient id="bevel" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFE2B8" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#2A1405" stopOpacity="0.6" />
          </LinearGradient>
          <RadialGradient id="bowl" cx="0.5" cy="0.56" r="0.55" fx="0.56" fy="0.74">
            <Stop offset="0" stopColor="#7E4D24" />
            <Stop offset="0.55" stopColor="#4C2B12" />
            <Stop offset="0.88" stopColor="#2B1608" />
            <Stop offset="1" stopColor="#1C0E05" />
          </RadialGradient>
          <LinearGradient id="lip" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#24120A" />
            <Stop offset="1" stopColor="#E0A86C" stopOpacity="0.9" />
          </LinearGradient>
          <SeedGradients />
          <LinearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#F2C76A" />
            <Stop offset="0.5" stopColor="#C8932F" />
            <Stop offset="1" stopColor="#8A5E1C" />
          </LinearGradient>
          <ClipPath id="boardClip">
            <Rect width={g.width} height={g.height} rx={g.d * 0.4} />
          </ClipPath>
        </Defs>

        <Wood g={g} />

        <Bowl center={g.store.top} rx={g.store.rx} ry={g.store.ry} g={g} />
        <Bowl center={g.store.bottom} rx={g.store.rx} ry={g.store.ry} g={g} />
        {PITS.map((i) => (
          <Bowl key={i} center={pitAt(i)} rx={g.pitR} ry={g.pitR} g={g} />
        ))}

        <Seam g={g} />
        <Seeds piles={piles} />

        {/* Houses you can play get a soft warm glow around the lip. */}
        {playable.map((i) => {
          const p = pitAt(i);
          return (
            <Circle key={i} cx={p.x} cy={p.y} r={g.pitR + g.d * 0.035} fill="none"
              stroke={colors.accent} strokeOpacity={0.85} strokeWidth={g.d * 0.03} />
          );
        })}

        {PITS.map((i) => {
          const p = pitAt(i);
          const mine = Math.floor(i / 6) === seat;
          return <Engraved key={i} x={mine ? g.labelX.right : g.labelX.left} y={p.y} size={g.d * 0.26} text={pits[i]} />;
        })}
        <Engraved x={g.labelX.left} y={g.store.top.y} size={g.d * 0.3} text={stores[1 - seat]} />
        <Engraved x={g.labelX.right} y={g.store.bottom.y} size={g.d * 0.3} text={stores[seat]} />
      </Svg>
  );

  // The board is two halves on a hinge. The right half (the lid) starts folded over the left,
  // showing its carved back, then swings open while the whole board slides back to centre.
  const half = g.width / 2;
  const radius = g.d * 0.4;
  // Start just short of 180°: iOS skips drawing a layer turned exactly 180° until it animates.
  const rotateY = open.interpolate({ inputRange: [0, 1], outputRange: ['-179.5deg', '0deg'] });
  const lid = { transformOrigin: 'left', transform: [{ perspective: 1200 }, { rotateY }] } as const;
  const frontOpacity = open.interpolate({ inputRange: [0, 0.499, 0.5, 1], outputRange: [0, 0, 1, 1] });
  const backOpacity = open.interpolate({ inputRange: [0, 0.499, 0.5, 1], outputRange: [1, 1, 0, 0] });
  const slide = open.interpolate({ inputRange: [0, 1], outputRange: [half / 2, 0] });

  return (
    <Animated.View
      style={{
        width: g.width,
        height: g.height,
        opacity: fade,
        transform: [{ perspective: 900 }, { translateX: slide }, { rotateX: lean.rotateX }, { rotateY: lean.rotateY }],
      }}
    >
      <Half side="left" width={half} height={g.height} radius={radius}>
        {surface}
      </Half>

      <Animated.View style={[styles.lid, { left: half, width: half, height: g.height }, lid]}>
        <Animated.View style={{ opacity: frontOpacity }}>
          <Half side="right" width={half} height={g.height} radius={radius}>
            <View style={{ marginLeft: -half }}>{surface}</View>
          </Half>
        </Animated.View>
        <Animated.View style={[styles.cover, styles.shadow, { opacity: backOpacity }]}>
          <Cover width={half} height={g.height} g={g} />
        </Animated.View>
      </Animated.View>

      {PITS.map((i) => {
        const p = pitAt(i);
        const canPlay = playable.includes(i);
        return (
          <Pressable
            key={i}
            disabled={!canPlay}
            onPress={() => {
              feedback.tap();
              onMove(i);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${pits[i]} seeds${canPlay ? ', tap to play' : ''}`}
            style={{ position: 'absolute', left: p.x - g.pitR, top: p.y - g.pitR, width: g.pitR * 2, height: g.pitR * 2 }}
          />
        );
      })}

      <Hand count={handCount} position={hand} g={g} />
      <Hand count={flyerCount} position={flyer} g={g} />
    </Animated.View>
  );
}

/** One half of the board: the outer view casts the shadow, the inner one clips the drawing to this half. */
function Half({ side, width, height, radius, children }: {
  side: 'left' | 'right';
  width: number;
  height: number;
  radius: number;
  children: React.ReactNode;
}) {
  const corners =
    side === 'left'
      ? { borderTopLeftRadius: radius, borderBottomLeftRadius: radius }
      : { borderTopRightRadius: radius, borderBottomRightRadius: radius };
  return (
    <View style={[styles.half, styles.shadow, corners, { width, height }]}>
      <View style={[styles.clip, corners]}>{children}</View>
    </View>
  );
}

/**
 * Opens the board shortly after it appears; houses can't be played until it's open.
 * When `closing` turns on, folds the lid shut, fades the closed board out, then calls `onClosed`.
 */
function useOpening(closing: boolean, onClosed?: () => void) {
  const open = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const [opened, setOpened] = useState(false);
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;
  const ease = Easing.inOut(Easing.cubic);

  useEffect(() => {
    Animated.sequence([
      Animated.delay(500),
      Animated.timing(open, { toValue: 1, duration: 1100, easing: ease, useNativeDriver: true }),
    ]).start(({ finished }) => finished && setOpened(true)); // not if a close interrupted it
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!closing) return;
    setOpened(false);
    open.stopAnimation();
    Animated.sequence([
      Animated.timing(open, { toValue: 0, duration: 850, easing: ease, useNativeDriver: true }),
      Animated.delay(200),
      Animated.timing(fade, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start(() => onClosedRef.current?.());
  }, [closing, open, fade]); // eslint-disable-line react-hooks/exhaustive-deps

  return { open, opened, fade };
}

/** The join between the two halves, with two brass hinges like a real folding board. */
function Seam({ g }: { g: BoardGeometry }) {
  const x = g.width / 2;
  const rows = g.leftColumn;
  const hingeYs = [(rows[0].y + rows[1].y) / 2, (rows[4].y + rows[5].y) / 2];
  const w = g.d * 0.2;
  const h = g.d * 0.42;
  return (
    <G>
      <Path d={`M ${x} 0 V ${g.height}`} stroke="#1A0B03" strokeOpacity={0.75} strokeWidth={g.d * 0.025} />
      <Path d={`M ${x + g.d * 0.022} 0 V ${g.height}`} stroke="#FFD9A8" strokeOpacity={0.18} strokeWidth={g.d * 0.012} />
      {hingeYs.map((y) => (
        <G key={y}>
          <Rect x={x - w / 2 + 1} y={y - h / 2 + 2} width={w} height={h} rx={g.d * 0.025} fill="#000" opacity={0.35} />
          <Rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={g.d * 0.025} fill="url(#brass)" />
          <Rect x={x - g.d * 0.018} y={y - h / 2} width={g.d * 0.036} height={h} fill="#6E4A14" opacity={0.6} />
          {[-1, 1].flatMap((side) =>
            [-0.28, 0.28].map((dy) => (
              <Circle key={`${side}${dy}`} cx={x + side * w * 0.3} cy={y + dy * h} r={g.d * 0.018} fill="#5A3A0E" />
            )),
          )}
        </G>
      ))}
    </G>
  );
}

/** The back of the lid: rounded like a closed board, dark end caps, an Adinkrahene carved in the middle. */
function Cover({ width, height, g }: { width: number; height: number; g: BoardGeometry }) {
  const r = g.d * 0.4;
  const cx = width / 2;
  const cy = height / 2;
  const cap = g.d * 0.45;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="coverWood" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#6A3416" />
          <Stop offset="0.35" stopColor="#B4652E" />
          <Stop offset="0.6" stopColor="#9A4F22" />
          <Stop offset="1" stopColor="#5A2A10" />
        </LinearGradient>
        <LinearGradient id="cap" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#120804" />
          <Stop offset="0.35" stopColor="#3A2416" />
          <Stop offset="1" stopColor="#0E0602" />
        </LinearGradient>
        <ClipPath id="coverClip">
          <Rect width={width} height={height} rx={r} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#coverClip)">
        <Rect width={width} height={height} fill="url(#coverWood)" />
        {[0.2, 0.42, 0.58, 0.8].map((f) => (
          <Path key={f} d={`M ${width * f} 0 C ${width * f + 6} ${height / 3} ${width * f - 6} ${(2 * height) / 3} ${width * f} ${height}`}
            stroke="#3A1806" strokeOpacity={0.18} strokeWidth={1.5} fill="none" />
        ))}
        <Rect width={width} height={cap} fill="url(#cap)" />
        <Rect y={height - cap} width={width} height={cap} fill="url(#cap)" />
      </G>
      {/* Carved rings: a dark groove with a thin catch of light on the lower edge. */}
      {[0.62, 0.42, 0.22].map((k) => (
        <G key={k}>
          <Circle cx={cx} cy={cy + 1.5} r={g.d * k} fill="none" stroke="#FFC58A" strokeOpacity={0.25} strokeWidth={g.d * 0.07} />
          <Circle cx={cx} cy={cy} r={g.d * k} fill="none" stroke="#2A1206" strokeWidth={g.d * 0.07} />
        </G>
      ))}
    </Svg>
  );
}

function SeedGradients() {
  return SEED_SHADES.map(([light, mid, dark], i) => (
    <RadialGradient key={i} id={`seed${i}`} cx="0.42" cy="0.38" r="0.62" fx="0.32" fy="0.26">
      <Stop offset="0" stopColor={light} />
      <Stop offset="0.45" stopColor={mid} />
      <Stop offset="1" stopColor={dark} />
    </RadialGradient>
  ));
}

/**
 * The seeds being carried: drawn lifted above the board with a soft shadow beneath.
 * Always mounted (empty when idle) so the native animation has a view to drive from the first step.
 */
function Hand({ count, position, g }: { count: number; position: Animated.ValueXY; g: BoardGeometry }) {
  const size = g.d * 1.3;
  const c = size / 2;
  const lift = g.d * 0.12;
  const seeds = useMemo(
    () => seedPile(count, { x: c, y: c - lift }, g.d * 0.32, g.d * 0.32, g.d * 0.13, 99),
    [count, c, lift, g.d],
  );
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: -c, top: -c, width: size, height: size, transform: position.getTranslateTransform() }}
    >
      <Svg width={size} height={size}>
        <Defs>
          <SeedGradients />
        </Defs>
        {count > 0 && (
          <Ellipse cx={c + lift * 0.6} cy={c + lift} rx={g.d * 0.34} ry={g.d * 0.26} fill="#000" opacity={0.28} />
        )}
        <Seeds piles={[seeds]} />
      </Svg>
    </Animated.View>
  );
}

function Wood({ g }: { g: BoardGeometry }) {
  // A few wavy darker lines read as grain without needing an image.
  const grain = useMemo(
    () =>
      Array.from({ length: 9 }, (_, k) => {
        const x = (g.width / 9) * (k + 0.5);
        const w = g.d * 0.12 * (k % 2 ? 1 : -1);
        return `M ${x} 0 C ${x + w} ${g.height / 3} ${x - w} ${(2 * g.height) / 3} ${x + w / 2} ${g.height}`;
      }),
    [g],
  );
  const inset = g.d * 0.03;
  return (
    <G>
      <Rect width={g.width} height={g.height} rx={g.d * 0.4} fill="url(#wood)" />
      <G clipPath="url(#boardClip)">
        {grain.map((d, k) => (
          <Path key={k} d={d} stroke="#4A2509" strokeOpacity={0.14} strokeWidth={g.d * (k % 3 ? 0.02 : 0.04)} fill="none" />
        ))}
      </G>
      <Rect x={inset} y={inset} width={g.width - 2 * inset} height={g.height - 2 * inset}
        rx={g.d * 0.37} fill="none" stroke="url(#bevel)" strokeWidth={g.d * 0.04} />
    </G>
  );
}

function Bowl({ center, rx, ry, g }: { center: Point; rx: number; ry: number; g: BoardGeometry }) {
  return (
    <G>
      <Ellipse cx={center.x} cy={center.y} rx={rx} ry={ry} fill="url(#bowl)" />
      <Ellipse cx={center.x} cy={center.y} rx={rx} ry={ry} fill="none" stroke="url(#lip)" strokeWidth={g.d * 0.035} />
    </G>
  );
}

const Seeds = memo(function Seeds({ piles }: { piles: Seed[][] }) {
  return (
    <G>
      {piles.flat().map((s, k) => (
        <G key={k}>
          <Ellipse cx={s.x + s.rx * 0.25} cy={s.y + s.ry * 0.4} rx={s.rx} ry={s.ry} fill="#0E0602" opacity={0.45} />
          <Ellipse cx={s.x} cy={s.y} rx={s.rx} ry={s.ry} fill={`url(#seed${s.variant})`} />
        </G>
      ))}
    </G>
  );
});

function Engraved({ x, y, size, text }: { x: number; y: number; size: number; text: number }) {
  const base = { x, fontSize: size, fontFamily: fonts.bold, textAnchor: 'middle' as const };
  return (
    <G>
      <SvgText {...base} y={y + size * 0.35 + 1} fill="#2A1405" opacity={0.7}>{text}</SvgText>
      <SvgText {...base} y={y + size * 0.35} fill="#F7E6C4">{text}</SvgText>
    </G>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  half: { position: 'absolute', top: 0, left: 0, backgroundColor: '#6A3A16' }, // background lets the shadow render
  clip: { flex: 1, overflow: 'hidden' },
  lid: { position: 'absolute', top: 0 },
  cover: { position: 'absolute', top: 0, left: 0, transform: [{ scaleX: -1 }] }, // pre-mirrored: it's seen through a 180° flip
  shadow: {
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
});
