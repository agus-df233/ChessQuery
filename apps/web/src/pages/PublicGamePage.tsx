import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@chessquery/ui-lib';
import { publicTournamentsApi } from '../api/tournaments';
import { QueryPending } from '../components/QueryState';
import { PgnViewer } from '../components/game/PgnViewer';
import { BackLink } from '../components/BackLink';
import { analyzeState } from '../lib/analysisDraft';
import { downloadPgn } from '../lib/download';

/**
 * /torneos/:id/partidas/:round/:board: una partida anotada y publicada de un torneo, para cualquiera (sin cuenta):
 * se reproduce jugada por jugada y se descarga en PGN. Los nombres son los públicos de la inscripción.
 */
export const PublicGamePage = () => {
  const p = useParams();
  const [id, round, board] = [Number(p.id), Number(p.round), Number(p.board)];
  const game = useQuery({ queryKey: ['tournament-game-public', id, round, board], queryFn: () => publicTournamentsApi.game(id, round, board) });
  if (!game.data) return <QueryPending query={game} what="la partida" notFound="Esa partida no está publicada" height={320} />;
  const g = game.data;
  const title = `${g.white.name} vs ${g.black.name}`;
  return (
    <main className="cq-page" style={{ maxWidth: 1040, margin: '0 auto', padding: 16 }}>
      <BackLink to={`/torneos/${id}`}>Volver al torneo</BackLink>
      <h1 style={{ margin: 0 }}>{title}</h1>
      <p className="cq-muted">Ronda {g.round} · mesa {g.board}{g.result ? ` · ${g.result}` : ''}</p>
      <Card>
        <PgnViewer moves={g.moves} label={title} />
        <div className="cq-actions" style={{ marginTop: 12 }}>
          <Link className="btn btn-primary" to="/analisis" state={analyzeState({ moves: g.moves, white: g.white.name, black: g.black.name })}>Analizar</Link>
          <button type="button" className="cq-linkbutton" onClick={() => downloadPgn(g.pgn, `ronda${g.round}-mesa${g.board}.pgn`)}>Descargar PGN</button>
        </div>
      </Card>
    </main>
  );
};
