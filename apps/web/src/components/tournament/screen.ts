import type { BoardView, GameResult, LiveView, PlayerRef, RoundView } from '../../api/tournamentTypes';

/**
 * Lógica pura de la pantalla de la sala (TV o proyector): qué paneles rotan, cuántas filas caben, la línea de estado
 * y qué resultados acaban de llegar. Sin React, para probarla sola.
 */

export type ScreenMode = 'tv' | 'proyector';
export type PanelKind = 'boards' | 'standings' | 'podium' | 'game' | 'follow';
/** `size`: filas de cada página de ese panel (las páginas se reparten en partes iguales: 12 mesas en 2 → 6 y 6). */
export type Panel = { kind: PanelKind; page: number; size: number };

export const DEFAULT_ROWS = 12;
export const DEFAULT_ROTATION_S = 15;

/**
 * Filas que caben sin desplazar la página. Un proyector suele tener 768 o 720 px de alto, letra más grande y un
 * margen de seguridad por si recorta los bordes: por eso reserva más alto para la cabecera y usa filas más altas.
 */
const RESERVED_PX: Record<ScreenMode, number> = { tv: 330, proyector: 370 };
const ROW_PX: Record<ScreenMode, number> = { tv: 62, proyector: 60 };

export const rowsFor = (height: number, mode: ScreenMode) =>
  Math.max(3, Math.min(16, Math.floor((height - RESERVED_PX[mode]) / ROW_PX[mode])));

/** Filas enteras que caben en `space` px con filas de `rowHeight` px (entre 3 y 16; sin medida, las de siempre). */
export const fitRows = (space: number, rowHeight: number) =>
  rowHeight > 0 ? Math.max(3, Math.min(16, Math.floor(space / rowHeight))) : DEFAULT_ROWS;

/** La ronda en curso (o la última jugada): la de número más alto, venga en el orden que venga. */
export const currentRound = (rounds: RoundView[]): RoundView | undefined =>
  rounds.reduce<RoundView | undefined>((best, r) => (!best || r.number > best.number ? r : best), undefined);

const pagesOf = (n: number, rows: number) => Math.max(1, Math.ceil(n / rows));
const pagesFor = (kind: PanelKind, n: number, rows: number): Panel[] => {
  if (!n) return [];
  const pages = pagesOf(n, rows);
  const size = Math.ceil(n / pages);
  return Array.from({ length: pages }, (_, page) => ({ kind, page, size }));
};

/**
 * Paneles que rotan: las mesas de la ronda en curso y la clasificación, de a `rows` filas; al terminar, el podio en
 * lugar de las mesas. Con algo que mostrar, cierra con un panel grande para seguir el torneo desde el celular.
 */
export const panelsOf = (live: LiveView, rows = DEFAULT_ROWS, withFollow = false): Panel[] => {
  const finished = live.detail.tournament.status === 'FINISHED';
  const boards = finished ? 0 : currentRound(live.rounds)?.boards.length ?? 0;
  const podium: Panel[] = finished && live.standings.length ? [{ kind: 'podium', page: 0, size: 3 }] : [];
  // La última partida anotada publicada se reproduce en su propio panel (la «partida destacada»)
  const game: Panel[] = live.featured ? [{ kind: 'game', page: 0, size: 0 }] : [];
  const list = [...podium, ...pagesFor('boards', boards, rows), ...pagesFor('standings', live.standings.length, rows), ...game];
  return list.length && withFollow ? [...list, { kind: 'follow', page: 0, size: 0 }] : list;
};

export const sliceOf = <T,>(rows: T[], page: number, size: number) => rows.slice(page * size, (page + 1) * size);

/** Mesas con resultado (el bye ya viene cargado) sobre el total de la ronda. */
export const progressOf = (boards: BoardView[]) => ({ done: boards.filter((b) => b.result).length, total: boards.length });

/** Línea bajo el nombre del torneo: inscritos, avance de la ronda o cierre. */
export const statusLine = (live: LiveView): string => {
  const t = live.detail.tournament;
  if (t.status === 'OPEN') return `Inscritos: ${t.playerCount} · el torneo aún no comienza`;
  if (t.status === 'FINISHED') return `Torneo terminado · ${t.roundsPlanned} rondas`;
  const round = currentRound(live.rounds);
  if (!round) return `Ronda 0 de ${t.roundsPlanned}`;
  const { done, total } = progressOf(round.boards);
  const head = `Ronda ${round.number} de ${t.roundsPlanned}`;
  if (done < total) return `${head} · ${done} de ${total} mesas terminadas`;
  return round.number < t.roundsPlanned ? `${head} terminada · próxima ronda en preparación` : `${head} terminada · resultados finales en preparación`;
};

/** Mesas cuyo resultado cambió respecto del estado anterior de la misma ronda (sin estado anterior: ninguna). */
export const changedBoards = (before: Map<number, GameResult | null> | undefined, boards: BoardView[]) =>
  before ? boards.filter((b) => b.result && before.get(b.board) !== b.result).map((b) => b.board) : [];

export const playerName = (p: PlayerRef) => (p.title ? `${p.title} ${p.name}` : p.name);

/** `?modo=` de la URL; si no viene, el último elegido en este navegador; si no, TV. */
export const parseMode = (param: string | null, stored: string | null): ScreenMode => {
  const value = param ?? stored;
  return value === 'proyector' ? 'proyector' : 'tv';
};

/** `?rotacion=` en segundos, entre 5 y 120 (cualquier otra cosa: 15 s). */
export const parseRotation = (param: string | null) => {
  const seconds = Number(param);
  return Number.isFinite(seconds) && seconds >= 5 && seconds <= 120 ? seconds : DEFAULT_ROTATION_S;
};
