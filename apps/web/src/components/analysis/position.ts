import type { Marks } from '../chess/Board';
import { fenOf, piecesOf, turnOf } from '../../lib/chess';

/** Lo que comparten la pizarra del docente y el tablero de análisis al tocar una casilla para armar o marcar. */

/** Quita la pieza de una casilla en vez de poner una. */
export const ERASER = 'x';

/** Pone la pieza elegida (o la saca, con la goma) y devuelve el FEN nuevo. */
export const placePiece = (fen: string, square: string, tool: string) => {
  const pieces = { ...piecesOf(fen) };
  if (tool === ERASER) delete pieces[square]; else pieces[square] = tool;
  return fenOf(pieces, turnOf(fen));
};

const toggle = <T,>(list: T[], item: T, same: (a: T, b: T) => boolean) =>
  list.some((x) => same(x, item)) ? list.filter((x) => !same(x, item)) : [...list, item];

/** De una casilla a otra pone (o saca) una flecha; la misma casilla dos veces la marca. */
export const toggleMark = (marks: Marks, from: string, to: string): Marks => (from === to
  ? { ...marks, squares: toggle(marks.squares, from, (a, b) => a === b) }
  : { ...marks, arrows: toggle(marks.arrows, { from, to }, (a, b) => a.from === b.from && a.to === b.to) });
