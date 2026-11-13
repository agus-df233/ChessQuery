import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';
import type { AnnotatedView, DraftView } from './api/tournamentTypes';

expect.extend(axeMatchers);

/** Planillas (ADR-0003): leer jugadas a mano, la revisión de una foto leída, la publicación y la vista pública, con axe. */
const fx = vi.hoisted(() => {
  const ref = (playerId: number, name: string) => ({ playerId, name, title: null, rating: 1500 });
  const base = { tournamentId: 5, round: 1, board: 2, white: ref(11, 'Ana Soto'), black: ref(12, 'Luis Paz'), result: '1-0' };
  const flagged: DraftView = {
    ...base, status: 'DRAFT', source: 'OCR', flagged: 2, candidates: ['Bc4', 'Bb5', 'a4'], validMoves: ['e4', 'e5'],
    moves: [
      { index: 0, number: 1, color: 'WHITE', read: 'e4', san: 'e4', state: 'OK' },
      { index: 1, number: 1, color: 'BLACK', read: 'e5', san: 'e5', state: 'OK' },
      { index: 2, number: 2, color: 'WHITE', read: 'A4', san: null, state: 'FLAGGED' },
      { index: 3, number: 2, color: 'BLACK', read: 'Gc6', san: null, state: 'PENDING' },
    ],
  };
  const complete: DraftView = {
    ...flagged, flagged: null, candidates: [], validMoves: ['e4', 'e5', 'Bc4', 'Nc6'],
    moves: [...flagged.moves.slice(0, 2), { index: 2, number: 2, color: 'WHITE', read: 'A4', san: 'Bc4', state: 'FIXED' },
      { index: 3, number: 2, color: 'BLACK', read: 'Gc6', san: 'Nc6', state: 'CORRECTED' }],
  };
  const published: AnnotatedView = { ...base, moves: complete.validMoves, pgn: '[Event "X"]\n\n1. e4 e5 2. Bc4 Nc6 1-0', publishedAt: '2026-11-14T15:00:00Z' };
  return { flagged, complete, published, notFound: { status: 404, error: 'GAME_NOT_FOUND', message: 'no', timestamp: '' } };
});

vi.mock('./api/tournaments', () => ({
  tournamentsApi: {
    game: vi.fn(),
    ocr: vi.fn().mockResolvedValue({ ocrEnabled: true }),
    uploadScoresheet: vi.fn().mockResolvedValue(fx.flagged),
    fixMove: vi.fn().mockResolvedValue(fx.complete),
    publishGame: vi.fn().mockResolvedValue(fx.published),
    deleteGame: vi.fn().mockResolvedValue(undefined),
  },
  publicTournamentsApi: { game: vi.fn().mockResolvedValue(fx.published) },
}));

import { publicTournamentsApi, tournamentsApi } from './api/tournaments';
import { readMoves } from './lib/chess';
import { shrinkImage } from './lib/image';
import { PublicGamePage } from './pages/PublicGamePage';
import { ScoresheetPage } from './pages/ScoresheetPage';

const renderAt = (path: string, pattern: string, ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}><Routes><Route path={pattern} element={ui} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);

const PAGE = ['/club/torneos/5/rondas/1/mesas/2', '/club/torneos/:id/rondas/:round/mesas/:board'] as const;

describe('jugadas cargadas a mano', () => {
  it('lee PGN o texto en español o en inglés y avisa en qué jugada no calza', () => {
    expect(readMoves('1. e4 e5 2. Cf3 Cc6 3. Ab5 a6')).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6']);
    expect(readMoves('[White "Ana"]\n\n1. e4 {buena} e5 2. Nf3 Nc6 1-0')).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
    expect(readMoves('1.d4 d5 2.c4 dxc4 3.e3 b5 4.a4 c6 5.axb5 cxb5 6.Df3')).toHaveLength(11);
    expect(readMoves('1. e4 e5 2. Cf3 Cf6 3. Ac4 Ac5 4. 0-0 0-0')).toEqual(['e4', 'e5', 'Nf3', 'Nf6', 'Bc4', 'Bc5', 'O-O', 'O-O']);
    expect(() => readMoves('1. e4 e4')).toThrow('La jugada 1 de las negras («e4») no es legal en esa posición.');
  });

  it('si el navegador no puede achicar la foto, se sube la original', async () => {
    const file = new File(['x'], 'p.jpg', { type: 'image/jpeg' });
    expect(await shrinkImage(file)).toBe(file);
  });
});

describe('planilla de una mesa', () => {
  it('sin partida: foto (con aviso) o carga manual, que publica las jugadas en inglés', async () => {
    vi.mocked(tournamentsApi.game).mockRejectedValueOnce(fx.notFound);
    const { container } = renderAt(...PAGE, <ScoresheetPage />);
    expect(await screen.findByText(/se envía a un servicio externo \(Anthropic\) solo para leerla y no se guarda/)).toBeInTheDocument();
    expect(screen.getByLabelText('Foto de la planilla')).toHaveAttribute('capture', 'environment');
    fireEvent.change(screen.getByLabelText('Jugadas o PGN (en español o en inglés)'), { target: { value: '1. e4 e5 2. Ac4 Cc6' } });
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar partida' }));
    await waitFor(() => expect(tournamentsApi.publishGame).toHaveBeenCalledWith(5, 1, 2, ['e4', 'e5', 'Bc4', 'Nc6']));
  });

  it('una jugada mal escrita en la carga manual se avisa sin publicar', async () => {
    vi.mocked(tournamentsApi.game).mockRejectedValueOnce(fx.notFound);
    vi.mocked(tournamentsApi.publishGame).mockClear();
    renderAt(...PAGE, <ScoresheetPage />);
    fireEvent.change(await screen.findByLabelText('Jugadas o PGN (en español o en inglés)'), { target: { value: '1. e4 Zz9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar partida' }));
    expect(screen.getByRole('alert')).toHaveTextContent('La jugada 1 de las negras («Zz9») no es legal en esa posición.');
    expect(tournamentsApi.publishGame).not.toHaveBeenCalled();
  });

  it('foto leída: se elige la jugada marcada entre candidatos legales y se publica', async () => {
    vi.mocked(tournamentsApi.game).mockRejectedValueOnce(fx.notFound);
    const { container } = renderAt(...PAGE, <ScoresheetPage />);
    fireEvent.change(await screen.findByLabelText('Foto de la planilla'), { target: { files: [new File(['x'], 'p.jpg', { type: 'image/jpeg' })] } });
    expect(await screen.findByText(/la planilla dice «A4», que no es una jugada legal/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publicar partida' })).toBeDisabled();
    expect(screen.getByText('2. A4')).toBeInTheDocument(); // la marcada muestra lo que se leyó
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole('button', { name: 'Ac4' })); // candidato en español; se envía en inglés
    await waitFor(() => expect(tournamentsApi.fixMove).toHaveBeenCalledWith(5, 1, 2, 2, 'Bc4'));
    expect(await screen.findByText('corregida sola (decía «Gc6»)')).toBeInTheDocument();
    expect(screen.getByText('elegida por ti (decía «A4»)')).toBeInTheDocument();
    vi.mocked(tournamentsApi.game).mockResolvedValueOnce({ ...fx.complete, status: 'PUBLISHED' });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar partida' }));
    await waitFor(() => expect(tournamentsApi.publishGame).toHaveBeenCalledWith(5, 1, 2, ['e4', 'e5', 'Bc4', 'Nc6']));
    expect(await screen.findByText('Partida publicada')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver en la vista pública ↗' })).toHaveAttribute('href', '/torneos/5/partidas/1/2');
  });

  it('escribir otra jugada la traduce del español', async () => {
    vi.mocked(tournamentsApi.game).mockResolvedValueOnce(fx.flagged);
    vi.mocked(tournamentsApi.fixMove).mockClear();
    renderAt(...PAGE, <ScoresheetPage />);
    fireEvent.change(await screen.findByLabelText('Otra jugada (ej.: Cf3, exd5, O-O)'), { target: { value: 'Ab5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Usar' }));
    await waitFor(() => expect(tournamentsApi.fixMove).toHaveBeenCalledWith(5, 1, 2, 2, 'Bb5'));
  });

  it('pública: se reproduce y se descarga el PGN sin cuenta', async () => {
    const { container } = renderAt('/torneos/5/partidas/1/2', '/torneos/:id/partidas/:round/:board', <PublicGamePage />);
    expect(await screen.findByRole('heading', { name: 'Ana Soto vs Luis Paz' })).toBeInTheDocument();
    expect(screen.getByText('Ronda 1 · mesa 2 · 1-0')).toBeInTheDocument();
    expect(screen.getByText('Jugada 4 de 4: Cc6')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    vi.mocked(publicTournamentsApi.game).mockRejectedValueOnce(fx.notFound);
    renderAt('/torneos/5/partidas/9/9', '/torneos/:id/partidas/:round/:board', <PublicGamePage />);
    expect(await screen.findByText('Esa partida no está publicada')).toBeInTheDocument();
  });
});
