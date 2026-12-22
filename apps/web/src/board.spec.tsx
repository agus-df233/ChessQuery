import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';
import { ChessPiece, PIECE_SET, pieceUrl } from './components/chess/ChessPiece';
import { Board } from './components/chess/Board';
import { canPromoteFrom } from './components/chess/PromotionPicker';
import { PlayBoard, isDarkSquare } from './components/game/PlayBoard';

expect.extend(axeMatchers);

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** Diseño común de los tableros: damero correcto, piezas del set y accesibilidad. */
describe('damero', () => {
  it('a1 es oscura y h1 clara («blanca a la derecha»); las esquinas opuestas también', () => {
    expect(isDarkSquare('a1')).toBe(true);
    expect(isDarkSquare('h1')).toBe(false);
    expect(isDarkSquare('a8')).toBe(false);
    expect(isDarkSquare('h8')).toBe(true);
    expect(isDarkSquare('e4')).toBe(false);
    expect(isDarkSquare('d4')).toBe(true);
  });

  it('el tablero de partida pinta a1 oscura con blancas y con negras abajo', () => {
    const { unmount } = render(<PlayBoard fen={START} myColor="WHITE" canMove onMove={() => undefined} />);
    expect(screen.getByRole('button', { name: 'a1, torre blanca' })).toHaveClass('cq-sq-dark');
    expect(screen.getByRole('button', { name: 'h1, torre blanca' })).toHaveClass('cq-sq-light');
    unmount();
    render(<PlayBoard fen={START} myColor="BLACK" canMove onMove={() => undefined} />);
    expect(screen.getByRole('button', { name: 'a1, torre blanca' })).toHaveClass('cq-sq-dark');
    expect(screen.getByRole('button', { name: 'h8, torre negra' })).toHaveClass('cq-sq-dark');
  });

  it('el tablero para mirar (visor, pizarra) usa el mismo damero', () => {
    render(<Board fen={START} />);
    expect(screen.getByRole('img', { name: 'a1, torre blanca' })).toHaveClass('cq-sq-dark');
    expect(screen.getByRole('img', { name: 'h1, torre blanca' })).toHaveClass('cq-sq-light');
  });
});

describe('piezas', () => {
  it('cada letra FEN apunta a su dibujo del set', () => {
    expect(pieceUrl('K')).toBe(`/piezas/${PIECE_SET}/wK.svg`);
    expect(pieceUrl('n')).toBe(`/piezas/${PIECE_SET}/bN.svg`);
  });

  it('una letra que no es pieza no arma una URL (el FEN puede venir de la red)', () => {
    expect(pieceUrl('x')).toBeNull();
    expect(pieceUrl('../K')).toBeNull();
    expect(pieceUrl('')).toBeNull();
    const { container } = render(<ChessPiece piece="z" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('la pieza es decorativa: el nombre lo lleva la casilla y no se anuncia dos veces', async () => {
    const { container } = render(<PlayBoard fen={START} myColor="WHITE" canMove onMove={() => undefined} />);
    const img = container.querySelector('img.cq-piece');
    expect(img).toHaveAttribute('alt', '');
    expect(img).toHaveAttribute('draggable', 'false');
    expect(container.querySelectorAll('img.cq-piece')).toHaveLength(32);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('«Coronar a» aparece solo al tomar un peón que puede coronar, y corona con la pieza elegida', () => {
    const onMove = vi.fn();
    // Negras con un peón en b2 (puede coronar) y otro en h7 (no)
    render(<PlayBoard fen="4k3/7p/8/8/8/8/1p6/4K3 b - - 0 1" myColor="BLACK" canMove showPromotion onMove={onMove} />);
    expect(screen.queryByRole('group', { name: 'Coronar a' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'h7, peón negro' }));
    expect(screen.queryByRole('group', { name: 'Coronar a' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'b2, peón negro' }));
    expect(screen.getByRole('group', { name: 'Coronar a' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'caballo' }));
    fireEvent.click(screen.getByRole('button', { name: 'b1, vacía' }));
    expect(onMove).toHaveBeenCalledWith('b2b1n');
    expect(screen.queryByRole('group', { name: 'Coronar a' })).toBeNull();
    expect(canPromoteFrom('P', 'e7')).toBe(true);
    expect(canPromoteFrom('P', 'e2')).toBe(false);
    expect(canPromoteFrom('N', 'e7')).toBe(false);
    expect(canPromoteFrom('p', null)).toBe(false);
  });

  it('la coronación muestra el dibujo de cada pieza con su nombre', () => {
    render(<PlayBoard fen="4k3/8/8/8/8/8/1p6/4K3 b - - 0 1" myColor="BLACK" canMove showPromotion onMove={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'b2, peón negro' }));
    const picker = screen.getByRole('group', { name: 'Coronar a' });
    expect(picker.querySelectorAll('img')).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'caballo' }).querySelector('img')).toHaveAttribute('src', `/piezas/${PIECE_SET}/bN.svg`);
  });
});
