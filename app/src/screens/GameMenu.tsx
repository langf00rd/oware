import { useEffect, useRef, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { feedback } from '../feedback';
import { colors, fonts } from '../theme';
import type { Opponent, Room } from '../types';
import { Button, Sheet, styles as ui } from '../ui';

/** The three-bar button that opens the game menu. */
export function MenuButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={16} accessibilityRole="button" accessibilityLabel="Game menu" style={styles.menuButton}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={styles.bar} />
      ))}
    </Pressable>
  );
}

/**
 * The game's code, a way to invite a dropped-out opponent back (the server only gives their seat
 * back to them; anyone else with the code can only watch), and leaving.
 */
export function GameMenu({ visible, room, onClose, onLeave }: {
  visible: boolean;
  room: Room;
  onClose: () => void;
  onLeave: () => void;
}) {
  const watching = room.seat === null;
  const forfeits = !watching && !room.vsBot && !room.game.result && room.opponent !== 'waiting';
  const them = room.seat === null ? null : room.players[1 - room.seat];
  const share = () =>
    Share.share({
      message: watching
        ? `Watch an Oware game: open Oware, tap "Have a code?" and enter ${room.code}.`
        : `Come back to our Oware game: open Oware, tap "Have a code?" and enter ${room.code}.`,
    });

  return (
    <Sheet visible={visible} title={room.vsBot ? 'Game' : 'Game code'} onClose={onClose}>
      {!room.vsBot && (
        <>
          <Text style={styles.code} selectable>
            {room.code}
          </Text>
          <Text style={ui.caption}>
            {watching
              ? 'Anyone with this code can watch.'
              : `If ${them?.name ?? 'your opponent'} drops out, they can rejoin with this code. Anyone else can only watch.`}
          </Text>
          <Button label={watching ? 'Share code' : 'Invite back'} onPress={share} />
        </>
      )}
      {forfeits && <Text style={ui.caption}>Leaving a live game counts as a loss.</Text>}
      <Button
        label={watching ? 'Stop watching' : 'Leave game'}
        variant="outline"
        onPress={() => {
          onClose();
          onLeave();
        }}
      />
      <Button label="Back to game" variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

type Tone = 'warning' | 'danger' | 'success';
type Notice = { text: string; sticky: boolean; tone: Tone };
const BRIEF_MS = 3500;

/**
 * Tells everyone in the room when a player loses connection, leaves, or comes back. Your own
 * connection is shown separately ("Reconnecting…"), so only the other players are announced.
 */
export function usePresenceNotice(room: Room): Notice | null {
  const [notice, setNotice] = useState<Notice | null>(null);
  const before = useRef(room.presence);
  const [p0, p1] = room.presence;

  useEffect(() => {
    const was = before.current;
    before.current = room.presence;
    room.presence.forEach((now, seat) => {
      if (seat === room.seat || now === was[seat]) return;
      const name = room.players[seat]?.name ?? 'Your opponent';
      const next = noticeFor(name, was[seat], now);
      if (!next) return;
      if (next.sticky || now === 'left') feedback.alert();
      setNotice(next);
    });
    // Only a change in someone's connection matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p0, p1]);

  useEffect(() => {
    if (!notice || notice.sticky) return;
    const timer = setTimeout(() => setNotice(null), BRIEF_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  return notice;
}

function noticeFor(name: string, was: Opponent, now: Opponent): Notice | null {
  if (now === 'away') return { text: `${name} lost connection. Waiting for them to come back…`, sticky: true, tone: 'warning' };
  if (now === 'left') return { text: `${name} left the game.`, sticky: false, tone: 'danger' };
  if (now === 'connected' && was === 'away') return { text: `${name} is back.`, sticky: false, tone: 'success' };
  return null;
}

/** The notice itself, over the top of the board: amber for a dropped connection, red for leaving, green for coming back. */
export function PresenceBanner({ notice }: { notice: Notice }) {
  const dark = notice.tone === 'warning'; // white text doesn't read on amber
  return (
    <View style={[styles.banner, { backgroundColor: colors[notice.tone] }]} accessibilityLiveRegion="polite" accessibilityRole="alert">
      <Text style={[styles.bannerText, dark && { color: colors.ink }]}>{notice.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  menuButton: { position: 'absolute', left: 4, padding: 10, gap: 4 },
  bar: { width: 20, height: 2.5, borderRadius: 2, backgroundColor: colors.muted },
  code: { fontSize: 40, letterSpacing: 8, color: colors.ink, fontFamily: fonts.bold, textAlign: 'center' },
  banner: {
    position: 'absolute',
    top: 60,
    left: 24,
    right: 24,
    alignItems: 'center',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    zIndex: 10,
    elevation: 10,
  },
  bannerText: { color: '#FFFFFF', fontSize: 15, fontFamily: fonts.semibold, textAlign: 'center' },
});
