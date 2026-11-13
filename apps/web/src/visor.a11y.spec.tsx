import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';
import { PgnViewer, parsePgn } from './components/game/PgnViewer';

expect.extend(axeMatchers);

/** Visor de partidas: leer un PGN, recorrer con botones, teclado y clic en las jugadas, y reproducir solo, con axe. */
const MATE_DEL_PASTOR = ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'];

afterEach(() => vi.useRealTimers());

describe('visor de partidas', () => {
  it('lee un PGN con sus encabezados y rechaza uno con jugadas ilegales', () => {
    const { moves, headers } = parsePgn('[White "Ana"]\n[Black "Luis"]\n[Result "1-0"]\n\n1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0');
    expect(moves).toEqual(MATE_DEL_PASTOR);
    expect(headers.White).toBe('Ana');
    expect(() => parsePgn('1. e4 e4')).toThrow();
  });

  it('arranca al final y se recorre con botones, teclado y clic en una jugada', async () => {
    const { container } = render(<PgnViewer moves={MATE_DEL_PASTOR} label="Ana vs Luis" />);
    expect(screen.getByText('Jugada 7 de 7: Dxf7#')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'f7, dama blanca' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Al inicio' }));
    expect(screen.getByText('Posición inicial')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Jugada siguiente' }));
    expect(screen.getByText('Jugada 1 de 7: e4')).toBeInTheDocument();
    const viewer = screen.getByRole('group', { name: 'Ana vs Luis' });
    fireEvent.keyDown(viewer, { key: 'ArrowRight' });
    fireEvent.keyDown(viewer, { key: 'ArrowRight' });
    expect(screen.getByText('Jugada 3 de 7: Ac4')).toBeInTheDocument();
    fireEvent.keyDown(viewer, { key: 'ArrowLeft' });
    expect(screen.getByRole('button', { name: 'e5' })).toHaveAttribute('aria-current', 'step');
    fireEvent.keyDown(viewer, { key: 'End' });
    expect(screen.getByRole('button', { name: 'Jugada siguiente' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '3. Dh5' }));
    expect(screen.getByText('Jugada 5 de 7: Dh5')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('reproduce solo, se pausa y, en el monitor, vuelve a empezar al terminar', () => {
    vi.useFakeTimers();
    render(<PgnViewer moves={MATE_DEL_PASTOR.slice(0, 2)} autoplay loop />);
    expect(screen.getByText('Posición inicial')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1500); });
    expect(screen.getByText('Jugada 1 de 2: e4')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(3000); });
    expect(screen.getByText('Posición inicial')).toBeInTheDocument(); // dio la vuelta
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
    act(() => { vi.advanceTimersByTime(6000); });
    expect(screen.getByText('Posición inicial')).toBeInTheDocument();
  });

  it('sin repetir, la reproducción se detiene al final y «Reproducir» vuelve a empezar', () => {
    vi.useFakeTimers();
    render(<PgnViewer moves={MATE_DEL_PASTOR.slice(0, 1)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reproducir' }));
    expect(screen.getByText('Posición inicial')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(3000); });
    expect(screen.getByText('Jugada 1 de 1: e4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reproducir' })).toBeInTheDocument();
  });
});
