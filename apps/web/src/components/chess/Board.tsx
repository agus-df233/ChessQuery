import { useMemo } from 'react';
import { FILES, piecesOf } from '../../lib/chess';
import { squareLabel } from '../game/PlayBoard';

/** Glifos rellenos para los dos colores: las blancas se pintan de blanco con borde oscuro (el contorno ♙ se pierde en un proyector). */
const GLYPH: Record<string, string> = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };

export interface Arrow { from: string; to: string }
/** Flechas y casillas marcadas de la pizarra (se guardan como JSON en la sala). */
export interface Marks { arrows: Arrow[]; squares: string[] }
export const NO_MARKS: Marks = { arrows: [], squares: [] };

/** Lee las marcas guardadas sin confiar en su forma (vienen de la red): lo que no se entiende se descarta. */
export const parseMarks = (raw: string | null | undefined): Marks => {
  const isSquare = (s: unknown): s is string => typeof s === 'string' && /^[a-h][1-8]$/.test(s);
  try {
    const value = JSON.parse(raw ?? '') as { arrows?: unknown; squares?: unknown };
    const arrows = Array.isArray(value.arrows)
      ? value.arrows.filter((a): a is Arrow => !!a && isSquare((a as Arrow).from) && isSquare((a as Arrow).to)) : [];
    const squares = Array.isArray(value.squares) ? value.squares.filter(isSquare) : [];
    return { arrows: arrows.slice(0, 20), squares: squares.slice(0, 64) };
  } catch {
    return NO_MARKS;
  }
};

export interface BoardProps {
  fen: string;
  /** Lado de abajo. */
  orientation?: 'white' | 'black';
  /** Casillas de la última jugada (resaltadas). */
  last?: { from: string; to: string } | null;
  marks?: Marks;
  selected?: string | null;
  /** Con `onSquare`, cada casilla es un botón; sin él, el tablero es solo para mirar. */
  onSquare?: (square: string) => void;
  label?: string;
  size?: 'md' | 'lg';
}

/** Centro de una casilla en el sistema de coordenadas 0–8 del SVG de flechas. */
const center = (square: string, white: boolean) => {
  const file = FILES.indexOf(square[0]);
  const rank = Number(square[1]);
  return { x: (white ? file : 7 - file) + 0.5, y: (white ? 8 - rank : rank - 1) + 0.5 };
};

const ArrowLayer = ({ arrows, white }: { arrows: Arrow[]; white: boolean }) => (
  <svg className="cq-board-arrows" viewBox="0 0 8 8" aria-hidden="true">
    <defs>
      <marker id="cq-arrowhead" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" />
      </marker>
    </defs>
    {arrows.map((a) => {
      const p = center(a.from, white);
      const q = center(a.to, white);
      // La punta termina un poco antes del centro de la casilla destino
      const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const end = { x: q.x - ((q.x - p.x) / len) * 0.3, y: q.y - ((q.y - p.y) / len) * 0.3 };
      return <line key={`${a.from}${a.to}`} x1={p.x} y1={p.y} x2={end.x} y2={end.y} markerEnd="url(#cq-arrowhead)" />;
    })}
  </svg>
);

const squareClass = (square: string, dark: boolean, opts: { last?: BoardProps['last']; marked: Set<string>; selected?: string | null }) =>
  ['cq-sq', dark ? 'cq-sq-dark' : 'cq-sq-light',
    opts.last && (opts.last.from === square || opts.last.to === square) ? 'cq-sq-last' : '',
    opts.marked.has(square) ? 'cq-sq-marked' : '', opts.selected === square ? 'cq-sq-selected' : ''].filter(Boolean).join(' ');

const Glyph = ({ piece }: { piece?: string }) => (
  <span aria-hidden="true" className={piece && piece === piece.toUpperCase() ? 'cq-piece-white' : 'cq-piece-black'}>
    {piece ? GLYPH[piece] : ''}
  </span>
);

/** Una casilla: botón si se puede tocar, imagen con nombre si es solo para mirar. */
const Cell = ({ square, piece, className, selected, onSquare }: {
  square: string; piece?: string; className: string; selected: boolean; onSquare?: (square: string) => void;
}) => (onSquare ? (
  <button type="button" className={className} aria-label={squareLabel(square, piece)} aria-pressed={selected}
          onClick={() => onSquare(square)}><Glyph piece={piece} /></button>
) : (
  <div className={className} role="img" aria-label={squareLabel(square, piece)}><Glyph piece={piece} /></div>
));

/** Las marcas en palabras, para quien no ve las flechas. */
const describeMarks = (marks: Marks) => [
  marks.arrows.length ? `Flechas: ${marks.arrows.map((a) => `${a.from} a ${a.to}`).join(', ')}.` : '',
  marks.squares.length ? `Casillas marcadas: ${marks.squares.join(', ')}.` : '',
].join(' ').trim();

/**
 * Tablero para mirar o para tocar (pizarra, visor, revisión de planillas). Cada casilla tiene un nombre accesible
 * («e4, peón blanco»); las marcas también se describen en texto para quien no ve las flechas.
 */
export const Board = ({ fen, orientation = 'white', last, marks = NO_MARKS, selected, onSquare, label = 'Tablero', size = 'md' }: BoardProps) => {
  const pieces = useMemo(() => piecesOf(fen), [fen]);
  const white = orientation === 'white';
  const ranks = white ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const files = white ? [...FILES] : [...FILES].reverse();
  const marked = new Set(marks.squares);
  const describe = describeMarks(marks);
  return (
    <figure className={`cq-board cq-board-${size}`}>
      <div className="cq-playboard cq-board-grid" role="group" aria-label={label}>
        {ranks.map((rank) => (
          <div key={rank} className="cq-playboard-row">
            {files.map((file) => {
              const square = `${file}${rank}`;
              const dark = (FILES.indexOf(file) + rank) % 2 === 0;
              return <Cell key={square} square={square} piece={pieces[square]} selected={selected === square} onSquare={onSquare}
                           className={squareClass(square, dark, { last, marked, selected })} />;
            })}
          </div>
        ))}
        {marks.arrows.length > 0 && <ArrowLayer arrows={marks.arrows} white={white} />}
      </div>
      {describe && <figcaption className="cq-sr-only">{describe}</figcaption>}
    </figure>
  );
};
