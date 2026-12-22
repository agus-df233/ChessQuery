import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card } from '@chessquery/ui-lib';
import { useMe } from '../api/hooks';
import { gamesApi, pgnUrl } from '../api/games';
import type { GameSide, GameView } from '../api/gameTypes';
import { QueryPending, isGone } from '../components/QueryState';
import { StatusMessage } from '../components/StatusMessage';
import { ChessClock } from '../components/game/ChessClock';
import { PlayBoard } from '../components/game/PlayBoard';
import { useLiveGame } from '../components/game/useLiveGame';
import { ratingDelta, resultFor, timeControl } from '../components/game/labels';
import { useConfirm } from '../components/useConfirm';
import { withMyMove } from '../components/game/optimistic';
import { analyzeState } from '../lib/analysisDraft';
import { newest } from '../lib/versioned';
import { sanEs } from '../lib/san';

// El visor trae chess.js: se carga solo para reproducir una partida terminada
const PgnViewer = lazy(() => import('../components/game/PgnViewer').then((m) => ({ default: m.PgnViewer })));

/**
 * Acción sobre la partida: la respuesta del servidor actualiza la caché sin esperar al socket ni al long poll, salvo
 * que ya haya llegado un estado más nuevo (la respuesta de una jugada puede llegar después de la del rival).
 */
const useGameAction = (id: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (run: (id: number) => Promise<GameView>) => run(id),
    onSuccess: (g) => { qc.setQueryData<GameView>(['game', id], newest(g)); void qc.invalidateQueries({ queryKey: ['me'] }); },
  });
};

const PlayerBar = ({ side, running, active }: { side: GameSide; running: boolean; active: boolean }) => (
  <div className="cq-player-bar">
    <span><strong>{side.name}</strong> <span className="cq-muted">{side.ratingBefore ?? ''}</span></span>
    {active || side.clockMs > 0 ? <ChessClock ms={side.clockMs} running={running} label={side.name} /> : null}
  </div>
);

/** Movimientos en pares numerados: 1. e4 e5 2. Ac4 … */
const MoveList = ({ san }: { san: string[] }) => (
  <ol className="cq-moves" aria-label="Jugadas">
    {Array.from({ length: Math.ceil(san.length / 2) }, (_, i) => (
      <li key={i}>{sanEs(san[2 * i])} {sanEs(san[2 * i + 1] ?? '')}</li>
    ))}
  </ol>
);

/** Qué puede hacer el jugador según el estado: aceptar/rechazar, abandonar, tablas. */
const GameActions = ({ g, myId }: { g: GameView; myId: number }) => {
  const action = useGameAction(g.id);
  const { ask, dialog } = useConfirm();
  const resign = async () => {
    if (await ask({ title: '¿Abandonar la partida?', message: 'La partida termina y la gana tu rival; cuenta para el ELO si es por rating.',
      confirmLabel: 'Abandonar', tone: 'danger' })) action.mutate(gamesApi.resign);
  };
  const rivalOffered = g.drawOfferBy != null && g.drawOfferBy !== myId;
  if (g.status === 'PENDING') {
    const challenged = g.challengerId !== myId;
    return (
      <div className="cq-actions">
        {challenged ? (
          <>
            <Button onClick={() => action.mutate(gamesApi.accept)} loading={action.isPending}>Aceptar desafío</Button>
            <Button variant="secondary" onClick={() => action.mutate(gamesApi.decline)}>Rechazar</Button>
          </>
        ) : (
          <>
            <span className="cq-muted" role="status">Esperando que tu rival acepte…</span>
            <Button variant="secondary" onClick={() => action.mutate(gamesApi.cancel)}>Cancelar desafío</Button>
          </>
        )}
        <StatusMessage error={action.error} />
      </div>
    );
  }
  if (g.status !== 'ACTIVE') return null;
  return (
    <div className="cq-actions">
      {rivalOffered ? (
        <>
          <span role="status">Tu rival ofrece tablas.</span>
          <Button size="sm" onClick={() => action.mutate(gamesApi.acceptDraw)}>Aceptar tablas</Button>
          <Button size="sm" variant="secondary" onClick={() => action.mutate(gamesApi.declineDraw)}>Rechazar</Button>
        </>
      ) : (
        <Button size="sm" variant="secondary" disabled={g.drawOfferBy === myId} onClick={() => action.mutate(gamesApi.offerDraw)}>
          {g.drawOfferBy === myId ? 'Tablas ofrecidas' : 'Ofrecer tablas'}
        </Button>
      )}
      <Button size="sm" variant="secondary" onClick={() => void resign()}>Abandonar</Button>
      {dialog}
      <StatusMessage error={action.error} />
    </div>
  );
};

/** Resultado final con cambio de rating de cada lado y descarga del PGN. */
const ResultCard = ({ g, myId }: { g: GameView; myId: number }) => {
  if (g.status === 'FINISHED') {
    const line = (s: GameSide) => `${s.name}: ${s.ratingAfter ?? s.ratingBefore ?? '—'} (${ratingDelta(s.ratingBefore, s.ratingAfter) ?? 'sin cambio'})`;
    return (
      <Card header={`${resultFor(g.result, myId, g)} · ${g.terminationLabel}`}>
        {g.rated && <p style={{ margin: 0 }}>{line(g.white)} · {line(g.black)}</p>}
        <div className="cq-actions">
          {replayable(g) && (
            <Link className="btn btn-primary" to="/app/analisis" state={analyzeState({
              moves: g.san, white: g.white.name, black: g.black.name, side: g.black.playerId === myId ? 'black' : 'white',
            })}>Analizar</Link>
          )}
          <a href={pgnUrl(g.id)} download>Descargar PGN</a>
        </div>
      </Card>
    );
  }
  const text: Partial<Record<GameView['status'], string>> = {
    DECLINED: 'El desafío fue rechazado.', CANCELLED: 'El desafío fue cancelado.', EXPIRED: 'El desafío venció sin respuesta.',
  };
  return text[g.status] ? <p role="status" className="cq-muted">{text[g.status]}</p> : null;
};

type Rules = typeof import('../lib/chess');

/** Reglas en el cliente (chess.js), cargadas aparte para no sumar al bundle inicial; null mientras llegan. */
const useRules = (enabled: boolean) => {
  const [rules, setRules] = useState<Rules | null>(null);
  useEffect(() => {
    if (!enabled || rules) return undefined;
    let alive = true;
    void import('../lib/chess').then((m) => { if (alive) setRules(m); });
    return () => { alive = false; };
  }, [enabled, rules]);
  return rules;
};

/** Cuándo llegó este estado de la partida (por versión): desde ahí corre el reloj del que tiene el turno. */
const useReceivedAt = (version: number) => {
  const ref = useRef({ version, at: Date.now() });
  if (ref.current.version !== version) ref.current = { version, at: Date.now() };
  return ref.current.at;
};

/**
 * Mi jugada: se dibuja al instante (jugada optimista) si las reglas del cliente la aceptan, y se manda al servidor.
 * Si el servidor la rechaza, el tablero vuelve al estado anterior y se muestra el motivo. Sin las reglas cargadas
 * todavía, se manda igual y se espera la respuesta (como antes).
 */
const useMove = (g: GameView, rules: Rules | null) => {
  const qc = useQueryClient();
  const receivedAt = useReceivedAt(g.version);
  const key = ['game', g.id];
  return useMutation({
    mutationFn: (uci: string) => gamesApi.move(g.id, uci),
    onMutate: (uci: string) => {
      const prev = qc.getQueryData<GameView>(key);
      const next = prev && rules?.playUci(prev.fen, uci);
      if (prev && next) qc.setQueryData<GameView>(key, withMyMove(prev, uci, next, Date.now() - receivedAt));
      return { prev };
    },
    onError: (_error, _uci, ctx) => {
      if (ctx?.prev && qc.getQueryData<GameView>(key)?.pending) qc.setQueryData<GameView>(key, ctx.prev);
    },
    onSuccess: (latest) => {
      qc.setQueryData<GameView>(key, newest(latest));
      if (latest.status === 'FINISHED') void qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
};

/** Tablero con las barras de cada jugador; abajo siempre quien mira (o blancas si es espectador). */
const BoardArea = ({ g, myColor }: { g: GameView; myColor: 'WHITE' | 'BLACK' | null }) => {
  const rules = useRules(g.status === 'ACTIVE' && myColor !== null);
  const move = useMove(g, rules);
  // Posición en la que intenté una jugada ilegal: el aviso se va solo cuando la posición cambia
  const [illegalAt, setIllegalAt] = useState<string | null>(null);
  const play = (uci: string) => {
    // Con las reglas a mano, una jugada ilegal ni siquiera viaja al servidor
    if (rules && !rules.playUci(g.fen, uci)) { setIllegalAt(g.fen); return; }
    setIllegalAt(null);
    move.mutate(uci);
  };
  const active = g.status === 'ACTIVE';
  const [top, bottom] = myColor === 'BLACK' ? [g.white, g.black] : [g.black, g.white];
  const running = (s: GameSide) => active && (g.sideToMove === 'WHITE') === (s.playerId === g.white.playerId);
  const myTurn = active && g.sideToMove === myColor;
  return (
    <div>
      <PlayerBar side={top} running={running(top)} active={active} />
      <PlayBoard fen={g.fen} myColor={myColor} canMove={myTurn} showPromotion={active} lastMove={g.moves[g.moves.length - 1]}
                 onMove={play} />
      <PlayerBar side={bottom} running={running(bottom)} active={active} />
      <StatusMessage error={move.error} />
      {illegalAt === g.fen && <p role="alert" className="cq-muted">Esa jugada no es legal: elige otra.</p>}
      {active && myColor && <p className="cq-muted" role="status">{myTurn ? 'Tu turno' : 'Turno de tu rival'}</p>}
    </div>
  );
};

/** Una partida terminada se reproduce jugada por jugada en el visor (en lugar del tablero de juego). */
const replayable = (g: GameView) => g.status === 'FINISHED' && g.san.length > 0;

const ReplayArea = ({ g, myColor }: { g: GameView; myColor: 'WHITE' | 'BLACK' | null }) => {
  const [top, bottom] = myColor === 'BLACK' ? [g.white, g.black] : [g.black, g.white];
  return (
    <div>
      <PlayerBar side={top} running={false} active={false} />
      <Suspense fallback={<PlayBoard fen={g.fen} myColor={myColor} canMove={false} onMove={() => undefined} />}>
        <PgnViewer moves={g.san} label={`${g.white.name} vs ${g.black.name}`} orientation={myColor === 'BLACK' ? 'black' : 'white'} />
      </Suspense>
      <PlayerBar side={bottom} running={false} active={false} />
    </div>
  );
};

const colorOf = (g: GameView, myId: number) => {
  if (g.white.playerId === myId) return 'WHITE';
  return g.black.playerId === myId ? 'BLACK' : null;
};

/** /app/partidas/:id: tablero, relojes, jugadas y acciones; se actualiza en vivo por long polling. */
export const GamePage = () => {
  const id = Number(useParams().id);
  const me = useMe();
  const game = useLiveGame(id);
  if (!game.data || isGone(game.error)) return <QueryPending query={game} what="la partida" notFound="No encontramos esa partida" height={320} />;
  if (!me.data) return <QueryPending query={me} what="tu perfil" height={320} />;
  const g = game.data;
  const myId = me.data.profile.id;
  const myColor = colorOf(g, myId);
  return (
    <div className="cq-page">
      <div className="cq-actions">
        <h1 style={{ margin: 0 }}>{g.white.name} vs {g.black.name}</h1>
        <Badge>{timeControl(g)}</Badge>
        {g.rated && <Badge variant="gold">Por rating</Badge>}
        {g.roomId && <Link to={`/app/salas/${g.roomId}`}>Sala · tablero {g.boardNo}</Link>}
      </div>
      <div className="cq-game">
        {replayable(g) ? <ReplayArea g={g} myColor={myColor} /> : <BoardArea g={g} myColor={myColor} />}
        <div className="cq-page">
          <ResultCard g={g} myId={myId} />
          {myColor && <GameActions g={g} myId={myId} />}
          {!replayable(g) && <Card header="Jugadas"><MoveList san={g.san} /></Card>}
        </div>
      </div>
    </div>
  );
};
