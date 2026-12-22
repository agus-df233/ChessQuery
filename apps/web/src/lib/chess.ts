import { Chess, DEFAULT_POSITION, validateFen, type Square } from 'chess.js';
import { sanEs } from './san';

export { sanEs };

/**
 * Ajedrez en el navegador (chess.js, BSD-2) para la pizarra del docente, el visor de partidas y la revisión de
 * planillas: legalidad, SAN, FEN y la notación en español. El servidor vuelve a validar todo lo que se guarda.
 */

export const INITIAL_FEN = DEFAULT_POSITION;
export const FILES = 'abcdefgh';

/** Letra de cada pieza en español → inglés (SAN). */
const EN: Record<string, string> = { R: 'K', D: 'Q', T: 'R', A: 'B', C: 'N' };

/** "Cf3" → "Nf3", "Txe8" → "Rxe8" (también acepta la notación inglesa tal cual: la «R» se lee como torre). */
export const sanEn = (san: string) => san.replace(/[RDTAC]/g, (c) => EN[c]);

type Step = { from: Square; to: Square };
/** Una línea desde una posición: la partida tras `upto` jugadas, la última jugada, el FEN y la jugada de cada paso. */
export interface Line { chess: Chess; last: Step | null; fens: string[]; steps: Step[] }

export const playLine = (fen: string, moves: string[], upto = moves.length): Line => {
  const chess = new Chess(fen);
  const fens = [chess.fen()];
  const steps: Step[] = [];
  for (const san of moves.slice(0, upto)) {
    const m = chess.move(san);
    steps.push({ from: m.from, to: m.to });
    fens.push(chess.fen());
  }
  return { chess, last: steps.at(-1) ?? null, fens, steps };
};

/** Lista de jugadas numerada desde la posición de partida («12. Cf3 Cc6», «12... Cc6» si empiezan las negras). */
export const numbered = (fen: string, moves: string[]) => {
  const first = Number(fen.split(' ')[5]) || 1;
  const blackStarts = turnOf(fen) === 'b';
  return moves.map((san, i) => {
    const ply = i + (blackStarts ? 1 : 0);
    const number = first + Math.floor(ply / 2);
    const white = ply % 2 === 0;
    const prefix = white ? `${number}. ` : i === 0 ? `${number}... ` : '';
    return `${prefix}${sanEs(san)}`;
  });
};

/** Juega una jugada en UCI («e2e4», «e7e8q»): la posición y el SAN que quedan, o null si es ilegal. */
export const playUci = (fen: string, uci: string): { san: string; fen: string } | null => {
  const chess = new Chess(fen);
  try {
    const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return { san: m.san, fen: chess.fen() };
  } catch {
    return null;
  }
};

/** Juega una jugada de casilla a casilla; `promotion` es la pieza si corona (dama por omisión). null si es ilegal. */
export const tryMove = (fen: string, from: string, to: string, promotion = 'q'): { san: string; fen: string } | null => {
  const chess = new Chess(fen);
  try {
    const m = chess.move({ from, to, promotion });
    return { san: m.san, fen: chess.fen() };
  } catch {
    return null;
  }
};

/** Juega una jugada en SAN (inglés). null si es ilegal en esa posición. */
export const playSan = (fen: string, san: string): { san: string; fen: string } | null => {
  const chess = new Chess(fen);
  try {
    const m = chess.move(san);
    return { san: m.san, fen: chess.fen() };
  } catch {
    return null;
  }
};

/** Casillas a las que puede ir la pieza de `square` (vacío si no le toca o no tiene jugadas). */
export const targetsOf = (fen: string, square: string): string[] =>
  [...new Set(new Chess(fen).moves({ square: square as Square, verbose: true }).map((m) => m.to))];

/**
 * Jugadas escritas a mano (un PGN pegado o «1. e4 e5 2. Cf3 Cc6…», en español o en inglés) → SAN en inglés, validadas
 * desde la posición inicial. En cada jugada se prueba la lectura española y la inglesa y se queda la que es legal
 * (así «Re2» es el rey si el rey puede ir, o la torre en inglés si no). Lanza con un mensaje para mostrar si no calza.
 */
export const readMoves = (text: string): string[] => {
  const tokens = text
    .replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\([^)]*\)/g, ' ')
    .replace(/\d+\.(\.\.)?/g, ' ').replace(/(1-0|0-1|1\/2-1\/2|½-½|\*)\s*$/, ' ')
    .split(/\s+/).map((t) => t.replace(/[!?]+$/, '')).filter(Boolean);
  const chess = new Chess();
  return tokens.map((token, i) => {
    const plain = token.replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O');
    for (const option of [sanEn(plain), plain]) {
      try { return chess.move(option).san.replace(/[+#]/g, ''); } catch { /* probar la otra lectura */ }
    }
    throw new Error(`La jugada ${Math.floor(i / 2) + 1}${i % 2 ? ' de las negras' : ''} («${token}») no es legal en esa posición.`);
  });
};

/** Mensaje en español para una posición armada que no se puede jugar (o null si está bien). */
export const fenProblem = (fen: string): string | null => {
  const result = validateFen(fen);
  if (result.ok) return null;
  const error = result.error ?? '';
  if (/king/i.test(error)) return 'La posición necesita un rey blanco y un rey negro.';
  if (/pawn/i.test(error)) return 'Hay peones en la primera o la última fila.';
  return 'La posición no es válida.';
};

/** Piezas por casilla ("e4" → "P") del campo de posiciones de un FEN. */
export const piecesOf = (fen: string): Record<string, string> => {
  const pieces: Record<string, string> = {};
  fen.split(' ')[0].split('/').forEach((row, i) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { file += Number(ch); continue; }
      pieces[`${FILES[file]}${8 - i}`] = ch;
      file++;
    }
  });
  return pieces;
};

/** Enroques posibles según dónde están el rey y las torres (el docente no los marca a mano). */
const castlingOf = (p: Record<string, string>) => {
  const rights = [
    p.e1 === 'K' && p.h1 === 'R' ? 'K' : '', p.e1 === 'K' && p.a1 === 'R' ? 'Q' : '',
    p.e8 === 'k' && p.h8 === 'r' ? 'k' : '', p.e8 === 'k' && p.a8 === 'r' ? 'q' : '',
  ].join('');
  return rights || '-';
};

/** Arma un FEN a partir de las piezas y el turno (sin captura al paso; los enroques se deducen). */
export const fenOf = (pieces: Record<string, string>, turn: 'w' | 'b') => {
  const rows: string[] = [];
  for (let rank = 8; rank >= 1; rank--) {
    let row = '';
    let empty = 0;
    for (const file of FILES) {
      const piece = pieces[`${file}${rank}`];
      if (!piece) { empty++; continue; }
      row += (empty || '') + piece;
      empty = 0;
    }
    rows.push(row + (empty || ''));
  }
  return `${rows.join('/')} ${turn} ${castlingOf(pieces)} - 0 1`;
};

export const turnOf = (fen: string): 'w' | 'b' => (fen.split(' ')[1] === 'b' ? 'b' : 'w');

/** Ejercicios listos para la pizarra: posiciones clásicas para enseñar. */
export const EXERCISES: { name: string; fen: string }[] = [
  { name: 'Posición inicial', fen: INITIAL_FEN },
  { name: 'Mate de la escalera (dos torres)', fen: '4k3/8/8/8/8/8/R7/1R2K3 w - - 0 1' },
  { name: 'Mate con dama y rey', fen: '4k3/8/8/8/8/8/8/3QK3 w - - 0 1' },
  { name: 'La oposición (rey y peón)', fen: '4k3/8/8/4P3/4K3/8/8/8 w - - 0 1' },
  { name: 'Mate del pasillo', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1' },
  { name: 'Clavada (el alfil va a b5 y clava al caballo)', fen: '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1' },
];
