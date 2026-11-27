import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, StyleSheet, Text, View } from 'react-native';
import { clearReminders, remind } from '../reminders';
import { useKeepAwake } from 'expo-keep-awake';
import { Avatar } from '../Avatar';
import { Board } from '../Board';
import { feedback } from '../feedback';
import { colors, fonts } from '../theme';
import type { Opponent, PlayerCard, Room, Seat } from '../types';
import { Button, styles as ui } from '../ui';
import { GameMenu, MenuButton, PresenceBanner, usePresenceNotice } from './GameMenu';

export function Game({ room, tilt, onMove, onRematch, onLeave, onAway }: {
  room: Room;
  tilt: boolean;
  /** Computer games: finish the computer's turn now (you're leaving the app) and return the game. */
  onAway?: () => Room['game'] | null;
  onMove: (pit: number) => void;
  onRematch: () => void;
  onLeave: () => void;
}) {
  useKeepAwake(); // the screen stays on for the whole game, watching included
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
  const [menuOpen, setMenuOpen] = useState(false);
  const notice = usePresenceNotice(room);
  const settled = mover === null;
  const turn = mover ?? game.turn;
  const live = !leaving && (!game.result || !settled);
  const match = useMatchNumber(game);
  useTurnChime(mover, !watching && live && game.turn === view, view);
  useAwayReminder(onAway, !leaving && settled && !game.result && turn === view);

  const leave = () => setLeaving(true);

  return (
    <View style={styles.game}>
      <View style={styles.labelRow}>
        <MenuButton onPress={() => setMenuOpen(true)} />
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
        onMoverChange={setMover} closing={leaving} onClosed={onLeave} tilt={tilt} />

      <View style={styles.labelRow}>
        <TurnLabel
          player={bottom}
          name={bottomName}
          turnText={watching ? `${bottomName}'s turn` : 'Your turn'}
          active={live && turn === view}
        />
      </View>

      {notice && !leaving && <PresenceBanner notice={notice} />}
      {game.result && settled && !leaving && <ResultCard room={room} onRematch={onRematch} onLeave={leave} />}
      <GameMenu visible={menuOpen} room={room} onClose={() => setMenuOpen(false)} onLeave={leave} />
    </View>
  );
}

/**
 * Against the computer: if you switch apps or lock the phone before you've seen your move come
 * round, the computer finishes its turn and the phone tells you it's your move. Leaving while
 * it's plainly your move already sends nothing.
 */
function useAwayReminder(onAway: (() => Room['game'] | null) | undefined, seenYourMove: boolean) {
  const latest = useRef({ onAway, seenYourMove });
  latest.current = { onAway, seenYourMove };

  const enabled = Boolean(onAway);
  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') return clearReminders();
      if (state !== 'background' || !latest.current.onAway || latest.current.seenYourMove) return;
      const game = latest.current.onAway();
      if (!game) return;
      remind(game.result ? 'The game is over. Come back and see how it ended.' : 'The computer has played. Your move.');
    });
    return () => sub.remove();
  }, [enabled]);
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
  const change = !watching && ratings && players[view] ? ratings[view] : null;
  const tone = watching || winner === null ? null : winner === seat ? styles.good : styles.bad;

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
        <Text style={[styles.headline, tone]}>{headline}</Text>
        <Text style={styles.finalScore}>
          {game.stores[view]} – {game.stores[1 - view]}
        </Text>
        {why && <Text style={ui.caption}>{why}</Text>}
        {change !== null && (
          <Text style={styles.rating}>
            Rating {players[view]!.rating}{' '}
            <Text style={change > 0 ? styles.good : change < 0 ? styles.bad : null}>({signed(change)})</Text>
          </Text>
        )}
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
  good: { color: colors.success },
  bad: { color: colors.danger },
  finalScore: { fontSize: 22, color: colors.muted, fontFamily: fonts.semibold, marginBottom: 4 },
  rating: { fontSize: 16, color: colors.ink, fontFamily: fonts.semibold, marginTop: 6 },
  cardButtons: { marginTop: 16, width: 200 },
});
