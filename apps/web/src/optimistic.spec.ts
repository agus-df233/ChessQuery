import { describe, expect, it } from 'vitest';
import type { GameView } from './api/gameTypes';
import { withMyMove } from './components/game/optimistic';
import { INITIAL_FEN, playUci } from './lib/chess';

const side = (playerId: number, clockMs: number) => ({ playerId, name: `J${playerId}`, ratingBefore: 1500, ratingAfter: null, clockMs });
const game = (extra: Partial<GameView> = {}): GameView => ({
  id: 1, status: 'ACTIVE', white: side(1, 60_000), black: side(2, 60_000), challengerId: 1, initialSeconds: 60,
  incrementSeconds: 2, category: 'BULLET', rated: true, fen: INITIAL_FEN, moves: [], san: [], ply: 0, sideToMove: 'WHITE',
  drawOfferBy: null, result: null, termination: null, terminationLabel: null, version: 4, createdAt: '', finishedAt: null, ...extra,
});

describe('playUci', () => {
  it('juega en UCI, incluida la coronación elegida', () => {
    expect(playUci(INITIAL_FEN, 'e2e4')?.san).toBe('e4');
    expect(playUci('8/P7/8/8/8/8/8/k6K w - - 0 1', 'a7a8n')?.san).toBe('a8=N');
  });

  it('una jugada ilegal o mal escrita devuelve null', () => {
    expect(playUci(INITIAL_FEN, 'e2e5')).toBeNull();
    expect(playUci(INITIAL_FEN, 'e7e5')).toBeNull(); // no es el turno de las negras
    expect(playUci(INITIAL_FEN, 'zz')).toBeNull();
  });
});

describe('withMyMove (jugada optimista)', () => {
  it('dibuja la jugada, pasa el turno y detiene mi reloj con lo que llevaba más el incremento', () => {
    const next = playUci(INITIAL_FEN, 'e2e4')!;
    const g = withMyMove(game(), 'e2e4', next, 1_500);
    expect(g.fen).toBe(next.fen);
    expect(g.moves).toEqual(['e2e4']);
    expect(g.san).toEqual(['e4']);
    expect(g.ply).toBe(1);
    expect(g.sideToMove).toBe('BLACK');
    expect(g.white.clockMs).toBe(60_000 - 1_500 + 2_000);
    expect(g.black.clockMs).toBe(60_000); // el del rival no cambia: empieza a correr
    expect(g.version).toBe(4); // la versión del servidor manda: la respuesta (5) lo reemplaza
    expect(g.pending).toBe(true);
  });

  it('con negras descuenta su reloj, y nunca baja de cero (más el incremento)', () => {
    const fen = playUci(INITIAL_FEN, 'e2e4')!.fen;
    const g = withMyMove(game({ fen, sideToMove: 'BLACK', black: side(2, 800) }), 'e7e5', playUci(fen, 'e7e5')!, 5_000);
    expect(g.black.clockMs).toBe(2_000);
    expect(g.white.clockMs).toBe(60_000);
    expect(g.sideToMove).toBe('WHITE');
  });

  it('un reloj del cliente adelantado no suma tiempo', () => {
    const g = withMyMove(game(), 'e2e4', playUci(INITIAL_FEN, 'e2e4')!, -300);
    expect(g.white.clockMs).toBe(62_000);
  });
});
