import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { request, ServerError } from '../api';
import { Avatar, newSeeds } from '../Avatar';
import { REGIONS, REGION_NAMES } from '../places';
import { colors, fonts } from '../theme';
import type { Credentials, Gender, Player } from '../types';
import { Button, Segmented, Select, styles as ui } from '../ui';
import { CredentialFields, credentialsOk } from './Account';

const CHOICES = 8;
type Step = 0 | 1 | 2;
const STEPS = 3;

/** Which step holds the field a server error is about. */
const STEP_FOR: Record<string, Step> = { email: 0, password: 0, name: 1, gender: 1, avatar: 1, region: 2, city: 2 };

/** First launch, in three steps: account, who you are, where you play from. */
export function Onboarding({ onDone, onSignIn }: { onDone: (player: Player, token: string) => void; onSignIn: () => void }) {
  const [step, setStep] = useState<Step>(0);
  const [creds, setCreds] = useState<Credentials>({ email: '', password: '' });
  const [seeds, setSeeds] = useState(() => newSeeds(CHOICES));
  const [avatar, setAvatar] = useState(seeds[0]);
  const [gender, setGender] = useState<Gender>('m');
  const [name, setName] = useState('');
  const [region, setRegion] = useState<string | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = (next: Step) => {
    setError(null);
    setStep(next);
  };

  const shuffle = () => {
    const next = newSeeds(CHOICES);
    setSeeds(next);
    setAvatar(next[0]);
  };

  const submit = async () => {
    if (!region || !city) return;
    setBusy(true);
    setError(null);
    try {
      const reply = await request(
        { t: 'register', name: name.trim(), gender, region, city, avatar, email: creds.email.trim(), password: creds.password },
        'signed-in',
      );
      onDone(reply.player, reply.token);
    } catch (err) {
      // Send the player back to the step with the problem (e.g. a taken name or email).
      const field = err instanceof ServerError ? err.field : undefined;
      if (field && field in STEP_FOR) setStep(STEP_FOR[field]);
      setError((err as Error).message);
      setBusy(false);
    }
  };

  if (step === 0) {
    return (
      <Page step={0} title="Create your account">
        <CredentialFields value={creds} onChange={setCreds} newPassword />
        {error && <Text style={ui.error}>{error}</Text>}
        <Button label="Next" onPress={() => go(1)} disabled={!credentialsOk(creds)} />
        <Pressable onPress={onSignIn} hitSlop={8} accessibilityRole="button">
          <Text style={styles.link}>Already have an account? Sign in</Text>
        </Pressable>
      </Page>
    );
  }

  if (step === 1) {
    return (
      <Page step={1} title="Who are you?" onBack={() => go(0)}>
        <View style={styles.avatars}>
          <Avatar seed={avatar} gender={gender} size={120} />
          <View style={styles.choices}>
            {seeds.map((seed) => (
              <Pressable
                key={seed}
                onPress={() => setAvatar(seed)}
                accessibilityLabel="Choose this avatar"
                style={[styles.choice, seed === avatar && styles.choiceOn]}
              >
                <Avatar seed={seed} gender={gender} size={48} />
              </Pressable>
            ))}
          </View>
          <Pressable onPress={shuffle} hitSlop={8} accessibilityRole="button">
            <Text style={styles.link}>Shuffle avatars</Text>
          </Pressable>
        </View>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderTextColor={colors.muted}
          maxLength={20}
          autoCorrect={false}
          returnKeyType="next"
          onSubmitEditing={() => name.trim().length >= 2 && go(2)}
          style={styles.input}
        />
        <Segmented
          value={gender}
          onChange={setGender}
          options={[
            { value: 'm', label: 'Male' },
            { value: 'f', label: 'Female' },
          ]}
        />
        {error && <Text style={ui.error}>{error}</Text>}
        <Button label="Next" onPress={() => go(2)} disabled={name.trim().length < 2} />
      </Page>
    );
  }

  return (
    <Page step={2} title="Where do you play from?" onBack={() => go(1)}>
      <Text style={ui.caption}>You'll be ranked in your region and city too.</Text>
      <Select
        label="Region"
        value={region}
        options={REGION_NAMES}
        onChange={(r) => {
          setRegion(r);
          setCity(null);
        }}
      />
      <Select label="City" value={city} options={region ? REGIONS[region] : []} onChange={setCity} disabled={!region} />
      {error && <Text style={ui.error}>{error}</Text>}
      <Button label={busy ? 'Saving…' : "Let's play"} onPress={submit} disabled={!region || !city || busy} />
    </Page>
  );
}

/** One onboarding step: progress dots, an optional back arrow, a title and its fields. */
function Page({ step, title, onBack, children }: { step: Step; title: string; onBack?: () => void; children: ReactNode }) {
  return (
    <KeyboardAvoidingView style={ui.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.top}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={16} accessibilityLabel="Back">
            <Text style={styles.back}>←</Text>
          </Pressable>
        ) : (
          <View style={styles.backSpace} />
        )}
        <View style={styles.dots} accessibilityLabel={`Step ${step + 1} of ${STEPS}`}>
          {Array.from({ length: STEPS }, (_, i) => (
            <View key={i} style={[styles.dot, i <= step && styles.dotOn]} />
          ))}
        </View>
        <View style={styles.backSpace} />
      </View>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{title}</Text>
        <View style={styles.form}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, height: 48 },
  back: { fontSize: 24, color: colors.ink, width: 32 },
  backSpace: { width: 32 },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 28, height: 6, borderRadius: 3, backgroundColor: 'rgba(59, 36, 20, 0.15)' },
  dotOn: { backgroundColor: colors.accent },
  page: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingBottom: 32, gap: 24 },
  title: { fontSize: 30, color: colors.ink, fontFamily: fonts.bold, textAlign: 'center' },
  form: { gap: 12 },
  avatars: { alignItems: 'center', gap: 14, marginBottom: 8 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, maxWidth: 240 },
  choice: { borderRadius: 30, borderWidth: 3, borderColor: 'transparent', padding: 1 },
  choiceOn: { borderColor: colors.accent },
  link: { fontSize: 15, color: colors.ink, fontFamily: fonts.semibold, textAlign: 'center', textDecorationLine: 'underline' },
  input: {
    borderWidth: 1.5,
    borderColor: colors.ink,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 17,
    color: colors.ink,
    fontFamily: fonts.semibold,
  },
});
