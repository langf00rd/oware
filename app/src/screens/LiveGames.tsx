import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Eye, UserPlus } from 'lucide-react-native';
import { request } from '../api';
import { Avatar } from '../Avatar';
import { colors, fonts, size, space } from '../theme';
import type { LiveGame, PlayerCard } from '../types';
import { Header, styles as ui } from '../ui';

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
          renderItem={({ item }) => <GameCard game={item} busy={busy} onJoin={onJoin} onWatch={onWatch} />}
        />
      )}
    </View>
  );
}

/** A compact scoreboard: both players and their scores, with the one thing you can do beside them. */
function GameCard({ game, busy, onJoin, onWatch }: {
  game: LiveGame;
  busy: boolean;
  onJoin: (code: string) => void;
  onWatch: (code: string) => void;
}) {
  const waiting = game.status === 'waiting';
  const leading = game.stores[0] === game.stores[1] ? null : game.stores[0] > game.stores[1] ? 0 : 1;
  return (
    <View style={styles.card}>
      <View style={styles.players}>
        <PlayerRow player={game.players[0]} score={waiting ? null : game.stores[0]} leading={leading === 0} />
        <PlayerRow player={game.players[1]} score={waiting ? null : game.stores[1]} leading={leading === 1} />
      </View>
      <View style={styles.side}>
        <Pressable
          onPress={() => (waiting ? onJoin : onWatch)(game.code)}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={waiting ? `Join ${game.players[0]?.name ?? 'this'} game` : 'Watch this game'}
          style={({ pressed }) => [styles.action, waiting ? styles.actionSolid : styles.actionOutline, (pressed || busy) && ui.dim]}
        >
          {waiting ? <UserPlus size={16} color={colors.bg} /> : <Eye size={16} color={colors.ink} />}
          <Text style={[styles.actionText, waiting && styles.actionTextSolid]}>{waiting ? 'Join' : 'Watch'}</Text>
        </Pressable>
        {game.spectators > 0 && <Text style={styles.meta}>{game.spectators} watching</Text>}
      </View>
    </View>
  );
}

function PlayerRow({ player, score, leading }: { player: PlayerCard | null; score: number | null; leading: boolean }) {
  if (!player) {
    return (
      <View style={styles.player}>
        <View style={styles.emptySeat} />
        <Text style={[styles.name, styles.muted]}>Open seat</Text>
      </View>
    );
  }
  return (
    <View style={styles.player}>
      <Avatar seed={player.avatar} gender={player.gender} size={32} />
      <View style={styles.who}>
        <Text style={styles.name} numberOfLines={1}>{player.name}</Text>
        <Text style={styles.meta} numberOfLines={1}>{player.city}</Text>
      </View>
      {score !== null && <Text style={[styles.score, !leading && styles.muted]}>{score}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.xl, paddingTop: space.s, paddingBottom: space.xxl, gap: space.s },
  message: { marginTop: space.xxxl, paddingHorizontal: space.xxl },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.l,
    backgroundColor: colors.tint,
    borderRadius: 16,
    paddingVertical: space.m,
    paddingHorizontal: space.l,
  },
  players: { flex: 1, gap: space.s },
  player: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  who: { flex: 1 },
  name: { fontSize: size.body, color: colors.ink, fontFamily: fonts.semibold, lineHeight: 20 },
  meta: { fontSize: size.meta, color: colors.muted, fontFamily: fonts.medium, lineHeight: 16 },
  muted: { color: colors.muted },
  score: { fontSize: size.heading, color: colors.ink, fontFamily: fonts.bold, fontVariant: ['tabular-nums'], minWidth: 24, textAlign: 'right' },
  emptySeat: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted },
  side: { alignItems: 'center', gap: space.xs },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    height: 36,
    paddingHorizontal: space.m,
    borderRadius: 18,
  },
  actionSolid: { backgroundColor: colors.ink },
  actionOutline: { borderWidth: 1.5, borderColor: colors.ink },
  actionText: { fontSize: size.body, color: colors.ink, fontFamily: fonts.semibold },
  actionTextSolid: { color: colors.bg },
});
