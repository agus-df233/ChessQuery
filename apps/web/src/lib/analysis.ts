import { fenProblem, INITIAL_FEN, playLine, sanEs, tryMove, turnOf, type Line } from './chess';

/**
 * Análisis de una posición o partida: un árbol de jugadas con variantes. Todo son funciones puras que devuelven un
 * análisis nuevo; jugar algo distinto a lo que seguía crea una variante y nunca borra la línea que ya estaba.
 */

/** Una jugada (SAN en inglés) y lo que puede seguir: `children[0]` continúa la línea, el resto son variantes. */
export interface MoveNode { san: string; comment?: string; children: MoveNode[] }
/** Datos de la partida (Blancas, Negras, Resultado…); se quedan en el dispositivo y no viajan en los enlaces. */
export type Headers = Record<string, string>;
/** `path`: dónde está parado quien analiza, como índices de hijo desde la posición inicial ([] = antes de jugar). */
export interface Analysis {
  fen: string; headers: Headers; comment?: string; children: MoveNode[]; path: number[];
  /** El guardado de la cuenta del que viene: los cambios vuelven a él. Una partida nueva no lo hereda. */
  saved?: { id: number; title: string };
}

type Parent = { children: MoveNode[]; comment?: string };

export const MAX_COMMENT = 500;

export const newAnalysis = (fen = INITIAL_FEN): Analysis => ({ fen, headers: {}, children: [], path: [] });

/** Una partida ya jugada (SAN en inglés) como línea principal, parada en la posición inicial. */
export const fromMoves = (moves: string[], headers: Headers = {}, fen = INITIAL_FEN): Analysis => {
  const children = moves.reduceRight<MoveNode[]>((next, san) => [{ san, children: next }], []);
  return { fen, headers, children, path: [] };
};

/** Las jugadas desde el inicio hasta `path`. */
export const nodesAt = (a: Pick<Analysis, 'children'>, path: number[]): MoveNode[] => {
  const nodes: MoveNode[] = [];
  let parent: Parent = a;
  for (const i of path) {
    parent = parent.children[i];
    nodes.push(parent as MoveNode);
  }
  return nodes;
};

/** ¿Existe ese lugar del árbol? (el borrador guardado o un enlace pueden venir alterados). */
export const pathExists = (a: Analysis, path: number[]) => {
  let parent: Parent | undefined = a;
  for (const i of path) parent = parent?.children[i];
  return !!parent;
};

/** Posición actual: tablero, última jugada y las reglas ya aplicadas (chess.js). */
export const lineAt = (a: Analysis): Line => playLine(a.fen, nodesAt(a, a.path).map((n) => n.san));

const parentAt = (a: Analysis, path: number[]): Parent => nodesAt(a, path).at(-1) ?? a;

/** Copia el árbol cambiando solo el nodo de `path` (y sus antecesores). */
const update = (a: Analysis, path: number[], change: (p: Parent) => Partial<Parent>): Analysis => {
  const chain = [a as Parent, ...nodesAt(a, path)];
  let next: Parent = { ...chain[path.length], ...change(chain[path.length]) };
  for (let depth = path.length - 1; depth >= 0; depth--) {
    const children = [...chain[depth].children];
    children[path[depth]] = next as MoveNode;
    next = { ...chain[depth], children };
  }
  return next as Analysis;
};

/** Agrega una jugada legal (SAN) después de `path`; si ya estaba, solo avanza hasta ella. */
export const addMove = (a: Analysis, path: number[], san: string): Analysis => {
  const { children } = parentAt(a, path);
  const known = children.findIndex((c) => c.san === san);
  if (known >= 0) return { ...a, path: [...path, known] };
  const next = update(a, path, (p) => ({ children: [...p.children, { san, children: [] }] }));
  return { ...next, path: [...path, children.length] };
};

/** Juega de casilla a casilla desde la posición actual. null si es ilegal. */
export const play = (a: Analysis, from: string, to: string, promotion = 'q'): Analysis | null => {
  const played = tryMove(lineAt(a).chess.fen(), from, to, promotion);
  return played && addMove(a, a.path, played.san);
};

/** Hasta el final de la línea que sigue desde `path`. */
export const endOf = (a: Analysis, path: number[]) => {
  const end = [...path];
  let { children } = parentAt(a, path);
  while (children.length) { end.push(0); children = children[0].children; }
  return end;
};

export type Step = 'start' | 'back' | 'forward' | 'end';
export const step = (a: Analysis, to: Step): Analysis => {
  const target: Record<Step, () => number[]> = {
    start: () => [],
    back: () => a.path.slice(0, -1),
    forward: () => (parentAt(a, a.path).children.length ? [...a.path, 0] : a.path),
    end: () => endOf(a, a.path),
  };
  return { ...a, path: target[to]() };
};

export const canGoForward = (a: Analysis) => parentAt(a, a.path).children.length > 0;

/** Borra la jugada actual y todo lo que sigue; queda parado en la anterior. */
export const removeCurrent = (a: Analysis): Analysis => {
  if (!a.path.length) return a;
  const parent = a.path.slice(0, -1);
  const index = a.path[a.path.length - 1];
  return { ...update(a, parent, (p) => ({ children: p.children.filter((_, i) => i !== index) })), path: parent };
};

/** ¿La jugada actual está en una variante? */
export const inVariation = (a: Analysis) => a.path.some((i) => i > 0);

/** La línea actual pasa a ser la principal; la que estaba queda como variante. */
export const makeMain = (a: Analysis): Analysis => {
  let next = a;
  a.path.forEach((index, depth) => {
    if (index === 0) return;
    // Los antecesores ya quedaron en la línea principal: su camino son puros ceros
    next = update(next, Array<number>(depth).fill(0), (p) => ({
      children: [p.children[index], ...p.children.filter((_, i) => i !== index)],
    }));
  });
  return { ...next, path: a.path.map(() => 0) };
};

export const commentAt = (a: Analysis) => parentAt(a, a.path).comment ?? '';
export const setComment = (a: Analysis, text: string): Analysis =>
  update(a, a.path, () => ({ comment: text.slice(0, MAX_COMMENT) || undefined }));

/** La línea que se está mirando, completa (lo jugado hasta acá y lo que sigue). */
export const currentLine = (a: Analysis) => nodesAt(a, endOf(a, a.path)).map((n) => n.san);

/** Número de jugada de cada medio movimiento según la posición de partida. */
export const moveNumber = (fen: string, ply: number) => {
  const index = ply + (turnOf(fen) === 'b' ? 1 : 0);
  return { number: (Number(fen.split(' ')[5]) || 1) + Math.floor(index / 2), white: index % 2 === 0 };
};

export interface MoveItem { path: number[]; label: string; comment?: string }
/** Un tramo seguido de jugadas de una misma línea; `depth` 0 es la principal. */
export interface MoveBlock { depth: number; items: MoveItem[] }

/**
 * El árbol como tramos para mostrar: la línea principal se corta donde hay variantes y sigue después. Al empezar un
 * tramo siempre va el número («12… Cc6» si juegan las negras).
 */
export const moveBlocks = (a: Analysis): MoveBlock[] => {
  const blocks: MoveBlock[] = [];
  const walk = (start: MoveNode, startPath: number[], depth: number, rivals: MoveNode[] = []) => {
    let block: MoveBlock = { depth, items: [] };
    blocks.push(block);
    let node: MoveNode | undefined = start;
    let path = startPath;
    let siblings = rivals;
    while (node) {
      const { number, white } = moveNumber(a.fen, path.length - 1);
      const prefix = white ? `${number}. ` : block.items.length === 0 ? `${number}… ` : '';
      block.items.push({ path, label: `${prefix}${sanEs(node.san)}`, comment: node.comment });
      if (siblings.length) {
        const parent = path.slice(0, -1);
        siblings.forEach((v, i) => walk(v, [...parent, i + 1], depth + 1));
        block = { depth, items: [] };
        blocks.push(block);
      }
      siblings = node.children.slice(1);
      path = [...path, 0];
      node = node.children[0];
    }
  };
  if (a.children.length) walk(a.children[0], [0], 0, a.children.slice(1));
  return blocks.filter((b) => b.items.length > 0);
};

/** Cómo está la posición, en palabras. */
export const statusOf = ({ chess }: Line): string => {
  const white = chess.turn() === 'w';
  if (chess.isCheckmate()) return `Jaque mate: ganan las ${white ? 'negras' : 'blancas'}.`;
  if (chess.isStalemate()) return 'Tablas por rey ahogado.';
  if (chess.isInsufficientMaterial()) return 'Tablas: no queda material para dar mate.';
  if (chess.isThreefoldRepetition()) return 'La posición se repitió tres veces: se pueden pedir tablas.';
  return `Juegan las ${white ? 'blancas' : 'negras'}${chess.isCheck() ? ', en jaque' : ''}.`;
};

/** Un análisis desde una posición armada o pegada; null si no se puede jugar. */
export const fromFen = (fen: string) => (fenProblem(fen) ? null : newAnalysis(fen));
