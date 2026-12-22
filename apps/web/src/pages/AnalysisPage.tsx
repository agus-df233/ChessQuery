import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Icon } from '@chessquery/ui-lib';
import { Board } from '../components/chess/Board';
import { BrandLink } from '../components/BackLink';
import { Field } from '../components/Field';
import { AnalysisBoard, StepNav } from '../components/analysis/AnalysisBoard';
import { MoveTree } from '../components/analysis/MoveTree';
import { OpenPgnDialog } from '../components/analysis/OpenPgnDialog';
import { PositionEditor } from '../components/analysis/PositionEditor';
import { SaveBar } from '../components/analysis/SaveBar';
import { SavedAnalyses } from '../components/analysis/SavedAnalyses';
import { ShareDialog } from '../components/analysis/ShareDialog';
import { placePiece } from '../components/analysis/position';
import { useAnalysis, type AnalysisDesk } from '../components/analysis/useAnalysis';
import { ScreenControls, useIdle, useScreenMode, useWakeLock } from '../components/screen/ScreenKit';
import { MAX_COMMENT, commentAt, inVariation, makeMain, moveNumber, newAnalysis, nodesAt, removeCurrent, statusOf } from '../lib/analysis';
import { fenProblem, sanEs } from '../lib/chess';
import { downloadPgn } from '../lib/download';
import { writePgn } from '../lib/pgnTree';

type Mode = 'jugar' | 'armar' | 'marcar';
const MODES: [Mode, string][] = [['jugar', 'Jugar'], ['armar', 'Armar posición'], ['marcar', 'Flechas y casillas']];

const titleOf = ({ desk: { analysis: { headers } } }: AnalysisDesk) =>
  (headers.White && headers.Black ? `${headers.White} vs ${headers.Black}` : null);

/** Girar el tablero, o que gire solo en cada turno para jugar dos personas en un mismo celular. */
const Orientation = ({ desk }: { desk: AnalysisDesk }) => (
  <>
    <Button variant="secondary" onClick={() => desk.setSide(desk.orientation === 'white' ? 'black' : 'white')}>Girar</Button>
    <label className="cq-turn-check">
      <input type="checkbox" checked={desk.desk.side === 'turn'} onChange={(e) => desk.setSide(e.target.checked ? 'turn' : desk.orientation)} />
      Girar en cada turno
    </label>
  </>
);

/** Jugadas, comentario y lo que se puede hacer con la jugada en que estamos. */
const LinePanel = ({ desk }: { desk: AnalysisDesk }) => {
  const { analysis } = desk.desk;
  const started = analysis.path.length > 0;
  return (
    <>
      <MoveTree analysis={analysis} onGo={(path) => desk.go({ ...analysis, path })} />
      {started && (
        <div className="cq-actions">
          {inVariation(analysis) && <Button size="sm" variant="secondary" onClick={() => desk.edit(makeMain(analysis))}>Dejar como línea principal</Button>}
          <Button size="sm" variant="ghost" onClick={() => desk.edit(removeCurrent(analysis))}>Borrar desde esta jugada</Button>
        </div>
      )}
      <Field label={started ? 'Comentario de esta jugada' : 'Comentario de la posición'}>
        <textarea className="cq-input" rows={2} maxLength={MAX_COMMENT} value={commentAt(analysis)}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => desk.comment(e.target.value)} />
      </Field>
    </>
  );
};

/** Abrir, descargar, compartir, proyectar y empezar de nuevo. */
const FileActions = ({ desk }: { desk: AnalysisDesk }) => {
  const [dialog, setDialog] = useState<'pgn' | 'compartir' | null>(null);
  const { analysis } = desk.desk;
  const close = () => setDialog(null);
  const replace = (next: typeof analysis, text: string) => { desk.edit(next); desk.setNotice({ text }); };
  return (
    <div className="cq-actions">
      <Button size="sm" variant="secondary" onClick={() => setDialog('pgn')}>Abrir partida</Button>
      <Button size="sm" variant="secondary" onClick={() => setDialog('compartir')}>Compartir</Button>
      <Button size="sm" variant="secondary" onClick={() => downloadPgn(writePgn(analysis), 'analisis.pgn')}>Descargar PGN</Button>
      <Button size="sm" variant="secondary" onClick={() => window.open('/analisis?modo=proyector', '_blank')}>Abrir en el proyector</Button>
      <Button size="sm" variant="ghost" onClick={() => replace(newAnalysis(), 'Tablero nuevo. «Deshacer» recupera el anterior.')}>Empezar de nuevo</Button>
      <ShareDialog analysis={analysis} open={dialog === 'compartir'} onClose={close} />
      <OpenPgnDialog open={dialog === 'pgn'} onClose={close} onOpen={(next, more) => {
        close();
        replace(next, more ? 'El archivo trae varias partidas: abrimos la primera.' : 'Partida abierta. «Deshacer» vuelve a lo que tenías.');
      }} />
    </div>
  );
};

/** Armar una posición sin tocar el análisis: recién al jugar desde ella pasa a ser la nueva posición de partida. */
const SetupBoard = ({ desk, onDone }: { desk: AnalysisDesk; onDone: () => void }) => {
  const [fen, setFen] = useState(() => desk.line.chess.fen());
  const [tool, setTool] = useState('Q');
  const problem = fenProblem(fen);
  return (
    <div className="cq-pizarra">
      <div className="cq-pizarra-board">
        <Board fen={fen} orientation={desk.orientation} onSquare={(square) => setFen(placePiece(fen, square, tool))} label="Posición para armar" />
      </div>
      <div className="cq-pizarra-side">
        <p className="cq-muted">Elige una pieza y toca una casilla para ponerla. «Quitar» las saca.</p>
        <PositionEditor fen={fen} onPosition={setFen} tool={tool} setTool={setTool} />
        {problem && <p role="alert" className="cq-error-text">{problem}</p>}
        <div className="cq-actions">
          <Button disabled={!!problem} onClick={() => { desk.edit(newAnalysis(fen)); onDone(); }}>Jugar desde aquí</Button>
          <Button variant="ghost" onClick={onDone}>Cancelar</Button>
        </div>
      </div>
    </div>
  );
};

const PlayArea = ({ desk, marking, actions }: { desk: AnalysisDesk; marking: boolean; actions: ReactNode }) => (
  <div className="cq-pizarra">
    <div className="cq-pizarra-board">
      <AnalysisBoard desk={desk} marking={marking} />
      <div className="cq-actions">
        <StepNav desk={desk} />
        <Button variant="secondary" onClick={desk.undo} disabled={!desk.canUndo}><Icon name="arrow-u-up-left" /> Deshacer</Button>
        <Orientation desk={desk} />
      </div>
    </div>
    <div className="cq-pizarra-side">
      <p role="status" className="cq-analysis-status">{statusOf(desk.line)}</p>
      {marking && <p className="cq-muted">Toca dos casillas para una flecha, o la misma dos veces para marcarla. Se borran al cambiar de jugada.</p>}
      <LinePanel desk={desk} />
      {actions}
      <FileActions desk={desk} />
    </div>
  </div>
);

const Workbench = ({ desk, actions }: { desk: AnalysisDesk; actions: ReactNode }) => {
  const [mode, setMode] = useState<Mode>('jugar');
  return (
    <>
      <div className="cq-actions" role="group" aria-label="Qué hace el tablero">
        {MODES.map(([value, label]) => (
          <Button key={value} size="sm" variant={mode === value ? 'primary' : 'secondary'} aria-pressed={mode === value} onClick={() => setMode(value)}>{label}</Button>
        ))}
      </div>
      {desk.notice && <p role={desk.notice.error ? 'alert' : 'status'} className={desk.notice.error ? 'cq-error-text' : 'cq-muted'}>{desk.notice.text}</p>}
      {mode === 'armar' ? <SetupBoard desk={desk} onDone={() => setMode('jugar')} /> : <PlayArea desk={desk} marking={mode === 'marcar'} actions={actions} />}
    </>
  );
};

/** La jugada en que estamos, en grande para la sala («12… Cc6»). */
const currentLabel = ({ desk: { analysis } }: AnalysisDesk) => {
  const last = nodesAt(analysis, analysis.path).at(-1);
  if (!last) return 'Posición inicial';
  const { number, white } = moveNumber(analysis.fen, analysis.path.length - 1);
  return `${number}${white ? '.' : '…'} ${sanEs(last.san)}`;
};

/** /analisis?modo=proyector: el mismo análisis en grande. Sigue en vivo al tablero abierto en otra ventana del equipo. */
const AnalysisScreen = () => {
  const desk = useAnalysis(true);
  const { mode, setMode } = useScreenMode();
  const idle = useIdle();
  useWakeLock();
  return (
    <main className={`cq-screen${idle ? ' cq-screen-idle' : ''}`} data-modo={mode}>
      <header className="cq-screen-head"><h1>{titleOf(desk) ?? 'Tablero de análisis'}</h1></header>
      <section className="cq-screen-panel cq-pizarra-view cq-pizarra-view-lg">
        <div><AnalysisBoard desk={desk} size="lg" /></div>
        <div className="cq-pizarra-side">
          <p className="cq-pizarra-note">{currentLabel(desk)}</p>
          <p role="status">{statusOf(desk.line)}</p>
          {commentAt(desk.desk.analysis) && <p>{commentAt(desk.desk.analysis)}</p>}
          <StepNav desk={desk} />
        </div>
      </section>
      <ScreenControls mode={mode} setMode={setMode} />
    </main>
  );
};

/** `account`: dentro de la app se guarda en la cuenta; sin sesión se ofrece entrar, y el borrador espera en el equipo. */
const AnalysisDeskPage = ({ account }: { account: boolean }) => {
  const desk = useAnalysis();
  const title = titleOf(desk);
  return (
    <div className="cq-page">
      <div>
        <h1 style={{ margin: 0 }}>{title ?? 'Tablero de análisis'}</h1>
        <p className="cq-muted" style={{ margin: 0 }}>{title ? 'Prueba otras jugadas: la partida original queda intacta.' : 'Juega por los dos lados y prueba variantes.'}</p>
      </div>
      <Workbench desk={desk} actions={account ? <SaveBar desk={desk} title={title} />
        : <p style={{ margin: 0 }}><Link to="/app/analisis">Guardar en mi cuenta</Link></p>} />
      {account && <SavedAnalyses desk={desk} />}
    </div>
  );
};

/** /app/analisis: el tablero dentro de la app. */
export const AnalysisPage = () => <AnalysisDeskPage account />;

/** /analisis: el tablero sin cuenta, o la pantalla para el proyector con `?modo=`. */
export const PublicAnalysisPage = () => {
  const [params] = useSearchParams();
  if (params.has('modo')) return <AnalysisScreen />;
  return (
    <main className="cq-page cq-public-page">
      <BrandLink />
      <AnalysisDeskPage account={false} />
    </main>
  );
};
