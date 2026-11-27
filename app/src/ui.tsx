import { useState, type ReactNode } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { colors, fonts } from './theme';

export function Button({ label, onPress, disabled, variant = 'solid', icon, detail }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'solid' | 'outline' | 'ghost';
  /** An icon before the label, given the button's text colour. */
  icon?: (color: string) => ReactNode;
  /** A quiet note after the label, e.g. the computer's level. */
  detail?: string;
}) {
  const ink = variant === 'solid' ? colors.bg : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      style={({ pressed }) => [styles.button, styles[variant], (pressed || disabled) && styles.dim]}
    >
      {icon?.(ink)}
      <Text style={[styles.buttonText, { color: ink }]}>{label}</Text>
      {detail && <Text style={[styles.buttonDetail, { color: ink }]}>{detail}</Text>}
    </Pressable>
  );
}

/** A centred pop-up card over a dimmed screen. Tapping outside closes it. */
export function Sheet({ visible, title, onClose, children }: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior="padding">
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>{title}</Text>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A select field: shows the choice, opens a list to pick from. */
export function Select({ label, value, options, onChange, disabled }: {
  label: string;
  value: string | null;
  options: string[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.toLowerCase().includes(q)) : options;
  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ?? 'not chosen'}`}
        style={[styles.field, disabled && styles.dim]}
      >
        <Text style={value ? styles.fieldValue : styles.fieldPlaceholder}>{value ?? label}</Text>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>
      <Sheet visible={open} title={label} onClose={close}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={`Search ${label.toLowerCase()}`}
          placeholderTextColor={colors.muted}
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="done"
          onSubmitEditing={() => {
            if (shown.length === 1) {
              onChange(shown[0]);
              close();
            }
          }}
          style={styles.search}
        />
        <FlatList
          style={styles.list}
          data={shown}
          keyExtractor={(o) => o}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={[styles.caption, styles.noMatch]}>No matches</Text>}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                onChange(item);
                close();
              }}
              style={({ pressed }) => [styles.option, item === value && styles.optionOn, pressed && styles.dim]}
            >
              <Text style={styles.optionText}>{item}</Text>
            </Pressable>
          )}
        />
      </Sheet>
    </>
  );
}

/** A row of mutually exclusive choices. */
export function Segmented<T extends string>({ value, options, onChange }: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => onChange(o.value)}
          accessibilityRole="button"
          accessibilityState={{ selected: o.value === value }}
          style={[styles.segment, o.value === value && styles.segmentOn]}
        >
          <Text style={[styles.segmentText, o.value === value && styles.segmentTextOn]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A large chevron that goes back a screen; 44pt to tap. */
export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Back"
      style={({ pressed }) => [styles.backButton, pressed && styles.dim]}
    >
      <ChevronLeft size={32} strokeWidth={2.25} color={colors.ink} />
    </Pressable>
  );
}

/** Back chevron + title, for the secondary screens. */
export function Header({ title, onBack, right }: { title: string; onBack: () => void; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      <BackButton onPress={onBack} />
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={styles.headerSide}>{right}</View>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  /** Keeps screens phone-width and centred on tablets; phones fill it edge to edge. */
  column: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28, padding: 32 },
  stack: { width: 240, gap: 12 },
  title: { fontSize: 64, color: colors.ink, fontFamily: fonts.bold },
  caption: { fontSize: 15, color: colors.muted, fontFamily: fonts.medium, textAlign: 'center' },
  label: { fontSize: 14, color: colors.muted, fontFamily: fonts.semibold },
  error: { color: colors.danger, textAlign: 'center', fontSize: 14, fontFamily: fonts.medium },

  button: {
    flexDirection: 'row',
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solid: { backgroundColor: colors.ink },
  outline: { borderWidth: 1.5, borderColor: colors.ink },
  ghost: {},
  dim: { opacity: 0.4 },
  buttonText: { color: colors.bg, fontSize: 17, fontFamily: fonts.semibold },
  buttonTextInk: { color: colors.ink },
  buttonDetail: { fontSize: 13, fontFamily: fonts.medium, opacity: 0.6 },

  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(59, 36, 20, 0.35)' },
  sheet: {
    width: 310,
    maxHeight: '75%',
    backgroundColor: colors.bg,
    borderRadius: 28,
    padding: 24,
    gap: 16,
    alignItems: 'stretch',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
  sheetTitle: { fontSize: 22, color: colors.ink, fontFamily: fonts.bold, textAlign: 'center' },

  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: colors.ink,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  fieldValue: { fontSize: 17, color: colors.ink, fontFamily: fonts.semibold },
  fieldPlaceholder: { fontSize: 17, color: colors.muted, fontFamily: fonts.medium },
  chevron: { fontSize: 16, color: colors.muted },
  list: { flexGrow: 0 },
  search: {
    borderWidth: 1.5,
    borderColor: colors.ink,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.ink,
    fontFamily: fonts.medium,
  },
  noMatch: { paddingVertical: 16 },
  option: { paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12 },
  optionOn: { backgroundColor: 'rgba(233, 162, 59, 0.25)' },
  optionText: { fontSize: 17, color: colors.ink, fontFamily: fonts.medium },

  segmented: { flexDirection: 'row', borderWidth: 1.5, borderColor: colors.ink, borderRadius: 16, padding: 3 },
  segment: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  segmentOn: { backgroundColor: colors.ink },
  segmentText: { fontSize: 15, color: colors.ink, fontFamily: fonts.semibold },
  segmentTextOn: { color: colors.bg },

  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 52 },
  headerSide: { width: 44, alignItems: 'center' },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 20, color: colors.ink, fontFamily: fonts.bold },
});
