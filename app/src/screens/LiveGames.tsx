import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { request } from '../api';
import { Avatar } from '../Avatar';
import { colors, fonts } from '../theme';
import type { LiveGame, PlayerCard } from '../types';
import { Button, Header, styles as ui } from '../ui';

const REFRESH_MS = 5000;

/** Public games: join one that's waiting for a player, or watch one in progress. */
export function LiveGames({ busy, error, onJoin, onWatch, onBack }: {
  busy: boolean;
  error: string | null;
  onJoin: (code: string) => void;
  onWatch: (code: string) => void;
  onBack: () => void;
}) {
  const [games, setGames] = useState<LiveGame[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const load = () =>
      request({ t: 'games' }, 'games')
        .then((r) => {
          if (!live) return;
          setGames(r.games);
          setLoadError(null);
        })
        .catch((err: Error) => live && setLoadError(err.message));
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <View style={ui.screen}>
      <Header title="Live games" onBack={onBack} />
      {(error || loadError) && <Text style={[ui.error, styles.message]}>{error ?? loadError}</Text>}
      {!games ? (
        !loadError && <ActivityIndicator color={colors.ink} style={styles.message} />
      ) : (
        <FlatList
          data={games}
          keyExtractor={(g) => g.code}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={[ui.caption, styles.message]}>No public games right now. Start one from Play a friend.</Text>}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={styles.players}>
                <Side player={item.players[0]} score={item.stores[0]} />
                <Text style={styles.vs}>vs</Text>
                <Side player={item.players[1]} score={item.stores[1]} />
              </View>
              <View style={styles.action}>
                {item.status === 'waiting' ? (
                  <Button label="Join" onPress={() => onJoin(item.code)} disabled={busy} />
                ) : (
                  <Button label="Watch" variant="outline" onPress={() => onWatch(item.code)} disabled={busy} />
                )}
                {item.spectators > 0 && <Text style={styles.sub}>{item.spectators} watching</Text>}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

function Side({ player, score }: { player: PlayerCard | null; score: number }) {
  if (!player) return <Text style={styles.open}>Open seat</Text>;
  return (
    <View style={styles.side}>
      <Avatar seed={player.avatar} gender={player.gender} size={36} />
      <View style={styles.sideText}>
        <Text style={styles.name} numberOfLines={1}>{player.name}</Text>
        <Text style={styles.sub} numberOfLines={1}>{player.region} · {score}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 10 },
  message: { marginTop: 40, paddingHorizontal: 32 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(59, 36, 20, 0.15)',
  },
  players: { flex: 1, gap: 4 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sideText: { flex: 1 },
  vs: { fontSize: 12, color: colors.muted, fontFamily: fonts.semibold, marginLeft: 12 },
  open: { fontSize: 15, color: colors.muted, fontFamily: fonts.medium, fontStyle: 'italic', paddingVertical: 8 },
  name: { fontSize: 16, color: colors.ink, fontFamily: fonts.semibold },
  sub: { fontSize: 12, color: colors.muted, fontFamily: fonts.medium, textAlign: 'center' },
  action: { width: 110, gap: 4 },
});
