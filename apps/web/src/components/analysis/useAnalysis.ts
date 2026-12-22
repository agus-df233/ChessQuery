import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { fromMoves, lineAt, newAnalysis, setComment, type Analysis } from '../../lib/analysis';
import { onDraftChange, readStoredDraft, storeDraft, type GameToAnalyze } from '../../lib/analysisDraft';
import { playLine, turnOf, INITIAL_FEN } from '../../lib/chess';
import { fromFragment, parsePgn, withPath, writePgn } from '../../lib/pgnTree';
import { NO_MARKS, parseMarks, type Marks } from '../chess/Board';

/** Quién queda abajo; `turn` gira el tablero en cada jugada (dos personas en un mismo celular). */
export type Side = 'white' | 'black' | 'turn';
/** Todo lo que está sobre la mesa de análisis y se recuerda en el dispositivo. */
export interface Desk { analysis: Analysis; marks: Marks; side: Side }

const MAX_UNDO = 100;
const SIDES: Side[] = ['white', 'black', 'turn'];
const emptyDesk = (): Desk => ({ analysis: newAnalysis(), marks: NO_MARKS, side: 'white' });

const writeDesk = ({ analysis, marks, side }: Desk) =>
  JSON.stringify({ pgn: writePgn(analysis), en: analysis.path.join('.'), marks: JSON.stringify(marks), side, saved: analysis.saved });

const readSaved = (raw: unknown): Analysis['saved'] => {
  const { id, title } = (raw ?? {}) as Partial<NonNullable<Analysis['saved']>>;
  return Number.isSafeInteger(id) && typeof title === 'string' ? { id: id!, title } : undefined;
};

/** El borrador guardado, validado entero (alguien pudo alterarlo); si no se entiende, un tablero nuevo. */
export const readDesk = (raw: string | null): Desk => {
  if (!raw) return emptyDesk();
  try {
    const saved = JSON.parse(raw) as Partial<Record<'pgn' | 'en' | 'marks' | 'side', string>> & { saved?: unknown };
    const { analysis } = parsePgn(String(saved.pgn ?? ''));
    const side = SIDES.find((s) => s === saved.side) ?? 'white';
    return { analysis: { ...withPath(analysis, String(saved.en ?? '')), saved: readSaved(saved.saved) }, marks: parseMarks(saved.marks), side };
  } catch {
    return emptyDesk();
  }
};

/** Lo que trae la navegación: una partida (estado del enlace) o un análisis compartido (fragmento de la URL). */
const readIncoming = (state: unknown, hash: string): { desk: Partial<Desk> & { analysis: Analysis } } | { error: string } | null => {
  const { analizar: game, compartido } = (state ?? {}) as { analizar?: GameToAnalyze; compartido?: string };
  if (compartido) {
    try { return { desk: { analysis: parsePgn(compartido).analysis } }; } catch { return { error: 'No pudimos leer ese análisis.' }; }
  }
  if (game) {
    try {
      playLine(INITIAL_FEN, game.moves);
      return { desk: { analysis: fromMoves(game.moves, { White: game.white, Black: game.black }), side: game.side ?? 'white' } };
    } catch {
      return { error: 'No pudimos abrir esa partida.' };
    }
  }
  if (!hash) return null;
  const shared = fromFragment(hash);
  return shared ? { desk: { analysis: shared } } : { error: 'El enlace está incompleto o fue modificado.' };
};

interface State { desk: Desk; past: Analysis[] }

/**
 * Estado del tablero de análisis: el borrador vive en el dispositivo y cada cambio se puede deshacer, también abrir
 * otra partida o empezar de nuevo. Con `follow` (el proyector) sigue lo que cambia en otra ventana.
 */
export const useAnalysis = (follow = false) => {
  const [{ desk, past }, setState] = useState<State>(() => ({ desk: readDesk(readStoredDraft()), past: [] }));
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => storeDraft(writeDesk(desk)), [desk]);
  useEffect(() => (follow ? onDraftChange((raw) => setState({ desk: readDesk(raw), past: [] })) : undefined), [follow]);

  const patch = useCallback((change: Partial<Desk>) => setState((s) => ({ ...s, desk: { ...s.desk, ...change } })), []);
  /** Cambia el análisis y permite deshacerlo; las marcas son de la posición anterior y se van. */
  const edit = useCallback((analysis: Analysis, change: Partial<Desk> = {}) => {
    setNotice(null);
    setState((s) => ({ desk: { ...s.desk, marks: NO_MARKS, ...change, analysis }, past: [...s.past, s.desk.analysis].slice(-MAX_UNDO) }));
  }, []);
  const undo = useCallback(() => setState((s) => (s.past.length
    ? { desk: { ...s.desk, marks: NO_MARKS, analysis: s.past[s.past.length - 1] }, past: s.past.slice(0, -1) } : s)), []);

  useIncoming(edit, setNotice);
  const { analysis } = desk;
  const line = useMemo(() => lineAt(analysis), [analysis]);
  return {
    desk, line, notice, setNotice, edit, undo, canUndo: past.length > 0,
    /** Ir a otra jugada no se deshace: no cambia nada. */
    go: useCallback((next: Analysis) => patch({ analysis: next, marks: NO_MARKS }), [patch]),
    comment: useCallback((text: string) => patch({ analysis: setComment(analysis, text) }), [patch, analysis]),
    markSaved: useCallback((saved: Analysis['saved']) => patch({ analysis: { ...analysis, saved } }), [patch, analysis]),
    setMarks: useCallback((marks: Marks) => patch({ marks }), [patch]),
    setSide: useCallback((side: Side) => patch({ side }), [patch]),
    orientation: orientationOf(desk.side, line.chess.fen()),
  };
};
export type AnalysisDesk = ReturnType<typeof useAnalysis>;

const orientationOf = (side: Side, fen: string): 'white' | 'black' => {
  if (side !== 'turn') return side;
  return turnOf(fen) === 'b' ? 'black' : 'white';
};

/** Abre lo que trae el enlace una sola vez y lo saca de la URL: recargar no pisa lo que se analizó después. */
const useIncoming = (open: (a: Analysis, change: Partial<Desk>) => void, notify: (n: { text: string; error?: boolean }) => void) => {
  const location = useLocation();
  const navigate = useNavigate();
  const seen = useRef('');
  useEffect(() => {
    if (seen.current === location.key + location.hash) return;
    seen.current = location.key + location.hash;
    const incoming = readIncoming(location.state, location.hash);
    if (!incoming) return;
    if ('error' in incoming) notify({ text: incoming.error, error: true });
    else {
      const { analysis, ...change } = incoming.desk;
      open(analysis, change);
    }
    navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null });
  }, [location, navigate, open, notify]);
};
