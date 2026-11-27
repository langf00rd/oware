import { Share, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import { Button, styles as ui } from '../ui';

export function Lobby({ code, isPublic, onCancel }: { code: string; isPublic: boolean; onCancel: () => void }) {
  return (
    <View style={ui.center}>
      <Text style={ui.caption}>{isPublic ? 'Listed in live games. Or share this code:' : 'Share this code'}</Text>
      <Text style={styles.code} selectable>{code}</Text>
      <View style={ui.stack}>
        <Button label="Share" onPress={() => Share.share({ message: `Play Oware with me. Code: ${code}` })} />
        <Button label="Cancel" variant="ghost" onPress={onCancel} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  code: { fontSize: 48, letterSpacing: 10, color: colors.ink, marginTop: -16, fontFamily: fonts.bold },
});
