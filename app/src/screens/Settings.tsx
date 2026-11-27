import { Alert, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import type { Difficulty } from '../useSoloGame';
import { Button, Header, Segmented, styles as ui } from '../ui';

const HINTS: Record<Difficulty, string> = {
  easy: 'Thinks one move ahead and often slips. Good for learning.',
  medium: 'Plans a few moves ahead. A fair fight.',
  hard: 'Plans six moves ahead and rarely makes a mistake.',
};

export function Settings({ difficulty, onDifficulty, email, onSignOut, onBack }: {
  difficulty: Difficulty;
  onDifficulty: (d: Difficulty) => void;
  email: string | null;
  onSignOut: () => void;
  onBack: () => void;
}) {
  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'You can sign back in with your email and password.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: onSignOut },
    ]);

  return (
    <View style={ui.screen}>
      <Header title="Settings" onBack={onBack} />
      <View style={styles.body}>
        <Text style={styles.label}>Computer difficulty</Text>
        <Segmented
          value={difficulty}
          onChange={onDifficulty}
          options={[
            { value: 'easy', label: 'Easy' },
            { value: 'medium', label: 'Medium' },
            { value: 'hard', label: 'Hard' },
          ]}
        />
        <Text style={ui.caption}>{HINTS[difficulty]}</Text>

        <Text style={[styles.label, styles.section]}>Account</Text>
        {email && <Text style={ui.caption}>Signed in as {email}</Text>}
        <Button label="Sign out" variant="outline" onPress={confirmSignOut} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 12, gap: 12 },
  label: { fontSize: 17, color: colors.ink, fontFamily: fonts.semibold },
  section: { marginTop: 28 },
});
