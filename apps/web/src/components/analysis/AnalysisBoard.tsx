import { useEffect, useState } from 'react';
import { Button, Icon } from '@chessquery/ui-lib';
import { canGoForward, play, step, type Step } from '../../lib/analysis';
import { piecesOf, targetsOf, turnOf } from '../../lib/chess';
import { Board } from '../chess/Board';
import { PromotionPicker, canPromoteFrom } from '../chess/PromotionPicker';
import { toggleMark } from './position';
import type { AnalysisDesk } from './useAnalysis';

const isOwn = (piece: string | undefined, turn: 'w' | 'b') => !!piece && (piece === piece.toUpperCase()) === (turn === 'w');

/** El tablero para jugar por los dos lados (o marcar): toca una pieza, ve a dónde puede ir y toca el destino. */
export const AnalysisBoard = ({ desk, marking = false, size }: { desk: AnalysisDesk; marking?: boolean; size?: 'md' | 'lg' }) => {
  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState('q');
  const { analysis, marks } = desk.desk;
  const fen = desk.line.chess.fen();
  const turn = turnOf(fen);
  const pieces = piecesOf(fen);
  useEffect(() => setSelected(null), [fen, marking]);

  const mark = (square: string) => {
    if (selected) desk.setMarks(toggleMark(marks, selected, square));
    setSelected(selected ? null : square);
  };
  const move = (square: string) => {
    if (isOwn(pieces[square], turn)) { setSelected(square === selected ? null : square); return; }
    const next = selected && play(analysis, selected, square, promotion);
    setSelected(null);
    if (!next) return;
    // Repetir una jugada que ya estaba solo avanza: no hay nada que deshacer
    if (next.children === analysis.children) desk.go(next); else desk.edit(next);
  };
  const hints = selected && !marking ? targetsOf(fen, selected) : undefined;
  return (
    <>
      <Board fen={fen} last={desk.line.last} marks={marks} selected={selected} hints={hints} size={size} orientation={desk.orientation}
             onSquare={marking ? mark : move} label="Tablero de análisis" />
      {!marking && canPromoteFrom(selected ? pieces[selected] : undefined, selected) && (
        <PromotionPicker color={turn === 'w' ? 'WHITE' : 'BLACK'} value={promotion} onChange={setPromotion} />
      )}
    </>
  );
};

const KEYS: Record<string, Step> = { ArrowLeft: 'back', ArrowRight: 'forward' };
const typing = (target: EventTarget | null) => target instanceof HTMLElement && !!target.closest('input, textarea, select, dialog, [role=dialog]');

/** Inicio, atrás, adelante y final; también con las flechas del teclado (salvo mientras se escribe). */
export const StepNav = ({ desk }: { desk: AnalysisDesk }) => {
  const { desk: { analysis }, go } = desk;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!KEYS[e.key] || e.altKey || e.metaKey || e.ctrlKey || typing(e.target)) return;
      e.preventDefault();
      go(step(analysis, KEYS[e.key]));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [analysis, go]);
  const atStart = !analysis.path.length;
  const atEnd = !canGoForward(analysis);
  const button = (to: Step, label: string, icon: 'skip-back' | 'caret-left' | 'caret-right' | 'skip-forward', disabled: boolean) => (
    <Button variant="secondary" aria-label={label} disabled={disabled} onClick={() => go(step(analysis, to))}><Icon name={icon} /></Button>
  );
  return (
    <div className="cq-actions" role="group" aria-label="Recorrer las jugadas">
      {button('start', 'Al inicio', 'skip-back', atStart)}
      {button('back', 'Jugada anterior', 'caret-left', atStart)}
      {button('forward', 'Jugada siguiente', 'caret-right', atEnd)}
      {button('end', 'Al final', 'skip-forward', atEnd)}
    </div>
  );
};
