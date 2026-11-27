import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, History } from 'lucide-react-native';
import { request } from '../api';
import { Avatar } from '../Avatar';
import { colors, fonts, size, space } from '../theme';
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
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <History size={28} color={colors.muted} />
              </View>
              <Text style={styles.emptyTitle}>No games yet</Text>
              <Text style={ui.caption}>Finish a game against a friend and you can watch it again here.</Text>
            </View>
          }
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
      style={({ pressed }) => [styles.card, pressed && ui.dim]}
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
        <Text style={[styles.outcome, winner === null ? null : winner === seat ? styles.won : styles.lost]}>
          {outcome} {scores[seat]}–{scores[1 - seat]}
        </Text>
        <Text style={[styles.sub, change > 0 && styles.won, change < 0 && styles.lost]}>{change > 0 ? `+${change}` : change}</Text>
      </View>
      {replayable && <ChevronRight size={20} color={colors.muted} />}
    </Pressable>
  );
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.xl, paddingTop: space.s, paddingBottom: space.xxl, gap: space.m },
  message: { marginTop: space.xxxl, paddingHorizontal: space.xxl },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    backgroundColor: colors.tint,
    borderRadius: 20,
    padding: space.l,
  },
  who: { flex: 1 },
  name: { fontSize: size.body, color: colors.ink, fontFamily: fonts.semibold },
  sub: { fontSize: size.meta, color: colors.muted, fontFamily: fonts.medium },
  result: { alignItems: 'flex-end' },
  outcome: { fontSize: size.body, color: colors.ink, fontFamily: fonts.bold, fontVariant: ['tabular-nums'] },
  won: { color: colors.success },
  lost: { color: colors.danger },
  empty: { alignItems: 'center', gap: space.s, marginTop: space.xxxl * 2, paddingHorizontal: space.xxl },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.s,
  },
  emptyTitle: { fontSize: size.heading, color: colors.ink, fontFamily: fonts.bold },
});
