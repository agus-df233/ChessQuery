import { fenProblem, INITIAL_FEN, playSan, sanEn } from './chess';
import { MAX_COMMENT, moveNumber, newAnalysis, pathExists, type Analysis, type Headers, type MoveNode } from './analysis';

/**
 * PGN con variantes y comentarios ↔ árbol de análisis. El lector de chess.js descarta las variantes, por eso este es
 * propio; cada jugada se valida igual con chess.js. El texto viene de afuera (archivo, enlace): tiene topes de tamaño,
 * de jugadas y de profundidad, y nada de lo que trae se interpreta como HTML.
 */

export const MAX_PGN_CHARS = 100_000;
const MAX_MOVES = 2_000;
const MAX_DEPTH = 20;
const MAX_HEADER = 120;
/** Encabezados que se conservan; el resto no se usa. */
const KEPT = ['Event', 'Site', 'Date', 'Round', 'White', 'Black', 'Result'];

const RESULT = /^(1-0|0-1|1\/2-1\/2|\*)$/;
const HEADER = /^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*/;
/** Comentario {…} o ;…, paréntesis, $n, número de jugada o una palabra. */
const TOKEN = /\{([^}]*)\}|;([^\n]*)|([()])|\$\d+|\d+\.+|[^\s(){};]+/g;

const readHeaders = (text: string): { all: Headers; rest: string } => {
  const all: Headers = {};
  let rest = text;
  for (let m = HEADER.exec(rest); m; m = HEADER.exec(rest)) {
    all[m[1]] = m[2].replace(/\\(.)/g, '$1').slice(0, MAX_HEADER);
    rest = rest.slice(m[0].length);
  }
  return { all, rest };
};

/** Piezas en español (D, T, A, C) si las usa y no hay ninguna en inglés: «Re2» solo es ambigua sin este contexto. */
const isSpanish = (text: string) => {
  const moves = text.replace(/\{[^}]*\}|;[^\n]*/g, ' ');
  return /(^|[\s.])[DTAC][a-hx1-8]/.test(moves) && !/(^|[\s.])[KQBN][a-hx1-8]/.test(moves);
};

const cleanSan = (token: string) => token.replace(/^\d+\.+/, '').replace(/[!?]+$/, '').replace(/0/g, 'O');

type Holder = { children: MoveNode[]; comment?: string };
/** Una línea en lectura: el último nodo, su padre y la posición antes y después de esa jugada. */
interface Cursor { node: Holder; parent: Holder; fen: string; before: string; ply: number }

const addSan = (c: Cursor, token: string, spanish: boolean): Cursor => {
  const san = cleanSan(token);
  const played = playSan(c.fen, spanish ? sanEn(san) : san);
  if (!played) {
    const { number, white } = moveNumber(c.fen, 0);
    throw new Error(`La jugada ${number}${white ? '' : ' de las negras'} («${token.slice(0, 12)}») no es legal en esa posición.`);
  }
  let node = c.node.children.find((n) => n.san === played.san);
  if (!node) { node = { san: played.san, children: [] }; c.node.children.push(node); }
  return { node, parent: c.node, fen: played.fen, before: c.fen, ply: c.ply + 1 };
};

const openVariation = (stack: Cursor[], c: Cursor): Cursor => {
  if (c.ply === 0) throw new Error('Hay una variante antes de la primera jugada.');
  if (stack.length >= MAX_DEPTH) throw new Error(`El PGN tiene más de ${MAX_DEPTH} variantes una dentro de otra.`);
  stack.push(c);
  return { node: c.parent, parent: c.parent, fen: c.before, before: c.before, ply: 0 };
};

const closeVariation = (stack: Cursor[]): Cursor => {
  const back = stack.pop();
  if (!back) throw new Error('Sobra un paréntesis de cierre en el PGN.');
  return back;
};

const addComment = (c: Cursor, text: string) => {
  // Las anotaciones de otros programas ([%clk …], [%cal …]) no son texto para leer
  const clean = text.replace(/\[%[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
  if (clean) c.node.comment = `${c.node.comment ? `${c.node.comment} ` : ''}${clean}`.slice(0, MAX_COMMENT);
};

/** Comentario, variante, número o anotación: devuelve dónde sigue la lectura, o null si el token es una jugada. */
const readMark = (m: RegExpMatchArray, stack: Cursor[], cursor: Cursor): Cursor | null => {
  const comment = m[1] ?? m[2];
  if (comment !== undefined) { addComment(cursor, comment); return cursor; }
  if (m[3] === '(') return openVariation(stack, cursor);
  if (m[3] === ')') return closeVariation(stack);
  return /^(\$\d+|\d+\.+|[!?]+|e\.p\.)$/.test(m[0]) ? cursor : null;
};

/** Lee las jugadas y las cuelga de `root`. Termina en el resultado de la partida (dentro de una variante se ignora). */
const readMoves = (root: Holder, fen: string, text: string) => {
  const spanish = isSpanish(text);
  const stack: Cursor[] = [];
  let cursor: Cursor = { node: root, parent: root, fen, before: fen, ply: 0 };
  let moves = 0;
  for (const m of text.matchAll(TOKEN)) {
    const token = m[0];
    const mark = readMark(m, stack, cursor);
    if (mark) { cursor = mark; continue; }
    if (RESULT.test(token)) { if (stack.length) continue; break; }
    if (++moves > MAX_MOVES) throw new Error(`El PGN tiene más de ${MAX_MOVES} jugadas.`);
    cursor = addSan(cursor, token, spanish);
  }
  if (stack.length) throw new Error('Falta cerrar un paréntesis en el PGN.');
};

/** Dónde empieza la segunda partida de un archivo con varias (-1 si hay una sola). */
const secondGame = (moves: string) => moves.replace(/\{[^}]*\}/g, (c) => ' '.repeat(c.length)).search(/^\s*\[\w+\s+"/m);

/** Un PGN como análisis (la primera partida, si trae varias), aunque no tenga jugadas. Lanza si no se puede leer. */
export const parsePgn = (text: string): { analysis: Analysis; more: boolean } => {
  if (text.length > MAX_PGN_CHARS) throw new Error('El PGN es muy grande: el máximo es de 100 KB.');
  const { all, rest } = readHeaders(text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'));
  const fen = all.FEN ?? INITIAL_FEN;
  const problem = fenProblem(fen);
  if (problem) throw new Error(problem);
  const cut = secondGame(rest);
  const analysis = newAnalysis(fen);
  analysis.headers = Object.fromEntries(KEPT.filter((k) => all[k] && !/^[?.*]+$/.test(all[k])).map((k) => [k, all[k]]));
  readMoves(analysis, fen, cut >= 0 ? rest.slice(0, cut) : rest);
  return { analysis, more: cut >= 0 };
};

/** Lee lo que pega o abre una persona: además de {@link parsePgn}, exige jugadas o una posición. */
export const readPgn = (text: string) => {
  const read = parsePgn(text);
  if (!read.analysis.children.length && read.analysis.fen === INITIAL_FEN) throw new Error('No encontramos jugadas en ese texto.');
  return read;
};

const comment = (text?: string) => (text ? [`{${text.replace(/[{}]/g, '').replace(/\s+/g, ' ')}}`] : []);

/** Las jugadas de una línea con sus variantes entre paréntesis. `numbers` y `comments` se omiten en los enlaces. */
const writeLine = (children: MoveNode[], fen: string, ply: number, full: boolean): string[] => {
  const out: string[] = [];
  let siblings = children;
  let at = ply;
  let restart = true;
  const one = (node: MoveNode, force: boolean) => {
    const { number, white } = moveNumber(fen, at);
    const prefix = full && white ? [`${number}.`] : full && force ? [`${number}...`] : [];
    return [...prefix, node.san, ...(full ? comment(node.comment) : [])];
  };
  while (siblings.length) {
    const [main, ...variations] = siblings;
    out.push(...one(main, restart));
    for (const v of variations) {
      out.push('(', ...one(v, true), ...writeLine(v.children, fen, at + 1, full), ')');
    }
    restart = variations.length > 0 || (full && !!main.comment);
    siblings = main.children;
    at++;
  }
  return out;
};

const joinTokens = (tokens: string[]) => tokens.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
const header = (name: string, value: string) => `[${name} "${value.replace(/[\\"]/g, '\\$&').replace(/\s+/g, ' ')}"]`;

/** El análisis como PGN estándar (SAN en inglés), con variantes y comentarios: lo abre cualquier programa. */
export const writePgn = (a: Analysis): string => {
  const headers = { Event: 'Análisis', Site: 'ChessQuery', ...a.headers };
  const setup = a.fen === INITIAL_FEN ? [] : [header('SetUp', '1'), header('FEN', a.fen)];
  const result = a.headers.Result ?? '*';
  const lines = [...Object.entries(headers).filter(([k]) => k !== 'Result').map(([k, v]) => header(k, v)), header('Result', result), ...setup];
  return `${lines.join('\n')}\n\n${joinTokens([...comment(a.comment), ...writeLine(a.children, a.fen, 0, true), result])}\n`;
};

/**
 * Lo que viaja en un enlace: la posición de partida y las jugadas, sin nombres ni comentarios. Va en el fragmento de
 * la URL (#), que el navegador no envía al servidor.
 */
export const toFragment = (a: Analysis): string => {
  const params = new URLSearchParams();
  if (a.fen !== INITIAL_FEN) params.set('fen', a.fen);
  if (a.children.length) params.set('j', joinTokens(writeLine(a.children, a.fen, 0, false)).replace(/ /g, '_'));
  if (a.path.length) params.set('en', a.path.join('.'));
  return params.toString();
};

/** Lee el fragmento de un enlace; null si no trae un análisis o viene alterado. */
export const fromFragment = (hash: string): Analysis | null => {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const [fen, moves] = [params.get('fen'), params.get('j')];
  if (!fen && !moves) return null;
  try {
    const setup = fen ? `[FEN "${fen}"]\n` : '';
    const { analysis } = readPgn(`${setup}${(moves ?? '').replace(/_/g, ' ')}`);
    return withPath(analysis, params.get('en'));
  } catch {
    return null;
  }
};

/** Se para en un lugar guardado («0.0.1») si existe; si no, en la posición inicial. */
export const withPath = (a: Analysis, raw: string | null): Analysis => {
  if (!raw || !/^\d+(\.\d+)*$/.test(raw)) return a;
  const path = raw.split('.').map(Number);
  return pathExists(a, path) ? { ...a, path } : a;
};
