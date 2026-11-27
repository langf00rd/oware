import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { request } from '../api';
import { Board } from '../Board';
import { applyMove, newGame } from '../engine';
import { colors, fonts } from '../theme';
import type { GameState, PastGame, Seat } from '../types';
import { Header, styles as ui } from '../ui';
import { TurnLabel } from './Game';

const BETWEEN_MOVES_MS = 500; // a beat after the seeds settle before the next move plays

/** Watch one of your finished friend games again, move by move. */
export function Replay({ game, token, tilt, onBack }: { game: PastGame; token: string; tilt: boolean; onBack: () => void }) {
  const [states, setStates] = useState<GameState[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    request({ t: 'replay', token, id: game.id }, 'replay')
      .then((r) => live && setStates(rebuild(r.game.moves)))
      .catch((err: Error) => live && setError(err.message));
    return () => {
      live = false;
    };
  }, [game.id, token]);

  if (!states) {
    return (
      <View style={ui.screen}>
        <Header title="Replay" onBack={onBack} />
        {error ? <Text style={[ui.error, styles.message]}>{error}</Text> : <ActivityIndicator color={colors.ink} style={styles.message} />}
      </View>
    );
  }
  return <Player game={game} states={states} tilt={tilt} onBack={onBack} />;
}

/** Every board from the opening to the last move. Houses 0-5 are the first seat's, so the first move says who started. */
function rebuild(moves: number[]): GameState[] {
  const states = [{ ...newGame(), turn: (moves[0] ?? 0) < 6 ? 0 : 1 } as GameState];
  for (const pit of moves) states.push(applyMove(states[states.length - 1], pit));
  return states;
}

function Player({ game, states, tilt, onBack }: { game: PastGame; states: GameState[]; tilt: boolean; onBack: () => void }) {
  const last = states.length - 1;
  const { seat, players } = game;
  const [index, setIndex] = useState(0); // moves shown so far
  const [playing, setPlaying] = useState(true);
  const [mover, setMover] = useState<Seat | null>(null);
  const [leaving, setLeaving] = useState(false);
  const waiting = useRef(false); // asked the board for the next move; it hasn't started sowing yet

  const onMoverChange = useCallback((m: Seat | null) => {
    if (m !== null) waiting.current = false;
    setMover(m);
  }, []);

  const busy = mover !== null || waiting.current;
  const step = (to: number) => {
    if (to > index) waiting.current = true; // forward steps animate; backward ones jump
    setIndex(to);
  };

  // Autoplay: once the seeds settle, play the next move.
  useEffect(() => {
    if (!playing || busy) return;
    if (index >= last) return setPlaying(false);
    const timer = setTimeout(() => step(index + 1), BETWEEN_MOVES_MS);
    return () => clearTimeout(timer);
    // step only reads index, which is a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, busy, index, last]);

  const togglePlay = () => {
    if (playing) return setPlaying(false);
    if (index >= last) setIndex(0); // from the end, start over
    setPlaying(true);
  };

  const state = states[index];
  const turn = mover ?? state.turn;
  const done = index === last;
  const them = players[1 - seat];

  return (
    <View style={styles.screen}>
      <View style={styles.labelRow}>
        <Pressable onPress={() => setLeaving(true)} hitSlop={16} accessibilityLabel="Close replay" style={styles.close}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
        <TurnLabel player={them} name={them.name} turnText={`${them.name}'s move`} active={!done && turn !== seat} />
      </View>

      <Board game={state} seat={seat} legal={[]} onMove={() => {}} onMoverChange={onMoverChange} closing={leaving} onClosed={onBack} tilt={tilt} />

      <View style={styles.labelRow}>
        <TurnLabel player={players[seat]} name="You" turnText="Your move" active={!done && turn === seat} />
      </View>

      <Text style={styles.caption}>{done ? summary(game) : index === 0 ? `${last} moves` : `Move ${index} of ${last}`}</Text>
      <View style={styles.controls}>
        <Control icon="back" a11y="Back one move" onPress={() => step(index - 1)} disabled={busy || playing || index === 0} />
        <Control icon={playing ? 'pause' : 'play'} a11y={playing ? 'Pause' : 'Play'} onPress={togglePlay} big />
        <Control icon="forward" a11y="Forward one move" onPress={() => step(index + 1)} disabled={busy || playing || done} />
      </View>
    </View>
  );
}

type Icon = 'play' | 'pause' | 'back' | 'forward';

function Control({ icon, a11y, onPress, disabled, big }: { icon: Icon; a11y: string; onPress: () => void; disabled?: boolean; big?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [styles.control, big && styles.controlBig, (pressed || disabled) && ui.dim]}
    >
      <ControlIcon icon={icon} color={big ? colors.bg : colors.ink} size={big ? 24 : 18} />
    </Pressable>
  );
}

/** Drawn rather than emoji, which iOS paints as blue boxes. */
function ControlIcon({ icon, color, size }: { icon: Icon; color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {icon === 'play' && <Path d="M7 4.5v15l12.5-7.5z" fill={color} />}
      {icon === 'pause' && (
        <>
          <Rect x={5.5} y={4.5} width={4.5} height={15} rx={1.2} fill={color} />
          <Rect x={14} y={4.5} width={4.5} height={15} rx={1.2} fill={color} />
        </>
      )}
      {icon === 'forward' && (
        <>
          <Path d="M5 4.5v15l11-7.5z" fill={color} />
          <Rect x={16.5} y={4.5} width={3} height={15} rx={1} fill={color} />
        </>
      )}
      {icon === 'back' && (
        <>
          <Path d="M19 4.5v15L8 12z" fill={color} />
          <Rect x={4.5} y={4.5} width={3} height={15} rx={1} fill={color} />
        </>
      )}
    </Svg>
  );
}

function summary({ seat, players, scores, winner, reason }: PastGame) {
  const score = `${scores[seat]}–${scores[1 - seat]}`;
  const headline = winner === null ? `Draw, ${score}` : winner === seat ? `You won ${score}` : `${players[1 - seat].name} won ${score}`;
  if (reason === 'forfeit') return `${headline} · ${winner === seat ? `${players[1 - seat].name} left` : 'you left'}`;
  if (reason === 'stalled') return `${headline} · no captures in 100 moves`;
  return headline;
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 12, paddingBottom: 8 },
  message: { marginTop: 40, paddingHorizontal: 32 },
  labelRow: { height: 52, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', left: 4, padding: 8 },
  closeText: { fontSize: 20, color: colors.muted },
  caption: { textAlign: 'center', fontSize: 15, color: colors.muted, fontFamily: fonts.semibold, marginBottom: 8 },
  controls: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 28 },
  control: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  controlBig: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.ink },
});
