import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { request } from '../api';
import { colors, fonts } from '../theme';
import type { Credentials, Player } from '../types';
import { Button, styles as ui } from '../ui';

export const MIN_PASSWORD = 8;
export const credentialsOk = ({ email, password }: Credentials) =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) && password.length >= MIN_PASSWORD;

/** Email + password inputs, shared by sign-up, sign-in and "secure your account". */
export function CredentialFields({ value, onChange, newPassword }: {
  value: Credentials;
  onChange: (value: Credentials) => void;
  newPassword?: boolean;
}) {
  return (
    <>
      <TextInput
        value={value.email}
        onChangeText={(email) => onChange({ ...value, email })}
        placeholder="Email"
        placeholderTextColor={colors.muted}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType={newPassword ? 'username' : 'emailAddress'}
        style={styles.input}
      />
      <TextInput
        value={value.password}
        onChangeText={(password) => onChange({ ...value, password })}
        placeholder={newPassword ? `Password (${MIN_PASSWORD}+ characters)` : 'Password'}
        placeholderTextColor={colors.muted}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={newPassword ? 'new-password' : 'current-password'}
        textContentType={newPassword ? 'newPassword' : 'password'}
        style={styles.input}
      />
    </>
  );
}

/** Signing in on a new phone. */
export function SignIn({ onDone, onCreate }: { onDone: (player: Player, token: string) => void; onCreate: () => void }) {
  const [creds, setCreds] = useState<Credentials>({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const reply = await request({ t: 'login', email: creds.email.trim(), password: creds.password }, 'signed-in');
      onDone(reply.player, reply.token);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <Form title="Welcome back">
      <CredentialFields value={creds} onChange={setCreds} />
      {error && <Text style={ui.error}>{error}</Text>}
      <Button label={busy ? 'Signing in…' : 'Sign in'} onPress={submit} disabled={busy || !creds.email || !creds.password} />
      <Pressable onPress={onCreate} hitSlop={8} accessibilityRole="button">
        <Text style={styles.link}>New here? Create an account</Text>
      </Pressable>
    </Form>
  );
}

/** One-time step for players who joined before accounts existed. */
export function SecureAccount({ me, token, onDone }: {
  me: Player;
  token: string;
  onDone: (player: Player) => void;
}) {
  const [creds, setCreds] = useState<Credentials>({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const reply = await request({ t: 'set-account', token, email: creds.email.trim(), password: creds.password }, 'me');
      onDone(reply.player);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <Form title="Secure your account">
      <Text style={ui.caption}>
        Hi {me.name}! Add an email and password so you can sign in on another phone and keep your rating.
      </Text>
      <CredentialFields value={creds} onChange={setCreds} newPassword />
      {error && <Text style={ui.error}>{error}</Text>}
      <Button label={busy ? 'Saving…' : 'Save'} onPress={submit} disabled={busy || !credentialsOk(creds)} />
    </Form>
  );
}

function Form({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <KeyboardAvoidingView style={ui.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{title}</Text>
        <View style={styles.form}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 32, gap: 24 },
  title: { fontSize: 30, color: colors.ink, fontFamily: fonts.bold, textAlign: 'center' },
  form: { gap: 12 },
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
  link: { fontSize: 15, color: colors.ink, fontFamily: fonts.semibold, textAlign: 'center', textDecorationLine: 'underline' },
});
