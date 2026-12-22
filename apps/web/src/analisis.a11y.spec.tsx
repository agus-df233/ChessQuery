import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';

vi.mock('./lib/download', () => ({ downloadPgn: vi.fn() }));
vi.mock('./api/hooks', () => ({ useMe: () => ({ data: { organizer: true } }) }));
vi.mock('./api/rooms', () => ({ roomsApi: { mine: vi.fn(), demo: vi.fn() } }));
vi.mock('./api/analyses', async (original) => ({
  ...await original<typeof import('./api/analyses')>(),
  analysesApi: { mine: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), share: vi.fn(), unshare: vi.fn(), exportAll: vi.fn(), shared: vi.fn() },
}));

import { readDesk } from './components/analysis/useAnalysis';
import { analyzeState, forgetDraft, readStoredDraft } from './lib/analysisDraft';
import { downloadPgn } from './lib/download';
import { AnalysisPage, PublicAnalysisPage } from './pages/AnalysisPage';
import { SharedAnalysisPage } from './pages/SharedAnalysisPage';
import { analysesApi, type AnalysisView } from './api/analyses';
import { roomsApi } from './api/rooms';
import type { RoomView } from './api/roomTypes';

expect.extend(axeMatchers);

/** Tablero de análisis: jugar, variantes, deshacer, armar, marcar, abrir y compartir, borrador y proyector, con axe. */
type Entry = string | { pathname: string; hash?: string; search?: string; state?: unknown };
const open = (entry: Entry = '/analisis') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[entry]}><Routes>
    <Route path="/analisis" element={<PublicAnalysisPage />} /><Route path="/app/analisis" element={<AnalysisPage />} />
    <Route path="/analisis/c/:token" element={<SharedAnalysisPage />} />
  </Routes></MemoryRouter></QueryClientProvider>,
);
const api = vi.mocked(analysesApi);
const square = (name: string) => screen.getByRole('button', { name });
const move = (from: string, to: string) => { fireEvent.click(square(from)); fireEvent.click(square(to)); };
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => { localStorage.clear(); api.mine.mockResolvedValue([]); });
afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); });

describe('tablero de análisis', () => {
  it('se juega por los dos lados, muestra a dónde puede ir la pieza y no deja jugadas ilegales', async () => {
    const { container } = open();
    fireEvent.click(square('e2, peón blanco'));
    expect(square('e4, vacía').className).toContain('cq-sq-hint');
    expect(square('e5, vacía').className).not.toContain('cq-sq-hint');
    fireEvent.click(square('e5, vacía'));
    expect(square('e2, peón blanco')).toBeInTheDocument();
    move('e2, peón blanco', 'e4, vacía');
    expect(screen.getByRole('status')).toHaveTextContent('Juegan las negras.');
    move('e7, peón negro', 'e5, vacía');
    expect(square('1. e4')).toBeInTheDocument();
    expect(square('e5')).toHaveAttribute('aria-current', 'step');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('jugar distinto crea una variante; se deja como principal, se borra y se deshace', () => {
    open();
    move('e2, peón blanco', 'e4, vacía');
    move('e7, peón negro', 'e5, vacía');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    move('c7, peón negro', 'c5, vacía');
    expect(square('e5')).toBeInTheDocument();
    expect(square('1… c5')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('Variante:')).toBeInTheDocument();
    click('Dejar como línea principal');
    expect(square('c5')).toHaveAttribute('aria-current', 'step');
    expect(screen.queryByRole('button', { name: 'Dejar como línea principal' })).toBeNull();
    click('Borrar desde esta jugada');
    expect(screen.queryByRole('button', { name: /c5$/ })).toBeNull();
    click('Deshacer');
    expect(square('c5')).toBeInTheDocument();
  });

  it('se recorre con botones y flechas, pero no mientras se escribe el comentario', () => {
    open({ pathname: '/analisis', state: analyzeState({ moves: ['e4', 'e5', 'Nf3'], white: 'Ana', black: 'Luis' }) });
    expect(screen.getByRole('heading', { name: 'Ana vs Luis' })).toBeInTheDocument();
    click('Al final');
    expect(square('f3, caballo blanco')).toBeInTheDocument();
    const comment = screen.getByLabelText('Comentario de esta jugada');
    fireEvent.change(comment, { target: { value: 'desarrolla' } });
    fireEvent.keyDown(comment, { key: 'ArrowLeft' });
    expect(square('f3, caballo blanco')).toBeInTheDocument();
    expect(screen.getAllByText(/desarrolla/).length).toBeGreaterThan(1);
    click('Al inicio');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(square('1. e4')).toHaveAttribute('aria-current', 'step');
    fireEvent.click(square('2. Cf3'));
    expect(square('Jugada siguiente')).toBeDisabled();
  });

  it('corona a la pieza elegida', () => {
    open({ pathname: '/analisis', hash: '#fen=8/P6k/8/8/8/8/8/K7+w+-+-+0+1' });
    fireEvent.click(square('a7, peón blanco'));
    fireEvent.click(within(screen.getByRole('group', { name: 'Coronar a' })).getByRole('button', { name: 'caballo' }));
    fireEvent.click(square('a8, vacía'));
    expect(square('a8, caballo blanco')).toBeInTheDocument();
  });

  it('gira el tablero, a mano o en cada turno', () => {
    open();
    const first = () => within(screen.getByRole('group', { name: 'Tablero de análisis' })).getAllByRole('button')[0].getAttribute('aria-label');
    expect(first()).toMatch(/^a8/);
    click('Girar');
    expect(first()).toMatch(/^h1/);
    fireEvent.click(screen.getByLabelText('Girar en cada turno'));
    expect(first()).toMatch(/^a8/);
    move('e2, peón blanco', 'e4, vacía');
    expect(first()).toMatch(/^h1/);
  });

  it('arma una posición sin tocar el análisis hasta «Jugar desde aquí», y no acepta una sin reyes', async () => {
    const { container } = open();
    move('e2, peón blanco', 'e4, vacía');
    click('Armar posición');
    expect(await axe(container)).toHaveNoViolations();
    click('Quitar');
    fireEvent.click(square('e8, rey negro'));
    expect(screen.getByRole('alert')).toHaveTextContent('La posición necesita un rey blanco y un rey negro.');
    expect(square('Jugar desde aquí')).toBeDisabled();
    click('Cancelar');
    expect(square('1. e4')).toBeInTheDocument();
    click('Armar posición');
    fireEvent.change(screen.getByLabelText('Ejercicio'), { target: { value: '4k3/8/8/4P3/4K3/8/8/8 w - - 0 1' } });
    click('Jugar desde aquí');
    move('e4, rey blanco', 'd5, vacía');
    expect(square('1. Rd5')).toBeInTheDocument();
  });

  it('marca flechas y casillas, que se van al cambiar de jugada', () => {
    open();
    click('Flechas y casillas');
    move('e2, peón blanco', 'e4, vacía');
    fireEvent.click(square('d4, vacía')); fireEvent.click(square('d4, vacía'));
    expect(screen.getByText('Flechas: e2 a e4. Casillas marcadas: d4.')).toBeInTheDocument();
    click('Jugar');
    move('e2, peón blanco', 'e4, vacía');
    expect(screen.queryByText(/Flechas:/)).toBeNull();
  });

  it('abre un PGN pegado o de un archivo, explica por qué no puede y permite volver atrás', async () => {
    open();
    move('d2, peón blanco', 'd4, vacía');
    click('Abrir partida');
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Pega el PGN o las jugadas'), { target: { value: '1. e4 e4' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abrir' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/no es legal/);
    const file = new File(['[White "Ana"]\n[Black "Luis"]\n\n1. e4 c5 *\n\n[White "Otra"]\n\n1. c4 *'], 'x.pgn');
    fireEvent.change(within(dialog).getByLabelText('Archivo PGN'), { target: { files: [file] } });
    await screen.findByText('El archivo trae varias partidas: abrimos la primera.');
    expect(screen.getByRole('heading', { name: 'Ana vs Luis' })).toBeInTheDocument();
    click('Descargar PGN');
    expect(vi.mocked(downloadPgn).mock.calls[0][0]).toContain('[White "Ana"]');
    click('Deshacer');
    expect(square('1. d4')).toBeInTheDocument();
    click('Empezar de nuevo');
    expect(screen.queryByRole('button', { name: '1. d4' })).toBeNull();
    click('Deshacer');
    expect(square('1. d4')).toBeInTheDocument();
  });

  it('rechaza un archivo demasiado grande sin leerlo', () => {
    open();
    click('Abrir partida');
    const file = new File(['x'.repeat(200_001)], 'x.pgn');
    fireEvent.change(screen.getByLabelText('Archivo PGN'), { target: { files: [file] } });
    expect(screen.getByRole('alert')).toHaveTextContent(/100 KB/);
  });

  it('el enlace para compartir se copia, no lleva nombres y se abre igual', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const first = open({ pathname: '/app/analisis', state: analyzeState({ moves: ['e4', 'c5'], white: 'Ana Soto', black: 'Luis', side: 'black' }) });
    click('Compartir');
    const link = screen.getByLabelText<HTMLInputElement>('Enlace').value;
    expect(link).toMatch(/^http:\/\/localhost.*\/analisis#j=/);
    expect(decodeURIComponent(link)).not.toContain('Ana');
    await act(async () => { click('Copiar enlace'); });
    expect(writeText).toHaveBeenCalledWith(link);
    expect(screen.getByRole('button', { name: 'Enlace copiado' })).toBeInTheDocument();
    expect(await axe(first.container)).toHaveNoViolations();
    first.unmount();
    localStorage.clear();
    open({ pathname: '/analisis', hash: `#${link.split('#')[1]}` });
    expect(square('1. e4')).toBeInTheDocument();
  });

  it('avisa si el enlace o la partida vienen mal, sin perder lo que había', () => {
    const { unmount } = open({ pathname: '/analisis', hash: '#j=e4_e4' });
    expect(screen.getByRole('alert')).toHaveTextContent('El enlace está incompleto o fue modificado.');
    unmount();
    open({ pathname: '/analisis', state: analyzeState({ moves: ['e4', 'e4'], white: 'A', black: 'B' }) });
    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos abrir esa partida.');
  });
});

describe('borrador en el dispositivo', () => {
  it('se recupera al volver y se olvida al cerrar sesión', () => {
    const { unmount } = open();
    move('e2, peón blanco', 'e4, vacía');
    unmount();
    const again = open();
    expect(square('1. e4')).toBeInTheDocument();
    again.unmount();
    forgetDraft();
    expect(readStoredDraft()).toBeNull();
  });

  it('un borrador alterado o sin almacenamiento parte de un tablero nuevo', () => {
    for (const raw of ['{', '{"pgn":"1. e4 e4"}', '{"pgn":5}', 'null']) expect(readDesk(raw).analysis.children).toEqual([]);
    expect(readDesk('{"pgn":"1. e4","en":"9","side":"otro","marks":"x"}')).toMatchObject({ side: 'white', analysis: { path: [] }, marks: { arrows: [] } });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado'); });
    open();
    move('e2, peón blanco', 'e4, vacía');
    expect(square('1. e4')).toBeInTheDocument();
  });
});

describe('pantalla para el proyector', () => {
  it('muestra la jugada en grande y sigue a la otra ventana', async () => {
    const { container } = open('/analisis?modo=proyector');
    expect(screen.getByText('Posición inicial')).toBeInTheDocument();
    const newValue = JSON.stringify({ pgn: '1. e4 e5 {¡ojo!}', en: '0.0', side: 'white' });
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'cq-analisis', newValue })); });
    await waitFor(() => expect(screen.getByText('1… e5')).toBeInTheDocument());
    expect(screen.getByText('¡ojo!')).toBeInTheDocument();
    click('Jugada anterior');
    expect(screen.getByText('1. e4')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('análisis guardados en la cuenta', () => {
  const saved: AnalysisView = { id: 7, title: 'Italiana', pgn: '1. e4 e5 2. Nf3 *', shareToken: null, updatedAt: '2026-12-22T12:00:00Z' };

  it('guarda con un nombre, luego actualiza el mismo y una partida nueva no lo pisa', async () => {
    api.create.mockResolvedValue(saved);
    api.update.mockResolvedValue(saved);
    const { container } = open('/app/analisis');
    move('e2, peón blanco', 'e4, vacía');
    click('Guardar');
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: ' Italiana ' } });
    click('Guardar en mi cuenta');
    await screen.findByText('Guardado: Italiana');
    expect(api.create.mock.calls[0][0]).toMatchObject({ title: 'Italiana', pgn: expect.stringContaining('1. e4') });
    move('e7, peón negro', 'e5, vacía');
    click('Guardar cambios');
    await waitFor(() => expect(api.update).toHaveBeenCalledWith(7, expect.objectContaining({ pgn: expect.stringContaining('1. e4 e5') })));
    click('Empezar de nuevo');
    expect(screen.queryByRole('button', { name: 'Guardar cambios' })).toBeNull();
    click('Deshacer');
    expect(square('Guardar cambios')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('si no se pudo guardar lo dice y el nombre queda escrito', async () => {
    api.create.mockRejectedValue({ status: 409, error: 'TOO_MANY_ANALYSES', message: 'Ya tienes 100 análisis guardados: borra alguno para guardar otro' });
    open('/app/analisis');
    click('Guardar');
    click('Guardar en mi cuenta');
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya tienes 100 análisis');
    expect(screen.getByLabelText<HTMLInputElement>('Nombre').value).toMatch(/^Análisis del/);
  });

  it('abre, comparte, deja de compartir, borra y descarga los guardados', async () => {
    api.mine.mockResolvedValue([saved]);
    api.get.mockResolvedValue(saved);
    api.share.mockResolvedValue({ ...saved, shareToken: 'tok-123' });
    api.unshare.mockResolvedValue(saved);
    api.remove.mockResolvedValue(undefined);
    api.exportAll.mockResolvedValue('1. e4 *');
    const { container } = open('/app/analisis');
    fireEvent.click(await screen.findByRole('button', { name: 'Italiana' }));
    await screen.findByText(/Abriste «Italiana»/);
    expect(square('2. Cf3')).toBeInTheDocument();

    click('Compartir Italiana');
    click('Crear enlace');
    await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>('Enlace').value).toMatch(/\/analisis\/c\/tok-123$/));
    expect(await axe(container)).toHaveNoViolations();
    click('Dejar de compartir');
    await waitFor(() => expect(api.unshare).toHaveBeenCalledWith(7));

    click('Descargar todos en PGN');
    await waitFor(() => expect(downloadPgn).toHaveBeenCalledWith('1. e4 *', 'mis-analisis.pgn'));
    click('Borrar Italiana');
    fireEvent.click(within(await screen.findByRole('dialog', { name: '¿Borrar este análisis?' })).getByRole('button', { name: 'Borrar' }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith(7));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Guardar cambios' })).toBeNull());
  });

  it('el docente envía la línea a la pizarra de una sala abierta', async () => {
    const room = (id: number, name: string, status: string) => ({ id, name, status });
    vi.mocked(roomsApi.mine).mockResolvedValue({ organized: [room(1, 'Taller', 'OPEN'), room(2, 'Antigua', 'CLOSED')], joined: [] } as never);
    vi.mocked(roomsApi.demo).mockResolvedValue({ name: 'Taller' } as RoomView);
    open('/app/analisis');
    move('e2, peón blanco', 'e4, vacía');
    fireEvent.change(screen.getByLabelText('Comentario de esta jugada'), { target: { value: 'al centro' } });
    click('Flechas y casillas');
    fireEvent.click(square('d4, vacía')); fireEvent.click(square('d4, vacía'));
    click('Enviar a mi sala');
    fireEvent.click(await screen.findByRole('button', { name: 'Enviar a Taller' }));
    await screen.findByText('Taller ya lo ve en la pizarra.');
    expect(screen.queryByText('Antigua')).toBeNull();
    expect(roomsApi.demo).toHaveBeenCalledWith(1, expect.objectContaining({ moves: ['e4'], cursor: 1, note: 'al centro', visible: true, marks: '{"arrows":[],"squares":["d4"]}' }));
  });

  it('sin salas abiertas dice cómo abrir una', async () => {
    vi.mocked(roomsApi.mine).mockResolvedValue({ organized: [], joined: [] });
    open('/app/analisis');
    click('Enviar a mi sala');
    expect(await screen.findByRole('link', { name: 'Abrir una sala' })).toHaveAttribute('href', '/club/salas');
  });

  it('un enlace compartido se abre como copia propia; si se revocó, lo dice', async () => {
    api.shared.mockResolvedValue({ pgn: '1. d4 {ojo} *' });
    const { unmount } = open('/analisis/c/tok-123');
    expect(await screen.findByRole('button', { name: '1. d4' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Guardar en mi cuenta' })).toHaveAttribute('href', '/app/analisis');
    unmount();
    api.shared.mockRejectedValue({ status: 404, error: 'ANALYSIS_NOT_FOUND', message: 'Ese análisis no existe' });
    open('/analisis/c/viejo');
    expect(await screen.findByText('Ese análisis ya no se comparte')).toBeInTheDocument();
  });
});
