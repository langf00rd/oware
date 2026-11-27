import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { request } from '../api';
import { Avatar } from '../Avatar';
import { colors, fonts } from '../theme';
import type { Player, RegionRow } from '../types';
import { Header, Segmented, styles as ui } from '../ui';

type Tab = 'players' | 'regions';
type Scope = 'ghana' | 'region' | 'city';

export function Leaderboard({ me, onBack }: { me: Player; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('players');
  const [scope, setScope] = useState<Scope>('ghana');
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [regions, setRegions] = useState<RegionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setError(null);
    const load =
      tab === 'regions'
        ? request({ t: 'regions' }, 'regions').then((r) => live && setRegions(r.regions))
        : request(
            {
              t: 'leaderboard',
              region: scope === 'ghana' ? undefined : me.region,
              city: scope === 'city' ? me.city : undefined,
            },
            'leaderboard',
          ).then((r) => live && setPlayers(r.players));
    load.catch((err: Error) => live && setError(err.message));
    return () => {
      live = false;
    };
  }, [tab, scope, me.region, me.city]);

  const rows = tab === 'players' ? players : regions;

  return (
    <View style={ui.screen}>
      <Header title="Leaderboard" onBack={onBack} />
      <View style={styles.controls}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'players', label: 'Players' },
            { value: 'regions', label: 'Regions' },
          ]}
        />
        {tab === 'players' && (
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              { value: 'ghana', label: 'Ghana' },
              { value: 'region', label: me.region },
              { value: 'city', label: me.city },
            ]}
          />
        )}
      </View>

      {error ? (
        <Text style={[ui.error, styles.message]}>{error}</Text>
      ) : !rows ? (
        <ActivityIndicator color={colors.ink} style={styles.message} />
      ) : tab === 'players' ? (
        <FlatList
          data={players ?? []}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={[ui.caption, styles.message]}>No one here yet. Play 5 rated games to appear.</Text>}
          renderItem={({ item, index }) => (
            <View style={[styles.row, item.id === me.id && styles.mine]}>
              <Text style={styles.rank}>{index + 1}</Text>
              <Avatar seed={item.avatar} gender={item.gender} size={40} />
              <View style={styles.who}>
                <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.sub} numberOfLines={1}>{item.city}, {item.region}</Text>
              </View>
              <View style={styles.score}>
                <Text style={styles.rating}>{item.rating}</Text>
                <Text style={styles.sub}>{item.wins}–{item.losses}–{item.draws}</Text>
              </View>
            </View>
          )}
        />
      ) : (
        <FlatList
          data={regions ?? []}
          keyExtractor={(r) => r.region}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={[ui.caption, styles.message]}>No region has rated players yet.</Text>}
          ListFooterComponent={<Text style={[ui.caption, styles.note]}>Average rating of each region's top 10 players.</Text>}
          renderItem={({ item, index }) => (
            <View style={[styles.row, item.region === me.region && styles.mine]}>
              <Text style={styles.rank}>{index + 1}</Text>
              <View style={styles.who}>
                <Text style={styles.name}>{item.region}</Text>
                <Text style={styles.sub}>{item.players} rated {item.players === 1 ? 'player' : 'players'}</Text>
              </View>
              <Text style={styles.rating}>{item.rating}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { paddingHorizontal: 20, gap: 10, paddingBottom: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  message: { marginTop: 40, paddingHorizontal: 32 },
  note: { marginTop: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 14 },
  mine: { backgroundColor: 'rgba(233, 162, 59, 0.22)' },
  rank: { width: 28, textAlign: 'center', fontSize: 16, color: colors.muted, fontFamily: fonts.bold },
  who: { flex: 1 },
  name: { fontSize: 17, color: colors.ink, fontFamily: fonts.semibold },
  sub: { fontSize: 13, color: colors.muted, fontFamily: fonts.medium },
  score: { alignItems: 'flex-end' },
  rating: { fontSize: 18, color: colors.ink, fontFamily: fonts.bold },
});
