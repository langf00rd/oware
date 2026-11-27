import { useEffect, useRef, useState } from 'react';
import { applyMove, bestMove, legalMoves, newGame } from './engine';
import { prepareReminders } from './reminders';
import type { GameState, PlayerCard, Room, Seat } from './types';

const YOU: Seat = 0;
const COMPUTER: Seat = 1;
const THINK_MS = 300; // the board's replay adds the real one-second pause before the computer's seeds move

export type Difficulty = 'easy' | 'medium' | 'hard';

/** How far ahead the computer looks, and how often it just plays any house instead. */
const LEVELS: Record<Difficulty, { depth: number; slip: number }> = {
  easy: { depth: 1, slip: 0.35 },
  medium: { depth: 3, slip: 0.1 },
  hard: { depth: 6, slip: 0 },
};

const COMPUTER_CARD: PlayerCard = {
  id: 'computer',
  name: 'Computer',
  gender: 'm',
  region: '',
  city: '',
  avatar: 'computer',
  rating: 0,
};

function computerMove(game: GameState, difficulty: Difficulty) {
  const { depth, slip } = LEVELS[difficulty];
  const moves = legalMoves(game);
  if (Math.random() < slip) return moves[Math.floor(Math.random() * moves.length)];
  return bestMove(game, depth);
}

/** A game against the computer, played entirely on the phone: no server, works offline. */
export function useSoloGame(me: PlayerCard | null, difficulty: Difficulty) {
  const [game, setGame] = useState<GameState | null>(null);
  const [starter, setStarter] = useState<Seat>(YOU);
  const latest = useRef(game);
  latest.current = game;

  useEffect(() => {
    if (!game || game.result || game.turn !== COMPUTER) return;
    const timer = setTimeout(() => setGame((g) => g && applyMove(g, computerMove(g, difficulty))), THINK_MS);
    return () => clearTimeout(timer);
  }, [game, difficulty]);

  const room: Room | null = game && {
    code: '',
    seat: YOU,
    game,
    legal: game.turn === YOU ? legalMoves(game) : [],
    opponent: 'connected',
    presence: ['connected', 'connected'],
    players: [me, COMPUTER_CARD],
    spectators: 0,
    isPublic: false,
    ratings: null,
    vsBot: true,
  };

  return {
    room,
    start: () => {
      setStarter(YOU);
      setGame(newGame());
      prepareReminders(); // asks once whether we may say when it's your move
    },
    /**
     * Plays the computer's turn now instead of after its thinking pause, and returns the game.
     * Used when you leave the app: phones pause the app's timers in the background, so the move
     * is made before the reminder goes out. The board still shows it being sown when you return.
     */
    finishComputerTurn: (): GameState | null => {
      let g = latest.current;
      while (g && !g.result && g.turn === COMPUTER) g = applyMove(g, computerMove(g, difficulty));
      latest.current = g;
      setGame(g);
      return g;
    },
    move: (pit: number) =>
      setGame((g) => (g && g.turn === YOU && legalMoves(g).includes(pit) ? applyMove(g, pit) : g)),
    rematch: () => {
      const next: Seat = starter === YOU ? COMPUTER : YOU; // take turns going first
      setStarter(next);
      setGame({ ...newGame(), turn: next });
    },
    leave: () => setGame(null),
  };
}
