import { FormEvent, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon, Badge, Button, Card, ErrorAlert, Skeleton } from '@chessquery/ui-lib';
import { isApiError } from '../api/client';
import { tournamentsApi } from '../api/tournaments';
import type { DraftView, MoveView } from '../api/tournamentTypes';
import { Board } from '../components/chess/Board';
import { PgnViewer } from '../components/game/PgnViewer';
import { StatusMessage } from '../components/StatusMessage';
import { INITIAL_FEN, playLine, readMoves, sanEn, sanEs } from '../lib/chess';
import { shrinkImage } from '../lib/image';
import { BackLink } from '../components/BackLink';

/**
 * /club/torneos/:id/rondas/:round/mesas/:board: la partida de una mesa (ADR-0003). El organizador fotografía la
 * planilla (o pega las jugadas), revisa lo que la validación marcó eligiendo entre jugadas legales y la publica: queda
 * en la vista pública del torneo y la pantalla de la sala la reproduce como partida destacada.
 */

const STATE_LABEL: Record<MoveView['state'], string> = {
  OK: 'leída', CORRECTED: 'corregida sola', FIXED: 'elegida por ti', FLAGGED: 'revisar', PENDING: 'pendiente',
};

const gameKey = (id: number, round: number, board: number) => ['tournament-game', id, round, board] as const;

const useBoardParams = () => {
  const p = useParams();
  return { id: Number(p.id), round: Number(p.round), board: Number(p.board) };
};

const notFound = (error: unknown) => isApiError(error) && error.status === 404;

const moveText = (m: MoveView) => `${m.number}${m.color === 'WHITE' ? '.' : '...'} ${m.san ? sanEs(m.san) : m.read || '—'}`;

/** Lo leído, jugada por jugada, con su estado en texto (no solo en color). */
const ReviewList = ({ draft }: { draft: DraftView }) => (
  <ol className="cq-review" aria-label="Jugadas leídas">
    {draft.moves.map((m) => (
      <li key={m.index} className={`cq-review-${m.state.toLowerCase()}`}>
        <span className="cq-review-move">{moveText(m)}</span>
        <span className="cq-review-state">
          {STATE_LABEL[m.state]}{m.state === 'CORRECTED' || m.state === 'FIXED' ? ` (decía «${m.read}»)` : ''}
        </span>
      </li>
    ))}
  </ol>
);

/** La jugada marcada: lo que decía la planilla y las jugadas legales más parecidas, o escribir otra. */
const FlaggedMove = ({ draft, onPick, pending }: { draft: DraftView; onPick: (san: string) => void; pending: boolean }) => {
  const [other, setOther] = useState('');
  const m = draft.moves[draft.flagged!];
  const submit = (e: FormEvent) => { e.preventDefault(); if (other.trim()) onPick(sanEn(other.trim())); setOther(''); };
  return (
    <div className="cq-flagged" role="group" aria-labelledby="cq-flagged-title">
      <p id="cq-flagged-title"><strong>Jugada {m.number} de las {m.color === 'WHITE' ? 'blancas' : 'negras'}:</strong> la planilla dice
        «{m.read}», que no es una jugada legal en esa posición. ¿Cuál fue?</p>
      <div className="cq-actions">
        {draft.candidates.map((c) => (
          <Button key={c} size="sm" variant="secondary" disabled={pending} onClick={() => onPick(c)}>{sanEs(c)}</Button>
        ))}
      </div>
      <form className="cq-actions" onSubmit={submit}>
        <label className="cq-field">Otra jugada (ej.: Cf3, exd5, O-O)
          <input value={other} onChange={(e) => setOther(e.target.value)} autoCapitalize="none" spellCheck={false} />
        </label>
        <Button size="sm" type="submit" variant="secondary" disabled={pending || !other.trim()}>Usar</Button>
      </form>
    </div>
  );
};

const Review = ({ draft, onPick, onPublish, onRetry, busy }: {
  draft: DraftView; onPick: (index: number, san: string) => void; onPublish: () => void; onRetry: () => void; busy: boolean;
}) => {
  const position = useMemo(() => playLine(INITIAL_FEN, draft.validMoves), [draft.validMoves]);
  const complete = draft.flagged === null;
  return (
    <Card header="Revisar la planilla">
      <div className="cq-pizarra">
        <Board fen={position.chess.fen()} last={position.last} label={complete ? 'Posición final' : 'Posición antes de la jugada a revisar'} />
        <div className="cq-pizarra-side">
          <p role="status">{complete
            ? `Listo: ${draft.validMoves.length} medias jugadas válidas. Revisa la lista y publica.`
            : `Van ${draft.validMoves.length} medias jugadas válidas. Hay una jugada para revisar.`}</p>
          {!complete && <FlaggedMove draft={draft} pending={busy} onPick={(san) => onPick(draft.flagged!, san)} />}
          <div className="cq-actions">
            <Button onClick={onPublish} disabled={!complete || busy}>Publicar partida</Button>
            <Button variant="secondary" onClick={onRetry} disabled={busy}>Leer otra foto</Button>
          </div>
          <ReviewList draft={draft} />
        </div>
      </div>
    </Card>
  );
};

/** Foto de la planilla (con aviso de a quién se envía) o carga manual de las jugadas. */
const Start = ({ ocr, onPhoto, onManual, reading }: { ocr: boolean; onPhoto: (f: File) => void; onManual: (moves: string[]) => void; reading: boolean }) => {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const manual = (e: FormEvent) => {
    e.preventDefault();
    try { setProblem(null); onManual(readMoves(text)); } catch (err) { setProblem((err as Error).message); }
  };
  return (
    <>
      {ocr && (
        <Card header="Leer la foto de la planilla">
          <p className="cq-muted">La foto se envía a un servicio externo (Anthropic) solo para leerla y no se guarda: queda la lista de
            jugadas, que revisas antes de publicar.</p>
          {/* Como el FileInput de la ui-lib (texto propio, input accesible), más `capture` para abrir la cámara del celular */}
          <div className="file-input">
            <input id="cq-planilla-foto" type="file" accept="image/jpeg,image/png,image/webp,image/*" capture="environment"
                   aria-label="Foto de la planilla" className="visually-hidden-input" disabled={reading}
                   onChange={(e) => { const f = e.target.files?.[0]; if (f) onPhoto(f); e.target.value = ''; }} />
            <label htmlFor="cq-planilla-foto" className="btn btn-primary" aria-hidden={reading}>
              {reading ? 'Leyendo la planilla… (hasta 30 segundos)' : 'Fotografiar o elegir la planilla'}
            </label>
            {reading && <span role="status" className="cq-muted">Leyendo la planilla…</span>}
          </div>
        </Card>
      )}
      <Card header="Cargar las jugadas a mano">
        <form className="cq-form" onSubmit={manual}>
          <label className="cq-field" style={{ gridColumn: '1 / -1' }}>Jugadas o PGN (en español o en inglés)
            <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false}
                      placeholder="1. e4 e5 2. Cf3 Cc6 3. Ab5 a6" />
          </label>
          {problem && <p role="alert" className="cq-error-text">{problem}</p>}
          <Button type="submit" disabled={!text.trim()}>Publicar partida</Button>
        </form>
      </Card>
    </>
  );
};

const Published = ({ draft, onDelete, busy }: { draft: DraftView; onDelete: () => void; busy: boolean }) => (
  <Card header="Partida publicada">
    <PgnViewer moves={draft.validMoves} label={`${draft.white.name} vs ${draft.black.name}`} />
    <div className="cq-actions">
      <Link to={`/torneos/${draft.tournamentId}/partidas/${draft.round}/${draft.board}`}>Ver en la vista pública <Icon name="arrow-square-out" /></Link>
      <Button size="sm" variant="danger" onClick={onDelete} disabled={busy}>Borrar y volver a cargar</Button>
    </div>
  </Card>
);

/** Las acciones sobre la partida de la mesa; cada respuesta deja el borrador al día en la caché. */
const useScoresheet = (id: number, round: number, board: number, refetch: () => void, setRestart: (v: boolean) => void) => {
  const qc = useQueryClient();
  const key = gameKey(id, round, board);
  const done = (d: DraftView | undefined) => { qc.setQueryData(key, d); setRestart(false); };
  const upload = useMutation({ mutationFn: async (f: File) => tournamentsApi.uploadScoresheet(id, round, board, await shrinkImage(f)), onSuccess: done });
  const fix = useMutation({ mutationFn: ({ index, san }: { index: number; san: string }) => tournamentsApi.fixMove(id, round, board, index, san), onSuccess: done });
  const publish = useMutation({
    mutationFn: (moves: string[]) => tournamentsApi.publishGame(id, round, board, moves),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: key }); setRestart(false); },
  });
  const remove = useMutation({ mutationFn: () => tournamentsApi.deleteGame(id, round, board), onSuccess: () => { qc.removeQueries({ queryKey: key }); refetch(); } });
  const all = [upload, fix, publish, remove];
  return { upload, fix, publish, remove, busy: all.some((m) => m.isPending), error: all.find((m) => m.error)?.error };
};

type Actions = ReturnType<typeof useScoresheet>;

/** Qué se muestra: empezar (foto o a mano), revisar el borrador o la partida publicada. */
const Body = ({ draft, restart, ocr, act, setRestart }: {
  draft: DraftView | undefined; restart: boolean; ocr: boolean; act: Actions; setRestart: (v: boolean) => void;
}) => {
  if (!draft || restart) {
    return <Start ocr={ocr} reading={act.upload.isPending} onPhoto={(f) => act.upload.mutate(f)} onManual={(m) => act.publish.mutate(m)} />;
  }
  if (draft.status === 'PUBLISHED') return <Published draft={draft} busy={act.busy} onDelete={() => act.remove.mutate()} />;
  return (
    <Review draft={draft} busy={act.busy} onRetry={() => setRestart(true)}
            onPick={(index, san) => act.fix.mutate({ index, san })} onPublish={() => act.publish.mutate(draft.validMoves)} />
  );
};

const Players = ({ draft }: { draft: DraftView }) => (
  <p>{draft.white.name} (blancas) vs {draft.black.name} (negras){draft.result ? ` · ${draft.result}` : ''}</p>
);

export const ScoresheetPage = () => {
  const { id, round, board } = useBoardParams();
  const game = useQuery({ queryKey: gameKey(id, round, board), queryFn: () => tournamentsApi.game(id, round, board), retry: false });
  const ocr = useQuery({ queryKey: ['tournament-ocr'], queryFn: tournamentsApi.ocr, staleTime: Infinity });
  const [restart, setRestart] = useState(false);
  const act = useScoresheet(id, round, board, () => void game.refetch(), setRestart);

  if (game.isLoading) return <Skeleton height={320} />;
  if (game.error && !notFound(game.error)) return <ErrorAlert message="No pudimos abrir esa mesa" onRetry={() => void game.refetch()} />;
  const draft = game.data;
  return (
    <div className="cq-page">
      <BackLink to={`/club/torneos/${id}`}>Volver al torneo</BackLink>
      <div className="cq-actions">
        <h1 style={{ margin: 0 }}>Ronda {round} · mesa {board}</h1>
        {draft && <Badge>{draft.status === 'PUBLISHED' ? 'Publicada' : 'Borrador'}</Badge>}
      </div>
      {draft && <Players draft={draft} />}
      <Body draft={draft} restart={restart} ocr={!!ocr.data?.ocrEnabled} act={act} setRestart={setRestart} />
      <StatusMessage error={act.error} />
    </div>
  );
};
