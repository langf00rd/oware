import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { request } from '../api';
import { Avatar } from '../Avatar';
import { colors, fonts } from '../theme';
import type { PastGame } from '../types';
import { Header, styles as ui } from '../ui';

/** Your finished friend games, newest first. Tap one to watch it again. */
export function PastGames({ token, onOpen, onBack }: { token: string; onOpen: (game: PastGame) => void; onBack: () => void }) {
  const [games, setGames] = useState<PastGame[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    request({ t: 'my-games', token }, 'my-games')
      .then((r) => live && setGames(r.games))
      .catch((err: Error) => live && setError(err.message));
    return () => {
      live = false;
    };
  }, [token]);

  return (
    <View style={ui.screen}>
      <Header title="Past games" onBack={onBack} />
      {error ? (
        <Text style={[ui.error, styles.message]}>{error}</Text>
      ) : !games ? (
        <ActivityIndicator color={colors.ink} style={styles.message} />
      ) : (
        <FlatList
          data={games}
          keyExtractor={(g) => g.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={[ui.caption, styles.message]}>Games you play against friends show up here.</Text>}
          renderItem={({ item }) => <Row game={item} onOpen={() => onOpen(item)} />}
        />
      )}
    </View>
  );
}

function Row({ game, onOpen }: { game: PastGame; onOpen: () => void }) {
  const { seat, players, scores, winner, ratingChanges, replayable } = game;
  const them = players[1 - seat];
  const outcome = winner === null ? 'Draw' : winner === seat ? 'Won' : 'Lost';
  const change = ratingChanges[seat];

  return (
    <Pressable
      onPress={onOpen}
      disabled={!replayable}
      accessibilityRole="button"
      accessibilityLabel={`${outcome} against ${them.name}, ${scores[seat]} to ${scores[1 - seat]}`}
      style={({ pressed }) => [styles.row, pressed && ui.dim]}
    >
      <Avatar seed={them.avatar} gender={them.gender} size={40} />
      <View style={styles.who}>
        <Text style={styles.name} numberOfLines={1}>vs {them.name}</Text>
        <Text style={styles.sub}>
          {shortDate(game.endedAt)}
          {game.reason === 'forfeit' ? ` · ${winner === seat ? `${them.name} left` : 'you left'}` : ''}
          {replayable ? '' : ' · no replay'}
        </Text>
      </View>
      <View style={styles.result}>
        <Text style={[styles.outcome, winner === seat && styles.won]}>
          {outcome} {scores[seat]}–{scores[1 - seat]}
        </Text>
        <Text style={styles.sub}>{change > 0 ? `+${change}` : change}</Text>
      </View>
      {replayable && <Text style={styles.play}>▶</Text>}
    </Pressable>
  );
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

const styles = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  message: { marginTop: 40, paddingHorizontal: 32 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 14 },
  who: { flex: 1 },
  name: { fontSize: 17, color: colors.ink, fontFamily: fonts.semibold },
  sub: { fontSize: 13, color: colors.muted, fontFamily: fonts.medium },
  result: { alignItems: 'flex-end' },
  outcome: { fontSize: 16, color: colors.ink, fontFamily: fonts.bold },
  won: { color: colors.wood },
  play: { fontSize: 14, color: colors.muted, width: 16, textAlign: 'center' },
});
