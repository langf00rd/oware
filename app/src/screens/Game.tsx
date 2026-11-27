import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../Avatar';
import { Board } from '../Board';
import { feedback } from '../feedback';
import { colors, fonts } from '../theme';
import type { Opponent, PlayerCard, Room, Seat } from '../types';
import { Button, styles as ui } from '../ui';

export function Game({ room, onMove, onRematch, onLeave }: {
  room: Room;
  onMove: (pit: number) => void;
  onRematch: () => void;
  onLeave: () => void;
}) {
  const { game, seat, opponent, players } = room;
  const watching = seat === null;
  const view: Seat = seat ?? 0; // spectators see the board from the first player's side
  const top = players[1 - view];
  const bottom = players[view];
  const topName = top?.name ?? 'Opponent';
  const bottomName = watching ? (bottom?.name ?? 'Player') : 'You';

  // Follow what's on screen, not the server: while a move is being sown, it's still the mover's turn.
  const [mover, setMover] = useState<Seat | null>(null);
  const [leaving, setLeaving] = useState(false); // board folds shut, then we go home
  const settled = mover === null;
  const turn = mover ?? game.turn;
  const live = !leaving && (!game.result || !settled);
  const match = useMatchNumber(game);
  useTurnChime(mover, !watching && live && game.turn === view, view);

  const leave = () => setLeaving(true);
  const confirmLeave = () => {
    if (game.result || watching) return leave();
    Alert.alert('Leave this game?', room.vsBot ? undefined : 'Leaving a live game counts as a loss.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: leave },
    ]);
  };

  return (
    <View style={styles.game}>
      <View style={styles.labelRow}>
        <Pressable onPress={confirmLeave} hitSlop={16} accessibilityLabel="Leave game" style={styles.close}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
        <TurnLabel
          player={room.vsBot ? null : top}
          name={topName}
          turnText={`${topName}'s turn`}
          active={live && turn !== view}
          note={watching ? null : opponentNote(opponent)}
        />
        {room.spectators > 0 && <Text style={styles.watchers}>{room.spectators} watching</Text>}
      </View>

      {/* A new key per match remounts the board, so it starts closed and opens again on every rematch. */}
      <Board key={match} game={game} seat={view} legal={watching ? [] : room.legal} onMove={onMove}
        onMoverChange={setMover} closing={leaving} onClosed={onLeave} />

      <View style={styles.labelRow}>
        <TurnLabel
          player={bottom}
          name={bottomName}
          turnText={watching ? `${bottomName}'s turn` : 'Your turn'}
          active={live && turn === view}
        />
      </View>

      {game.result && settled && !leaving && <ResultCard room={room} onRematch={onRematch} onLeave={leave} />}
    </View>
  );
}

/**
 * Chimes once the other side's seeds have settled and it's your move: never for your own move,
 * and not when a game opens on your move.
 */
function useTurnChime(mover: Seat | null, myTurn: boolean, view: Seat) {
  const lastMover = useRef<Seat | null>(null);
  useEffect(() => {
    if (mover !== null) {
      lastMover.current = mover; // a move is being sown; remember whose
      return;
    }
    if (lastMover.current === 1 - view && myTurn) feedback.yourTurn();
    lastMover.current = null;
  }, [mover, myTurn, view]);
}

/** Counts matches: a fresh board (no moves yet) after one that had moves means a rematch started. */
function useMatchNumber(game: Room['game']) {
  const matches = useRef(0);
  const wasFresh = useRef(true);
  const fresh = game.lastMove === null;
  if (fresh && !wasFresh.current) matches.current++;
  wasFresh.current = fresh;
  return matches.current;
}

function opponentNote(opponent: Opponent) {
  if (opponent === 'away') return 'disconnected';
  if (opponent === 'left') return 'left';
  return null;
}

/** A bright, gently breathing pill for whoever is to play; a quiet name otherwise. */
export function TurnLabel({ player, name, turnText, active, note }: {
  player: PlayerCard | null;
  name: string;
  turnText: string;
  active: boolean;
  note?: string | null;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!active) return;
    const breathe = (toValue: number) =>
      Animated.timing(scale, { toValue, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([breathe(1.08), breathe(1)]));
    loop.start();
    return () => {
      loop.stop();
      scale.setValue(1);
    };
  }, [active, scale]);

  const avatar = player && <Avatar seed={player.avatar} gender={player.gender} size={28} />;
  if (!active) {
    return (
      <View style={styles.label}>
        {avatar}
        <Text style={styles.name}>{note ? `${name} · ${note}` : name}</Text>
      </View>
    );
  }
  return (
    <Animated.View style={[styles.pill, { transform: [{ scale }] }]}>
      {avatar}
      <Text style={styles.pillText}>{turnText}</Text>
    </Animated.View>
  );
}

function ResultCard({ room, onRematch, onLeave }: { room: Room; onRematch: () => void; onLeave: () => void }) {
  const { game, seat, opponent, players, ratings } = room;
  const { winner, reason } = game.result!;
  const view: Seat = seat ?? 0;
  const watching = seat === null;
  const winnerName = winner === null ? null : (players[winner]?.name ?? 'Computer');

  const headline =
    winner === null ? "It's a draw" : watching ? `${winnerName} wins!` : winner === seat ? 'You win!' : 'You lose';
  const why =
    reason === 'stalled'
      ? 'No captures in 100 moves'
      : reason === 'forfeit'
        ? `${players[winner === 0 ? 1 : 0]?.name ?? 'A player'} left the game`
        : null;
  const myRating = !watching && ratings && players[view] ? `Rating ${players[view].rating} (${signed(ratings[view])})` : null;

  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!watching && winner === seat) feedback.won();
    else if (!watching && winner !== null) feedback.lost();
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }).start();
    // Once per result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pop]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });

  return (
    <View style={styles.overlay}>
      <Animated.View style={[styles.card, { opacity: pop, transform: [{ scale }] }]}>
        <Text style={styles.headline}>{headline}</Text>
        <Text style={styles.finalScore}>
          {game.stores[view]} – {game.stores[1 - view]}
        </Text>
        {why && <Text style={ui.caption}>{why}</Text>}
        {myRating && <Text style={styles.rating}>{myRating}</Text>}
        <View style={[ui.stack, styles.cardButtons]}>
          {!watching && opponent === 'connected' && reason !== 'forfeit' && <Button label="Play again" onPress={onRematch} />}
          <Button label="Home" variant="ghost" onPress={onLeave} />
        </View>
      </Animated.View>
    </View>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

const styles = StyleSheet.create({
  game: { flex: 1, paddingHorizontal: 12, paddingBottom: 4 },
  labelRow: { height: 52, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', left: 4, padding: 8 },
  closeText: { fontSize: 20, color: colors.muted },
  watchers: { position: 'absolute', right: 8, fontSize: 13, color: colors.muted, fontFamily: fonts.medium },
  label: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 17, color: colors.muted, fontFamily: fonts.medium },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    paddingLeft: 6,
    paddingRight: 18,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillText: { fontSize: 17, color: colors.ink, fontFamily: fonts.semibold },

  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  card: {
    backgroundColor: colors.bg,
    borderRadius: 28,
    paddingVertical: 28,
    paddingHorizontal: 32,
    alignItems: 'center',
    gap: 2,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
  headline: { fontSize: 40, color: colors.ink, fontFamily: fonts.bold, textAlign: 'center' },
  finalScore: { fontSize: 22, color: colors.muted, fontFamily: fonts.semibold, marginBottom: 4 },
  rating: { fontSize: 16, color: colors.ink, fontFamily: fonts.semibold, marginTop: 6 },
  cardButtons: { marginTop: 16, width: 200 },
});
