import { type RefObject, Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorAlert, Skeleton } from '@chessquery/ui-lib';
import type { GameResult, LiveView, RoundView } from '../api/tournamentTypes';
import { QrCode } from '../components/QrCode';
import { useLiveTournament } from '../components/tournament/useLiveTournament';
import {
  type Panel, type ScreenMode, changedBoards, currentRound, fitRows, panelsOf, playerName, rowsFor, sliceOf, statusLine,
} from '../components/tournament/screen';
import { ScreenControls, useIdle, useScreenMode, useViewportHeight, useWakeLock } from '../components/screen/ScreenKit';

export { panelsOf } from '../components/tournament/screen';

// El visor trae chess.js: se carga solo si el torneo tiene una partida publicada
const PgnViewer = lazy(() => import('../components/game/PgnViewer').then((m) => ({ default: m.PgnViewer })));

const FRESH_MS = 8_000;

/**
 * Filas por panel: parte de una estimación por el alto de la pantalla y, ya dibujada una tabla, mide el alto real de
 * una fila y el espacio que queda bajo la cabecera, para que ninguna fila quede cortada (fuentes, zoom o proyector).
 * Vuelve a medir cuando la cabecera o el panel cambian de tamaño: el QR y las fuentes web llegan después.
 * Tras la primera medida solo puede bajar (hasta que cambie el alto o el modo): las filas de la clasificación miden
 * distinto que las de las mesas, y subir y bajar cambiaría la cantidad de paneles en cada vuelta de la rotación.
 */
const useFitRows = (main: RefObject<HTMLElement>, mode: ScreenMode, panelKey: string) => {
  const height = useViewportHeight();
  const [rows, setRows] = useState(() => rowsFor(height, mode));
  const [tick, setTick] = useState(0);
  const measured = useRef(false);
  useEffect(() => { measured.current = false; setRows(rowsFor(height, mode)); }, [height, mode]);
  useEffect(() => {
    const root = main.current;
    const bump = () => setTick((t) => t + 1);
    void document.fonts?.ready.then(bump);
    if (!root || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(bump);
    root.querySelectorAll('.cq-screen-head, .cq-screen-panel').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [main, panelKey]);
  useLayoutEffect(() => {
    const body = main.current?.querySelector('.cq-screen-table tbody');
    const row = body?.querySelector('tr');
    if (!body || !row || !main.current) return;
    const bottom = parseFloat(getComputedStyle(main.current).paddingBottom) || 0;
    const fit = fitRows(window.innerHeight - body.getBoundingClientRect().top - bottom, row.getBoundingClientRect().height);
    if (fit < rows || (!measured.current && fit !== rows)) setRows(fit);
    measured.current = true;
  }, [main, rows, height, mode, panelKey, tick]);
  return rows;
};

/** Rotación de paneles, con pausa (WCAG 2.2.2: el contenido que se mueve solo se puede detener). */
const useRotation = (count: number, ms: number) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || count < 2) return undefined;
    const timer = setInterval(() => setIndex((i) => i + 1), ms);
    return () => clearInterval(timer);
  }, [paused, count, ms]);
  return { index: count ? index % count : 0, paused, toggle: () => setPaused(!paused) };
};

/** Mesas cuyo resultado acaba de llegar: se resaltan unos segundos. */
const useFreshResults = (round: RoundView | undefined) => {
  const before = useRef<{ round: number; results: Map<number, GameResult | null> }>();
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [fresh, setFresh] = useState<number[]>([]);
  useEffect(() => {
    if (!round) return;
    const previous = before.current?.round === round.number ? before.current.results : undefined;
    before.current = { round: round.number, results: new Map(round.boards.map((b) => [b.board, b.result])) };
    const changed = changedBoards(previous, round.boards);
    if (!changed.length) return;
    clearTimeout(timer.current);
    setFresh(changed);
    timer.current = setTimeout(() => setFresh([]), FRESH_MS);
  }, [round]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return fresh;
};

type PanelProps = { live: LiveView; page: number; rows: number; fresh: number[]; followUrl: string };

const BoardsPanel = ({ live, page, rows, fresh }: PanelProps) => {
  const round = currentRound(live.rounds)!;
  return (
    <table className="cq-screen-table">
      <caption>Ronda {round.number} · emparejamientos</caption>
      <thead>
        <tr>
          <th scope="col" className="cq-col-n">Mesa</th><th scope="col" className="cq-col-name">Blancas</th>
          <th scope="col" className="cq-col-res">Resultado</th><th scope="col" className="cq-col-name">Negras</th>
        </tr>
      </thead>
      <tbody>
        {sliceOf(round.boards, page, rows).map((b) => {
          const isFresh = fresh.includes(b.board);
          return (
            <tr key={b.board} className={isFresh ? 'cq-screen-fresh' : undefined}>
              <td>{isFresh && <span className="cq-screen-fresh-mark" aria-hidden="true">● </span>}{b.board}</td>
              <td>{playerName(b.white)}<Rating value={b.white.rating} /></td>
              <td className="cq-screen-result">{b.resultLabel ?? '—'}</td>
              <td>{b.black ? <>{playerName(b.black)}<Rating value={b.black.rating} /></> : 'descansa'}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

const Rating = ({ value }: { value: number | null }) => (value ? <span className="cq-screen-rating"> {value}</span> : null);

const StandingsPanel = ({ live, page, rows }: PanelProps) => (
  <table className="cq-screen-table">
    <caption>{live.detail.tournament.status === 'FINISHED' ? 'Clasificación final' : 'Clasificación'}</caption>
    <thead>
      <tr>
        <th scope="col" className="cq-col-n">#</th><th scope="col" className="cq-col-player">Jugador</th>
        <th scope="col" className="cq-col-num">Pts</th>
        <th scope="col" className="cq-col-num"><abbr title="Buchholz corte 1">Bu-1</abbr></th>
        <th scope="col" className="cq-col-num"><abbr title="Sonneborn-Berger">SB</abbr></th>
      </tr>
    </thead>
    <tbody>
      {sliceOf(live.standings, page, rows).map((r) => (
        <tr key={r.player.playerId}>
          <td>{r.position}</td><td>{playerName(r.player)}</td><td>{r.points.toFixed(1)}</td>
          <td>{r.buchholzCut1.toFixed(1)}</td><td>{r.sonnebornBerger.toFixed(2)}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

const PLACES = ['1.er lugar', '2.º lugar', '3.er lugar'];

const PodiumPanel = ({ live }: PanelProps) => (
  <section className="cq-screen-podium" aria-labelledby="cq-podium-title">
    <h2 id="cq-podium-title">Podio</h2>
    <ol>
      {live.standings.slice(0, 3).map((r, i) => (
        <li key={r.player.playerId} className={`cq-screen-place cq-screen-place-${i + 1}`}>
          <span className="cq-screen-place-label">{PLACES[i]}</span>
          <strong>{playerName(r.player)}</strong>
          <span>{r.points.toFixed(1)} puntos</span>
        </li>
      ))}
    </ol>
  </section>
);

const FollowPanel = ({ followUrl }: PanelProps) => (
  <section className="cq-screen-follow" aria-labelledby="cq-follow-title">
    <QrCode value={followUrl} label="QR grande para seguir el torneo" size={320} />
    <div>
      <h2 id="cq-follow-title">Sigue el torneo en tu celular</h2>
      <p>Escanea el código con la cámara: verás tu mesa, los resultados y la tabla al instante, sin crear una cuenta.</p>
    </div>
  </section>
);

/** La última partida publicada, reproduciéndose sola en grande (y de nuevo al terminar). */
const GamePanel = ({ live }: PanelProps) => {
  const g = live.featured!;
  return (
    <section className="cq-screen-game" aria-labelledby="cq-game-title">
      <h2 id="cq-game-title">Partida destacada · ronda {g.round}, mesa {g.board}</h2>
      <p className="cq-screen-game-players">{g.white.name} vs {g.black.name}{g.result ? ` · ${g.result}` : ''}</p>
      <Suspense fallback={<p className="cq-screen-empty">Cargando la partida…</p>}>
        <PgnViewer key={`${g.round}-${g.board}-${g.publishedAt}`} moves={g.moves} autoplay loop size="lg" showList={false}
                   label={`${g.white.name} vs ${g.black.name}`} />
      </Suspense>
    </section>
  );
};

const PANELS = { boards: BoardsPanel, standings: StandingsPanel, podium: PodiumPanel, game: GamePanel, follow: FollowPanel };

const PanelView = ({ panel, ...props }: Omit<PanelProps, 'page'> & { panel: Panel | undefined }) => {
  if (!panel) return <p className="cq-screen-empty">El torneo aún no comienza. {props.live.detail.tournament.playerCount} inscritos.</p>;
  const View = PANELS[panel.kind];
  return <View {...props} page={panel.page} rows={panel.size} />;
};

const LiveBadge = ({ connected, finished }: { connected: boolean; finished: boolean }) => {
  if (finished) return null;
  return connected
    ? <span className="cq-screen-live">● En vivo</span>
    : <span className="cq-screen-offline">Reconectando… los datos pueden no estar al día</span>;
};

const ScreenHeader = ({ live, followUrl, connected }: { live: LiveView; followUrl: string; connected: boolean }) => (
  <header className="cq-screen-head">
    <div>
      <h1>{live.detail.tournament.name}</h1>
      <p>{statusLine(live)}</p>
      <p role="status" className="cq-screen-conn">
        <LiveBadge connected={connected} finished={live.detail.tournament.status === 'FINISHED'} />
      </p>
    </div>
    <div className="cq-screen-qr">
      <QrCode value={followUrl} label="QR para seguir el torneo desde el celular" size={120} />
      <span>Síguelo en tu celular</span>
    </div>
  </header>
);

/**
 * /torneos/:id/pantalla: para la TV o el proyector de la sala. Rota entre las mesas de la ronda en curso, la
 * clasificación y un QR grande para seguir el torneo (al terminar, el podio). Se actualiza sola con cada resultado,
 * resalta los que acaban de llegar, avisa si pierde la conexión y no deja que la pantalla se apague.
 * - `?modo=proyector`: fondo claro y letra más grande, para una sala iluminada y resoluciones de 1024×768 o 1280×720.
 * - `?rotacion=10`: segundos por panel (5 a 120).
 * Las filas por panel se calculan con el alto real de la pantalla, para que nada se corte.
 */
export const TournamentScreen = () => {
  const id = Number(useParams().id);
  const { live, connected } = useLiveTournament(id);
  const { mode, setMode, rotationMs } = useScreenMode();
  const main = useRef<HTMLElement>(null);
  const [panelKey, setPanelKey] = useState('');
  const rows = useFitRows(main, mode, panelKey);
  const fresh = useFreshResults(live.data ? currentRound(live.data.rounds) : undefined);
  const idle = useIdle();
  useWakeLock();
  const panels = live.data ? panelsOf(live.data, rows, true) : [];
  const rotation = useRotation(panels.length, rotationMs);
  const panel = panels[rotation.index];
  const key = panel ? `${panel.kind}-${panel.page}` : '';
  useEffect(() => setPanelKey(key), [key]);
  if (live.isLoading) return <Skeleton height={400} />;
  if (!live.data) return <ErrorAlert message="No encontramos ese torneo" />;
  const followUrl = `${window.location.origin}/torneos/${id}`;
  return (
    <main ref={main} className={`cq-screen${idle ? ' cq-screen-idle' : ''}`} data-modo={mode}>
      <ScreenHeader live={live.data} followUrl={followUrl} connected={connected} />
      <section aria-live="polite" className="cq-screen-panel">
        <PanelView live={live.data} panel={panel} rows={rows} fresh={fresh} followUrl={followUrl} />
      </section>
      <ScreenControls mode={mode} setMode={setMode} rotation={panels.length > 1 ? rotation : undefined} />
    </main>
  );
};
