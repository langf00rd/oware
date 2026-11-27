// Typed doorway to the shared rules and computer opponent (plain JS in ../shared, also run by the server).
import * as rules from '../../shared/oware.js';
import * as ai from '../../shared/bot.js';
import type { GameState } from './types';

export const newGame = rules.newGame as unknown as () => GameState;
export const legalMoves = rules.legalMoves as unknown as (state: GameState) => number[];
export const applyMove = rules.applyMove as unknown as (state: GameState, pit: number) => GameState;
export const bestMove = ai.bestMove as unknown as (state: GameState, depth?: number) => number;
