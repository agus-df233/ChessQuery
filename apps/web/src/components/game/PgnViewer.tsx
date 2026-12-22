import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { Button, Icon } from '@chessquery/ui-lib';
import { Board } from '../chess/Board';
import { INITIAL_FEN, numbered, playLine } from '../../lib/chess';

/**
 * Visor de partidas: reproduce jugada por jugada una partida terminada (en línea o pasada desde una planilla). Botones,
 * flechas del teclado, clic en cualquier jugada y reproducción automática que se puede pausar (WCAG 2.2.2).
 */

const AUTOPLAY_MS = 1_500;

/** Jugadas (SAN) y encabezados de un PGN. Lanza si el PGN no se puede leer o trae jugadas ilegales. */
export const parsePgn = (pgn: string) => {
  const chess = new Chess();
  chess.loadPgn(pgn);
  return { moves: chess.history(), headers: chess.getHeaders() };
};

export interface PgnViewerProps {
  moves: string[];
  /** Posición de partida (por omisión, la inicial). */
  fen?: string;
  /** Arranca al final (partida terminada) o en la posición inicial. */
  startAtEnd?: boolean;
  /** Reproduce sola al abrir (pantalla de la sala). */
  autoplay?: boolean;
  /** Al terminar la reproducción automática vuelve a empezar (monitor). */
  loop?: boolean;
  size?: 'md' | 'lg';
  label?: string;
  orientation?: 'white' | 'black';
  /** Lista de jugadas clicables (en la pantalla de la sala se omite: basta la jugada actual). */
  showList?: boolean;
}

const useAutoplay = (count: number, ply: number, setPly: (p: number | ((p: number) => number)) => void, initial: boolean, loop: boolean) => {
  const [playing, setPlaying] = useState(initial);
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => setPly((p) => {
      if (p < count) return p + 1;
      if (!loop) setPlaying(false);
      return loop ? 0 : p;
    }), AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [playing, count, loop, setPly]);
  return { playing, toggle: () => { if (!playing && ply >= count) setPly(0); setPlaying(!playing); } };
};

/** Inicio, atrás, reproducir o pausar, adelante y final. */
const Controls = ({ ply, count, go, auto }: { ply: number; count: number; go: (p: number) => void; auto: { playing: boolean; toggle: () => void } }) => (
  <div className="cq-actions" role="group" aria-label="Recorrer la partida">
    <Button size="sm" variant="secondary" onClick={() => go(0)} disabled={ply === 0} aria-label="Al inicio"><Icon name="skip-back" /></Button>
    <Button size="sm" variant="secondary" onClick={() => go(ply - 1)} disabled={ply === 0} aria-label="Jugada anterior"><Icon name="caret-left" /></Button>
    <Button size="sm" variant={auto.playing ? 'primary' : 'secondary'} onClick={auto.toggle} disabled={!count}>
      {auto.playing ? 'Pausar' : 'Reproducir'}
    </Button>
    <Button size="sm" variant="secondary" onClick={() => go(ply + 1)} disabled={ply >= count} aria-label="Jugada siguiente"><Icon name="caret-right" /></Button>
    <Button size="sm" variant="secondary" onClick={() => go(count)} disabled={ply >= count} aria-label="Al final"><Icon name="skip-forward" /></Button>
  </div>
);

/** La lista de jugadas: cada una es un botón que lleva a esa posición. */
const MoveButtons = ({ labels, ply, go }: { labels: string[]; ply: number; go: (p: number) => void }) => (
  <ol className="cq-moves cq-pizarra-moves" aria-label="Jugadas">
    {labels.map((text, i) => (
      <li key={`${i}-${text}`}>
        <button type="button" className="cq-linkbutton" aria-current={ply === i + 1 ? 'step' : undefined} onClick={() => go(i + 1)}>{text}</button>
      </li>
    ))}
  </ol>
);

const where = (ply: number, labels: string[]) =>
  (ply === 0 ? 'Posición inicial' : `Jugada ${ply} de ${labels.length}: ${labels[ply - 1].replace(/^\d+\.+\s/, '')}`);

const DEFAULTS = { fen: INITIAL_FEN, startAtEnd: true, autoplay: false, loop: false, size: 'md', label: 'Partida', orientation: 'white', showList: true } as const;

export const PgnViewer = (props: PgnViewerProps) => {
  const { moves, fen, startAtEnd, autoplay, loop, size, label, orientation, showList } = { ...DEFAULTS, ...props };
  const [ply, setPly] = useState(startAtEnd && !autoplay ? moves.length : 0);
  const line = useMemo(() => playLine(fen, moves), [fen, moves]);
  const auto = useAutoplay(moves.length, ply, setPly, autoplay, loop);
  const labels = numbered(fen, moves);
  const go = (p: number) => setPly(Math.max(0, Math.min(moves.length, p)));
  const keys: Record<string, () => number> = { ArrowLeft: () => ply - 1, ArrowRight: () => ply + 1, Home: () => 0, End: () => moves.length };
  const onKey = (e: React.KeyboardEvent) => { if (keys[e.key]) { e.preventDefault(); go(keys[e.key]()); } };
  return (
    <div className={`cq-viewer cq-viewer-${size}`} role="group" aria-label={label} tabIndex={0} onKeyDown={onKey}>
      <Board fen={line.fens[ply]} last={line.steps[ply - 1] ?? null} label={`${label}: posición tras ${ply} de ${moves.length} jugadas`}
             size={size} orientation={orientation} />
      <div className="cq-viewer-side">
        <Controls ply={ply} count={moves.length} go={go} auto={auto} />
        <p className="cq-muted" aria-live="polite">{where(ply, labels)}</p>
        {showList && labels.length > 0 && <MoveButtons labels={labels} ply={ply} go={go} />}
      </div>
    </div>
  );
};
