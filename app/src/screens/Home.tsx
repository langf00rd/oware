import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar } from '../Avatar';
import { FRIEND_PLAY } from '../config';
import { colors, fonts } from '../theme';
import type { Player } from '../types';
import { Button, Sheet, styles as ui } from '../ui';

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
  go: (page: 'leaderboard' | 'live' | 'settings' | 'history') => void;
}) {
  const [sheet, setSheet] = useState<'new' | 'code' | null>(null);
  const open = (which: 'new' | 'code') => {
    onClearError();
    setSheet(which);
  };

  return (
    <View style={ui.screen}>
      <View style={styles.topBar}>
        <View style={styles.me}>
          <Avatar seed={me.avatar} gender={me.gender} size={40} />
          <View>
            <Text style={styles.meName}>{me.name}</Text>
            <Text style={styles.meRating}>Rating {me.rating} · {me.rank ? `Rank #${me.rank}` : 'Unranked'}</Text>
          </View>
        </View>
        <View style={styles.icons}>
          <Pressable
            onPress={onToggleMute}
            hitSlop={10}
            accessibilityRole="switch"
            accessibilityLabel="Sounds"
            accessibilityState={{ checked: !muted }}
          >
            <Text style={styles.icon}>{muted ? '🔇' : '🔊'}</Text>
          </Pressable>
          <Pressable onPress={() => go('leaderboard')} hitSlop={10} accessibilityLabel="Leaderboard">
            <Text style={styles.icon}>🏆</Text>
          </Pressable>
          <Pressable onPress={() => go('settings')} hitSlop={10} accessibilityLabel="Settings">
            <Text style={styles.icon}>⚙️</Text>
          </Pressable>
        </View>
      </View>

      <View style={ui.center}>
        <Text style={ui.title}>Oware</Text>
        <View style={ui.stack}>
          <Button label="Play computer" onPress={onPlayComputer} disabled={busy} />
          {FRIEND_PLAY && <Button label="Play a friend" variant="outline" onPress={() => open('new')} disabled={busy} />}
          {FRIEND_PLAY && <Button label="Watch live games" variant="ghost" onPress={() => go('live')} disabled={busy} />}
          {FRIEND_PLAY && <Button label="Have a code?" variant="ghost" onPress={() => open('code')} disabled={busy} />}
          {FRIEND_PLAY && <Button label="Past games" variant="ghost" onPress={() => go('history')} disabled={busy} />}
        </View>
        {error && !sheet && <Text style={ui.error}>{error}</Text>}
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
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8 },
  me: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  meName: { fontSize: 17, color: colors.ink, fontFamily: fonts.semibold },
  meRating: { fontSize: 13, color: colors.muted, fontFamily: fonts.medium },
  icons: { flexDirection: 'row', gap: 18 },
  icon: { fontSize: 24 },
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
