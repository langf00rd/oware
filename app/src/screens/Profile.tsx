import type { ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Cpu, LogOut, Mail, Rotate3d, Volume2 } from 'lucide-react-native';
import { Avatar } from '../Avatar';
import { colors, fonts, size, space } from '../theme';
import type { Player } from '../types';
import type { Difficulty } from '../useSoloGame';
import { Header, Segmented, styles as ui } from '../ui';

const RANKED_AFTER = 5; // rated games before a player appears on the leaderboard (server/shared MIN_GAMES)

const HINTS: Record<Difficulty, string> = {
  easy: 'Thinks one move ahead and often slips. Good for learning.',
  medium: 'Plans a few moves ahead. A fair fight.',
  hard: 'Plans six moves ahead and rarely makes a mistake.',
};

/** Who you are, how you're doing, and every setting the app has. */
export function Profile({ me, difficulty, onDifficulty, muted, onMuted, tilt, onTilt, onSignOut, onBack }: {
  me: Player;
  difficulty: Difficulty;
  onDifficulty: (d: Difficulty) => void;
  muted: boolean;
  onMuted: (muted: boolean) => void;
  tilt: boolean;
  onTilt: (tilt: boolean) => void;
  onSignOut: () => void;
  onBack: () => void;
}) {
  const played = me.wins + me.losses + me.draws;
  const toGo = Math.max(0, RANKED_AFTER - played);
  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'You can sign back in with your email and password.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: onSignOut },
    ]);

  return (
    <View style={ui.screen}>
      <Header title="Profile" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.who}>
          <Avatar seed={me.avatar} gender={me.gender} size={88} />
          <Text style={styles.name}>{me.name}</Text>
          <Text style={styles.meta}>
            {me.city}, {me.region}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.stats}>
            <Stat value={String(me.rating)} label="Rating" />
            <Stat value={me.rank ? `#${me.rank}` : '–'} label="Rank" />
            <Stat value={`${me.wins}–${me.losses}–${me.draws}`} label="Won–lost–drawn" />
          </View>
          {!me.rank && toGo > 0 && (
            <View style={styles.progress}>
              <View style={styles.steps}>
                {Array.from({ length: RANKED_AFTER }, (_, i) => (
                  <View key={i} style={[styles.step, i < played && styles.stepDone]} />
                ))}
              </View>
              <Text style={styles.meta}>
                {toGo} more rated {toGo === 1 ? 'game' : 'games'} to get ranked
              </Text>
            </View>
          )}
        </View>

        <Group title="Settings">
          <Row icon={<Volume2 size={20} color={colors.ink} />} label="Sounds">
            <Toggle value={!muted} onChange={(on) => onMuted(!on)} label="Sounds" />
          </Row>
          <Divider />
          <Row icon={<Rotate3d size={20} color={colors.ink} />} label="3D tilt" detail="The board leans as you tilt your phone">
            <Toggle value={tilt} onChange={onTilt} label="3D tilt" />
          </Row>
          <Divider />
          <View style={styles.block}>
            <Row icon={<Cpu size={20} color={colors.ink} />} label="Computer level" />
            <Segmented
              value={difficulty}
              onChange={onDifficulty}
              options={[
                { value: 'easy', label: 'Easy' },
                { value: 'medium', label: 'Medium' },
                { value: 'hard', label: 'Hard' },
              ]}
            />
            <Text style={styles.meta}>{HINTS[difficulty]}</Text>
          </View>
        </Group>

        <Group title="Account">
          {me.email && (
            <>
              <Row icon={<Mail size={20} color={colors.muted} />} label={me.email} quiet />
              <Divider />
            </>
          )}
          <Pressable onPress={confirmSignOut} accessibilityRole="button" style={({ pressed }) => pressed && ui.dim}>
            <Row icon={<LogOut size={20} color={colors.danger} />} label="Sign out" danger />
          </Pressable>
        </Group>
      </ScrollView>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.meta}>{label}</Text>
    </View>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      <View style={[styles.card, styles.rows]}>{children}</View>
    </View>
  );
}

function Row({ icon, label, detail, quiet, danger, children }: {
  icon: ReactNode;
  label: string;
  detail?: string;
  quiet?: boolean;
  danger?: boolean;
  children?: ReactNode;
}) {
  return (
    <View style={styles.row}>
      {icon}
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, quiet && styles.quiet, danger && styles.danger]} numberOfLines={1}>
          {label}
        </Text>
        {detail && <Text style={styles.meta}>{detail}</Text>}
      </View>
      {children}
    </View>
  );
}

const Divider = () => <View style={styles.divider} />;

function Toggle({ value, onChange, label }: { value: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      accessibilityLabel={label}
      trackColor={{ false: colors.line, true: colors.accent }}
      thumbColor="#FFFFFF"
      ios_backgroundColor={colors.line}
    />
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.xl, paddingTop: space.s, paddingBottom: space.xxxl, gap: space.xl },
  who: { alignItems: 'center', gap: space.xs },
  name: { fontSize: size.heading, color: colors.ink, fontFamily: fonts.bold, marginTop: space.s },
  meta: { fontSize: size.meta, color: colors.muted, fontFamily: fonts.medium },
  card: { backgroundColor: colors.tint, borderRadius: 20, padding: space.l, gap: space.l },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center', gap: space.xs },
  statValue: { fontSize: size.heading, color: colors.ink, fontFamily: fonts.bold },
  progress: { alignItems: 'center', gap: space.s },
  steps: { flexDirection: 'row', gap: space.xs, alignSelf: 'stretch' },
  step: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line },
  stepDone: { backgroundColor: colors.accent },
  group: { gap: space.s },
  groupTitle: { fontSize: size.meta, color: colors.muted, fontFamily: fonts.medium, marginLeft: space.xs },
  rows: { paddingVertical: space.xs, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 48 },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { fontSize: size.body, color: colors.ink, fontFamily: fonts.medium },
  quiet: { color: colors.muted },
  danger: { color: colors.danger },
  block: { gap: space.m, paddingBottom: space.m },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: space.xs },
});
