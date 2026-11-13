import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';
import type { DemoView, RoomView } from './api/roomTypes';

expect.extend(axeMatchers);

/** Pizarra del docente: utilidades de ajedrez, el editor (analizar, armar, marcar, autoguardado) y la vista, con axe. */
const fx = vi.hoisted(() => {
  const demo: DemoView = {
    fen: '4k3/8/8/4P3/4K3/8/8/8 w - - 0 1', moves: ['Kd5', 'Kd7'], cursor: 1,
    position: '4k3/8/8/3KP3/8/8/8/8 b - - 1 1', marks: '{"arrows":[{"from":"e5","to":"e6"}],"squares":["d6"]}',
    note: 'La oposición', visible: true,
  };
  const room: RoomView = {
    id: 9, name: 'Taller', code: 'AB3K9Q', status: 'OPEN', boardCount: 1, maxPlayers: 10, initialSeconds: 300,
    incrementSeconds: 0, category: 'BLITZ', version: 4, organizer: true, myBoard: null, myGameId: null, members: [],
    boards: [{ boardNo: 1, white: null, black: null, game: null }], demo,
  };
  return { demo, room };
});

vi.mock('./api/rooms', () => ({
  roomsApi: {
    get: vi.fn().mockResolvedValue(fx.room),
    waitChange: vi.fn(() => new Promise(() => undefined)),
    demo: vi.fn().mockImplementation((_id: number, body: unknown) => Promise.resolve({ ...fx.room, demo: { ...fx.demo, ...(body as object) } })),
  },
  joinUrl: (code: string) => `http://localhost/app/salas?codigo=${code}`,
}));

import { roomsApi } from './api/rooms';
import { NO_MARKS, parseMarks } from './components/chess/Board';
import { PizarraEditor, PizarraView, numbered } from './components/room/Pizarra';
import { RoomDemoScreen } from './pages/RoomDemoScreen';
import { EXERCISES, fenOf, fenProblem, piecesOf, playLine, sanEn, sanEs, tryMove } from './lib/chess';

const wrap = (ui: React.ReactElement, path = '/') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}><Routes><Route path="/club/salas/:id/pizarra" element={ui} /><Route path="*" element={ui} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);

afterEach(() => { vi.useRealTimers(); vi.mocked(roomsApi.demo).mockClear(); });

describe('ajedrez en el navegador', () => {
  it('notación española, líneas, jugadas y posiciones armadas', () => {
    expect(sanEs('Nf3')).toBe('Cf3');
    expect(sanEs('exd8=Q+')).toBe('exd8=D+');
    expect(sanEs('O-O')).toBe('O-O');
    expect(sanEn('Txe8')).toBe('Rxe8');
    expect(sanEn('Cf3')).toBe('Nf3');
    const line = playLine(EXERCISES[0].fen, ['e4', 'e5', 'Nf3'], 2);
    expect(line.last).toEqual({ from: 'e7', to: 'e5' });
    expect(line.fens).toHaveLength(3);
    expect(tryMove(EXERCISES[0].fen, 'e2', 'e4')?.san).toBe('e4');
    expect(tryMove(EXERCISES[0].fen, 'e2', 'e5')).toBeNull();
    expect(tryMove('4k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'a7', 'a8')?.san).toBe('a8=Q+');
    expect(fenOf(piecesOf(EXERCISES[0].fen), 'w')).toBe(EXERCISES[0].fen);
    expect(fenOf({ e1: 'K', h1: 'R', e8: 'k' }, 'b')).toBe('4k3/8/8/8/8/8/8/4K2R b K - 0 1'); // enroque deducido
    expect(fenProblem(EXERCISES[0].fen)).toBeNull();
    expect(fenProblem('8/8/8/8/8/8/8/4K3 w - - 0 1')).toBe('La posición necesita un rey blanco y un rey negro.');
    expect(fenProblem('xyz')).toBe('La posición no es válida.');
    expect(EXERCISES.every((x) => fenProblem(x.fen) === null)).toBe(true);
  });

  it('numera la línea desde la posición (también si empiezan las negras)', () => {
    expect(numbered(EXERCISES[0].fen, ['e4', 'e5', 'Nf3'])).toEqual(['1. e4', 'e5', '2. Cf3']);
    expect(numbered('4k3/8/8/8/8/8/8/4K3 b - - 0 12', ['Kd7', 'Kd2'])).toEqual(['12... Rd7', '13. Rd2']);
  });

  it('las marcas que llegan por la red se leen sin confiar en su forma', () => {
    expect(parseMarks(fx.demo.marks)).toEqual({ arrows: [{ from: 'e5', to: 'e6' }], squares: ['d6'] });
    expect(parseMarks('no es json')).toEqual(NO_MARKS);
    expect(parseMarks('{"arrows":[{"from":"z9","to":"e6"},"x"],"squares":["a1","<script>"]}')).toEqual({ arrows: [], squares: ['a1'] });
    expect(parseMarks(null)).toEqual(NO_MARKS);
  });
});

describe('pizarra del docente', () => {
  it('la vista muestra la posición, la nota, la línea y describe las marcas en texto', async () => {
    const { container } = wrap(<PizarraView demo={fx.demo} />);
    expect(screen.getByText('La oposición')).toBeInTheDocument();
    expect(screen.getByText('Juegan las negras')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'd5, rey blanco' })).toBeInTheDocument();
    expect(screen.getByText('Flechas: e5 a e6. Casillas marcadas: d6.')).toBeInTheDocument();
    expect(screen.getByText('1. Rd5')).toHaveAttribute('aria-current', 'step');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('el docente analiza con jugadas legales y cada cambio se guarda solo', async () => {
    vi.useFakeTimers();
    const onSaved = vi.fn();
    const { container } = wrap(<PizarraEditor room={{ ...fx.room, demo: { ...fx.demo, moves: [], cursor: 0, marks: null, visible: false } }} onSaved={onSaved} />);
    expect(screen.getByRole('status')).toHaveTextContent('Oculta: solo tú la ves.');
    // Jugada ilegal (e4 → e6): no pasa nada; legal (e4 → d4): queda en la línea
    fireEvent.click(screen.getByRole('button', { name: 'e4, rey blanco' }));
    fireEvent.click(screen.getByRole('button', { name: 'e6, vacía' }));
    expect(screen.queryByRole('list', { name: 'Línea de análisis' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'e4, rey blanco' }));
    fireEvent.click(screen.getByRole('button', { name: 'd4, vacía' }));
    expect(screen.getByRole('button', { name: '1. Rd4' })).toHaveAttribute('aria-current', 'step');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar a la sala' }));
    await act(async () => { vi.advanceTimersByTime(400); });
    expect(roomsApi.demo).toHaveBeenCalledTimes(1); // varios cambios seguidos: un solo guardado
    expect(vi.mocked(roomsApi.demo).mock.calls[0][1]).toMatchObject({ moves: ['Kd4'], cursor: 1, visible: true, marks: null });
    vi.useRealTimers();
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    // Ir al inicio de la línea
    fireEvent.click(screen.getByRole('button', { name: '⏮ Inicio' }));
    expect(screen.getByRole('button', { name: 'e4, rey blanco' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('arma posiciones, avisa si falta un rey y marca flechas y casillas', async () => {
    const { container } = wrap(<PizarraEditor room={fx.room} onSaved={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Armar posición' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quitar' }));
    fireEvent.click(screen.getByRole('button', { name: 'e8, rey negro' }));
    expect(screen.getByRole('alert')).toHaveTextContent('La posición necesita un rey blanco y un rey negro.');
    fireEvent.click(screen.getByRole('button', { name: 'rey negro' }));
    fireEvent.click(screen.getByRole('button', { name: 'a8, vacía' }));
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.change(screen.getByLabelText('Ejercicio'), { target: { value: EXERCISES[1].fen } });
    expect(screen.getByRole('button', { name: 'a2, torre blanca' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Juegan blancas/ }));
    expect(screen.getByRole('button', { name: /Juegan negras/ })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Pegar una posición (FEN)'), { target: { value: EXERCISES[0].fen } });
    fireEvent.click(screen.getByRole('button', { name: 'Usar' }));
    expect(screen.getByRole('button', { name: 'd1, dama blanca' })).toBeInTheDocument();
    // Marcar: e2 → e4 es flecha; d4 dos veces es casilla
    fireEvent.click(screen.getByRole('button', { name: 'Flechas y casillas' }));
    fireEvent.click(screen.getByRole('button', { name: 'e2, peón blanco' }));
    fireEvent.click(screen.getByRole('button', { name: 'e4, vacía' }));
    fireEvent.click(screen.getByRole('button', { name: 'd4, vacía' }));
    fireEvent.click(screen.getByRole('button', { name: 'd4, vacía' }));
    expect(screen.getByText('Flechas: e2 a e4. Casillas marcadas: d4.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Borrar marcas' }));
    expect(screen.queryByText(/Flechas:/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Girar tablero' }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('proyector: muestra la pizarra visible en grande con el QR para entrar, y nada si está oculta', async () => {
    const { container, unmount } = wrap(<RoomDemoScreen />, '/club/salas/9/pizarra');
    expect(await screen.findByText('La oposición')).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'QR para entrar a la sala' })).toBeInTheDocument();
    expect(screen.getByText('Código AB3K9Q')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    unmount();
    vi.mocked(roomsApi.get).mockResolvedValueOnce({ ...fx.room, demo: { ...fx.demo, visible: false } });
    wrap(<RoomDemoScreen />, '/club/salas/9/pizarra');
    expect(await screen.findByText('El docente está preparando la pizarra…')).toBeInTheDocument();
  });
});
