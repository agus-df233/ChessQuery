import type { GameView } from '../../api/gameTypes';

/**
 * Estado de la partida apenas juego, antes de que responda el servidor: la jugada se ve al instante, mi reloj se
 * detiene en lo que llevaba (más el incremento) y corre el del rival. Conserva la versión del estado anterior y queda
 * marcado `pending`: la respuesta del servidor (versión siguiente) lo reemplaza, y si la rechaza se vuelve atrás.
 * El servidor sigue siendo el que manda: vuelve a validar la jugada y recalcula los relojes.
 */
export const withMyMove = (g: GameView, uci: string, next: { fen: string; san: string }, elapsedMs: number): GameView => {
  const white = g.sideToMove === 'WHITE';
  const side = white ? g.white : g.black;
  const mine = { ...side, clockMs: Math.max(0, side.clockMs - Math.max(0, elapsedMs)) + g.incrementSeconds * 1000 };
  return {
    ...g,
    fen: next.fen,
    moves: [...g.moves, uci],
    san: [...g.san, next.san],
    ply: g.ply + 1,
    sideToMove: white ? 'BLACK' : 'WHITE',
    white: white ? mine : g.white,
    black: white ? g.black : mine,
    pending: true,
  };
};
