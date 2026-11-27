import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { Bot, ChevronRight, Eye, Hash, History, Trophy, Volume2, VolumeX } from 'lucide-react-native';
import { request } from '../api';
import { Avatar } from '../Avatar';
import { FRIEND_PLAY } from '../config';
import { colors, fonts, size, space } from '../theme';
import type { Player } from '../types';
import { Button, Sheet, styles as ui } from '../ui';

const LIVE_REFRESH_MS = 15000;

/**
 * Who you are at the top, the game in the middle, and everything you can do within thumb reach at
 * the bottom: the computer first, then a friend, then a short list of the smaller things.
 */
export function Home({ me, busy, error, onPlayComputer, onCreate, onJoin, onWatch, onClearError, muted, onToggleMute, go }: {
  me: Player;
  busy: boolean;
  error: string | null;
  onPlayComputer: () => void;
  onCreate: (isPublic: boolean) => void;
  onJoin: (code: string) => void;
  onWatch: (code: string) => void;
  onClearError: () => void;
  muted: boolean;
  onToggleMute: () => void;
  go: (page: 'leaderboard' | 'live' | 'profile' | 'history') => void;
}) {
  const [sheet, setSheet] = useState<'new' | 'code' | null>(null);
  const open = (which: 'new' | 'code') => {
    onClearError();
    setSheet(which);
  };
  const liveCount = useLiveCount(FRIEND_PLAY);

  return (
    <View style={ui.screen}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => go('profile')}
          accessibilityRole="button"
          accessibilityLabel="Your profile and settings"
          style={({ pressed }) => [styles.me, pressed && ui.dim]}
        >
          <Avatar seed={me.avatar} gender={me.gender} size={44} />
          <View>
            <Text style={styles.meName} numberOfLines={1}>{me.name}</Text>
            <Text style={styles.meline}>
              {me.rating} · {me.rank ? `#${me.rank}` : 'Unranked'}
            </Text>
          </View>
        </Pressable>
        <View style={styles.icons}>
          <IconButton label={muted ? 'Turn sounds on' : 'Turn sounds off'} onPress={onToggleMute}>
            {muted ? <VolumeX size={22} color={colors.muted} /> : <Volume2 size={22} color={colors.ink} />}
          </IconButton>
          <IconButton label="Leaderboard" onPress={() => go('leaderboard')}>
            <Trophy size={22} color={colors.ink} />
          </IconButton>
        </View>
      </View>

      <View style={styles.hero}>
        <House />
        <Text style={styles.wordmark}>Oware</Text>
        <Text style={styles.tagline}>Sow. Relay. Capture.</Text>
      </View>

      <View style={styles.actions}>
        {error && !sheet && <Text style={ui.error}>{error}</Text>}
        <Button label="Play computer" icon={(c) => <Bot size={20} color={c} />} onPress={onPlayComputer} disabled={busy} />
        {FRIEND_PLAY && (
          <>
            <Button label="Play a friend" variant="outline" onPress={() => open('new')} disabled={busy} />
            <View style={styles.list}>
              <ListRow
                icon={<Eye size={20} color={colors.ink} />}
                title="Live games"
                detail="Join an open seat or watch"
                onPress={() => go('live')}
                disabled={busy}
              >
                {liveCount > 0 && (
                  <View style={styles.live}>
                    <View style={styles.liveDot} />
                    <Text style={styles.liveText}>{liveCount} on now</Text>
                  </View>
                )}
              </ListRow>
              <View style={styles.divider} />
              <ListRow
                icon={<Hash size={20} color={colors.ink} />}
                title="Enter a code"
                detail="Join or watch a friend's game"
                onPress={() => open('code')}
                disabled={busy}
              />
              <View style={styles.divider} />
              <ListRow
                icon={<History size={20} color={colors.ink} />}
                title="Past games"
                detail="Watch your friend games again"
                onPress={() => go('history')}
                disabled={busy}
              />
            </View>
          </>
        )}
      </View>

      <Sheet visible={sheet === 'new'} title="New game" onClose={() => setSheet(null)}>
        <Choice
          title="Public"
          detail="Listed in live games: anyone can join or watch."
          onPress={() => {
            setSheet(null);
            onCreate(true);
          }}
        />
        <Choice
          title="Private"
          detail="Invite only: share your code to play or watch."
          onPress={() => {
            setSheet(null);
            onCreate(false);
          }}
        />
      </Sheet>

      <CodeSheet visible={sheet === 'code'} busy={busy} error={error} onClose={() => setSheet(null)} onJoin={onJoin} onWatch={onWatch} />
    </View>
  );
}

function IconButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [styles.iconButton, pressed && ui.dim]}
    >
      {children}
    </Pressable>
  );
}

/** One line of the list under the main buttons: icon, title and a line of explanation, then a chevron. */
function ListRow({ icon, title, detail, onPress, disabled, children }: {
  icon: ReactNode;
  title: string;
  detail: string;
  onPress: () => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      style={({ pressed }) => [styles.row, (pressed || disabled) && ui.dim]}
    >
      {icon}
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.meline}>{detail}</Text>
      </View>
      {children}
      <ChevronRight size={20} color={colors.muted} />
    </Pressable>
  );
}

/** A house from the board holding its four starting seeds. */
function House() {
  const seeds: [number, number, string][] = [
    [45, 47, 'grey'],
    [75, 47, 'warm'],
    [45, 73, 'green'],
    [75, 73, 'grey'],
  ];
  return (
    <Svg width={120} height={120} viewBox="0 0 120 120" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <RadialGradient id="pit" cx="45%" cy="40%" r="60%">
          <Stop offset="0" stopColor="#5A3415" />
          <Stop offset="0.78" stopColor="#2E180A" />
        </RadialGradient>
        <RadialGradient id="grey" cx="35%" cy="30%" r="70%">
          <Stop offset="0" stopColor="#F1EFE7" />
          <Stop offset="0.55" stopColor="#A6A498" />
          <Stop offset="1" stopColor="#5C5A51" />
        </RadialGradient>
        <RadialGradient id="warm" cx="35%" cy="30%" r="70%">
          <Stop offset="0" stopColor="#EFE6D8" />
          <Stop offset="0.55" stopColor="#AA9985" />
          <Stop offset="1" stopColor="#5E5144" />
        </RadialGradient>
        <RadialGradient id="green" cx="35%" cy="30%" r="70%">
          <Stop offset="0" stopColor="#E9ECDD" />
          <Stop offset="0.55" stopColor="#979E88" />
          <Stop offset="1" stopColor="#525846" />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={60} r={60} fill="#C98B4F" />
      <Circle cx={60} cy={60} r={56} fill="url(#pit)" />
      {seeds.map(([x, y, shade], i) => (
        <Ellipse key={i} cx={x} cy={y} rx={13} ry={11} fill={`url(#${shade})`} />
      ))}
    </Svg>
  );
}

/** How many public games are on right now, refreshed while Home is showing. 0 when offline. */
function useLiveCount(enabled: boolean) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const load = () =>
      request({ t: 'games' }, 'games')
        .then((r) => live && setCount(r.games.length))
        .catch(() => live && setCount(0));
    load();
    const timer = setInterval(load, LIVE_REFRESH_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [enabled]);
  return count;
}

function Choice({ title, detail, onPress }: { title: string; detail: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.choice, pressed && ui.dim]}>
      <Text style={styles.choiceTitle}>{title}</Text>
      <Text style={ui.caption}>{detail}</Text>
    </Pressable>
  );
}

/** Type a friend's 5-letter code, then play or just watch. */
function CodeSheet({ visible, busy, error, onClose, onJoin, onWatch }: {
  visible: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onJoin: (code: string) => void;
  onWatch: (code: string) => void;
}) {
  const [code, setCode] = useState('');
  const ok = code.length === 5 && !busy;
  const close = () => {
    setCode('');
    onClose();
  };

  return (
    <Sheet visible={visible} title="Enter code" onClose={close}>
      <TextInput
        value={code}
        onChangeText={(t) => setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
        placeholder="•••••"
        placeholderTextColor={colors.muted}
        autoFocus
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={5}
        returnKeyType="go"
        style={styles.codeInput}
        onSubmitEditing={() => ok && onJoin(code)}
      />
      {error && <Text style={ui.error}>{error}</Text>}
      <Button label="Join" onPress={() => onJoin(code)} disabled={!ok} />
      <Button label="Watch" variant="outline" onPress={() => onWatch(code)} disabled={!ok} />
      <Button label="Cancel" variant="ghost" onPress={close} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.s,
    gap: space.l,
  },
  me: { flexDirection: 'row', alignItems: 'center', gap: space.m, flexShrink: 1 },
  meName: { fontSize: size.body, color: colors.ink, fontFamily: fonts.bold },
  meline: { fontSize: size.meta, color: colors.muted, fontFamily: fonts.medium },
  icons: { flexDirection: 'row', gap: space.s },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.tint },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.m },
  wordmark: { fontSize: size.title, lineHeight: 44, color: colors.ink, fontFamily: fonts.bold, marginTop: space.s },
  tagline: { fontSize: size.body, color: colors.muted, fontFamily: fonts.medium },
  actions: { paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.m },
  list: { backgroundColor: colors.tint, borderRadius: 20, paddingVertical: space.xs, paddingHorizontal: space.l },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 56 },
  rowText: { flex: 1 },
  rowTitle: { fontSize: size.body, color: colors.ink, fontFamily: fonts.semibold },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginLeft: space.xxl },
  live: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  liveText: { fontSize: size.meta, color: colors.success, fontFamily: fonts.semibold },
  choice: { borderWidth: 1.5, borderColor: colors.ink, borderRadius: 18, padding: 16, gap: 4 },
  choiceTitle: { fontSize: 19, color: colors.ink, fontFamily: fonts.bold, textAlign: 'center' },
  codeInput: {
    borderWidth: 1.5,
    borderColor: colors.ink,
    borderRadius: 16,
    paddingVertical: 12,
    fontSize: 30,
    letterSpacing: 8,
    textAlign: 'center',
    color: colors.ink,
    fontFamily: fonts.bold,
  },
});
