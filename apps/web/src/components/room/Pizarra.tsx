import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Icon, Button } from '@chessquery/ui-lib';
import { roomsApi } from '../../api/rooms';
import type { DemoView, RoomView } from '../../api/roomTypes';
import { Board, NO_MARKS, parseMarks, type Marks } from '../chess/Board';
import { PromotionPicker, canPromoteFrom } from '../chess/PromotionPicker';
import { PositionEditor } from '../analysis/PositionEditor';
import { placePiece, toggleMark } from '../analysis/position';
import { StatusMessage } from '../StatusMessage';
import { EXERCISES, fenProblem, numbered, piecesOf, playLine, tryMove, turnOf } from '../../lib/chess';

export { numbered } from '../../lib/chess';

/**
 * Pizarra del docente: un tablero libre para armar posiciones de ejercicios y analizar líneas. Todo lo que hace el
 * docente llega a la sala en vivo (la misma versión de la sala que usan los tableros), y al proyector.
 */

const SAVE_DELAY_MS = 300;

type Mode = 'analizar' | 'editar' | 'marcar';
const MODES: [Mode, string, string][] = [
  ['analizar', 'Analizar', 'Mueve las piezas con jugadas legales; la línea queda guardada para ir y volver.'],
  ['editar', 'Armar posición', 'Elige una pieza y toca una casilla para ponerla; «Quitar» las saca.'],
  ['marcar', 'Flechas y casillas', 'Toca dos casillas para una flecha, o la misma dos veces para marcarla.'],
];

/** La posición que se muestra: tras `cursor` jugadas de la línea (sin línea válida, el FEN tal cual). */
const shownOf = (fen: string, moves: string[], cursor: number) => {
  if (fenProblem(fen)) return { fen, last: null };
  const line = playLine(fen, moves, cursor);
  return { fen: line.chess.fen(), last: line.last };
};

interface DemoState { fen: string; moves: string[]; cursor: number; marks: Marks; note: string; visible: boolean }

const initialState = (demo: DemoView | null | undefined): DemoState => ({
  fen: demo?.fen ?? EXERCISES[0].fen, moves: demo?.moves ?? [], cursor: demo?.cursor ?? 0,
  marks: parseMarks(demo?.marks), note: demo?.note ?? '', visible: demo?.visible ?? false,
});

/** Guarda la pizarra unos ms después del último cambio (y nunca una posición inválida). */
const useAutosave = (roomId: number, state: DemoState, onSaved: (r: RoomView) => void) => {
  const save = useMutation({ mutationFn: (s: DemoState) => roomsApi.demo(roomId, {
    fen: s.fen, moves: s.moves, cursor: s.cursor, note: s.note.trim() || null, visible: s.visible,
    marks: s.marks.arrows.length || s.marks.squares.length ? JSON.stringify(s.marks) : null,
  }), onSuccess: onSaved });
  const first = useRef(true);
  const { mutate } = save;
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    if (fenProblem(state.fen)) return undefined;
    const timer = setTimeout(() => mutate(state), SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [state, mutate]);
  return save;
};

const LineNav = ({ state, set }: { state: DemoState; set: (patch: Partial<DemoState>) => void }) => {
  const labels = numbered(state.fen, state.moves);
  const go = (cursor: number) => set({ cursor: Math.max(0, Math.min(state.moves.length, cursor)) });
  return (
    <div className="cq-pizarra-line">
      <div className="cq-actions" role="group" aria-label="Recorrer la línea">
        <Button size="sm" variant="secondary" onClick={() => go(0)} disabled={state.cursor === 0}><Icon name="skip-back" /> Inicio</Button>
        <Button size="sm" variant="secondary" onClick={() => go(state.cursor - 1)} disabled={state.cursor === 0}><Icon name="caret-left" /> Atrás</Button>
        <Button size="sm" variant="secondary" onClick={() => go(state.cursor + 1)} disabled={state.cursor >= state.moves.length}>Adelante <Icon name="caret-right" /></Button>
        <Button size="sm" variant="secondary" onClick={() => go(state.moves.length)} disabled={state.cursor >= state.moves.length}>Final <Icon name="skip-forward" /></Button>
        <Button size="sm" variant="ghost" onClick={() => set({ moves: [], cursor: 0 })} disabled={!state.moves.length}>Borrar línea</Button>
      </div>
      {labels.length > 0 && (
        <ol className="cq-moves cq-pizarra-moves" aria-label="Línea de análisis">
          {labels.map((label, i) => (
            <li key={`${i}-${label}`}>
              <button type="button" className="cq-linkbutton" aria-current={state.cursor === i + 1 ? 'step' : undefined}
                      onClick={() => go(i + 1)}>{label}</button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};

/** Lo que hace un toque en el tablero según el modo (devuelve el cambio de estado y la nueva selección). */
const tap = (mode: Mode, state: DemoState, shown: string, selected: string | null, square: string, piece: { tool: string; promotion: string }):
  { patch?: Partial<DemoState>; selected: string | null } => {
  if (mode === 'editar') return { patch: { fen: placePiece(state.fen, square, piece.tool), moves: [], cursor: 0 }, selected: null };
  if (!selected) return { selected: square };
  if (mode === 'marcar') return { patch: { marks: toggleMark(state.marks, selected, square) }, selected: null };
  const played = tryMove(shown, selected, square, piece.promotion);
  if (!played) return { selected: square === selected ? null : square };
  return { patch: { moves: [...state.moves.slice(0, state.cursor), played.san], cursor: state.cursor + 1 }, selected: null };
};

/** A qué corona el peón elegido; aparece solo si está por coronar. */
const Promotion = ({ fen, selected, value, onChange }: { fen: string; selected: string | null; value: string; onChange: (v: string) => void }) =>
  (selected && canPromoteFrom(piecesOf(fen)[selected], selected)
    ? <PromotionPicker color={turnOf(fen) === 'w' ? 'WHITE' : 'BLACK'} value={value} onChange={onChange} /> : null);

/** Editor del docente (en /club/salas/:id). La sala recibe cada cambio cuando la pizarra está visible. */
export const PizarraEditor = ({ room, onSaved }: { room: RoomView; onSaved: (r: RoomView) => void }) => {
  const [state, setState] = useState<DemoState>(() => initialState(room.demo));
  const [mode, setMode] = useState<Mode>('analizar');
  const [tool, setTool] = useState('Q');
  const [promotion, setPromotion] = useState('q');
  const [selected, setSelected] = useState<string | null>(null);
  const [flip, setFlip] = useState(false);
  const save = useAutosave(room.id, state, onSaved);
  const set = (patch: Partial<DemoState>) => setState((s) => ({ ...s, ...patch }));
  const shown = useMemo(() => shownOf(state.fen, state.moves, state.cursor), [state.fen, state.moves, state.cursor]);
  const problem = fenProblem(state.fen);
  const onSquare = (square: string) => {
    const result = tap(mode, state, shown.fen, selected, square, { tool, promotion });
    if (result.patch) set(result.patch);
    setSelected(result.selected);
  };
  return (
    <div className="cq-pizarra">
      <div className="cq-pizarra-board">
        <Board fen={shown.fen} last={shown.last} marks={state.marks} selected={selected} onSquare={onSquare}
               orientation={flip ? 'black' : 'white'} label="Pizarra del docente" />
        {mode === 'analizar' && <Promotion fen={shown.fen} selected={selected} value={promotion} onChange={setPromotion} />}
        <div className="cq-actions">
          <Button size="sm" variant="secondary" onClick={() => setFlip(!flip)}>Girar tablero</Button>
          <Button size="sm" variant="ghost" onClick={() => set({ marks: NO_MARKS })} disabled={!state.marks.arrows.length && !state.marks.squares.length}>Borrar marcas</Button>
        </div>
      </div>
      <div className="cq-pizarra-side">
        <div className="cq-actions" role="group" aria-label="Qué hace el tablero">
          {MODES.map(([value, label]) => (
            <Button key={value} size="sm" variant={mode === value ? 'primary' : 'secondary'} aria-pressed={mode === value}
                    onClick={() => { setMode(value); setSelected(null); }}>{label}</Button>
          ))}
        </div>
        <p className="cq-muted">{MODES.find(([value]) => value === mode)![2]}</p>
        {problem && <p role="alert" className="cq-error-text">{problem} La sala sigue viendo la última posición válida.</p>}
        {mode === 'editar' ? <PositionEditor fen={state.fen} tool={tool} setTool={setTool} onPosition={(fen) => set({ fen, moves: [], cursor: 0, marks: NO_MARKS })} /> : <LineNav state={state} set={set} />}
        <label className="cq-field">Nota para la sala
          <textarea value={state.note} maxLength={280} rows={2} onChange={(e) => set({ note: e.target.value })}
                    placeholder="Ej.: juegan las blancas y dan mate en dos" />
        </label>
        <div className="cq-actions">
          <Button variant={state.visible ? 'secondary' : 'primary'} onClick={() => set({ visible: !state.visible })}>
            {state.visible ? 'Ocultar a la sala' : 'Mostrar a la sala'}
          </Button>
          <span role="status" className="cq-muted">
            {save.isPending ? 'Guardando…' : state.visible ? 'La sala ve la pizarra en vivo.' : 'Oculta: solo tú la ves.'}
          </span>
        </div>
        <StatusMessage error={save.error} />
      </div>
    </div>
  );
};

/** La pizarra para mirar: alumnos (en su sala) y proyector. */
export const PizarraView = ({ demo, size = 'md' }: { demo: DemoView; size?: 'md' | 'lg' }) => {
  const last = useMemo(() => {
    try { return playLine(demo.fen, demo.moves, demo.cursor).last; } catch { return null; }
  }, [demo.fen, demo.moves, demo.cursor]);
  const labels = numbered(demo.fen, demo.moves);
  const turn = turnOf(demo.position) === 'w' ? 'Juegan las blancas' : 'Juegan las negras';
  return (
    <div className={`cq-pizarra-view cq-pizarra-view-${size}`}>
      <Board fen={demo.position} last={last} marks={parseMarks(demo.marks)} label="Pizarra del docente" size={size} />
      <div className="cq-pizarra-side">
        {demo.note && <p className="cq-pizarra-note">{demo.note}</p>}
        <p className="cq-muted">{turn}</p>
        {labels.length > 0 && (
          <ol className="cq-moves cq-pizarra-moves" aria-label="Línea de análisis">
            {labels.map((label, i) => (
              <li key={`${i}-${label}`} aria-current={demo.cursor === i + 1 ? 'step' : undefined}
                  className={demo.cursor === i + 1 ? 'cq-move-current' : i >= demo.cursor ? 'cq-move-ahead' : undefined}>{label}</li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
};
