import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, EmptyState } from '@chessquery/ui-lib';
import { ChallengeButton } from '../components/game/ChallengeButton';
import { friendsApi } from '../api/users';
import { LoadError, QueryState } from '../components/QueryState';
import { StatusMessage } from '../components/StatusMessage';

/** Mis amigos y las solicitudes pendientes (recibidas y enviadas). */
export const Friends = () => {
  const qc = useQueryClient();
  const friends = useQuery({ queryKey: ['friends'], queryFn: friendsApi.list });
  const incoming = useQuery({ queryKey: ['friends', 'incoming'], queryFn: () => friendsApi.requests('incoming') });
  const outgoing = useQuery({ queryKey: ['friends', 'outgoing'], queryFn: () => friendsApi.requests('outgoing') });
  const refresh = () => void qc.invalidateQueries({ queryKey: ['friends'] });
  const accept = useMutation({ mutationFn: friendsApi.accept, onSuccess: refresh });
  const decline = useMutation({ mutationFn: friendsApi.decline, onSuccess: refresh });
  const remove = useMutation({ mutationFn: friendsApi.remove, onSuccess: refresh });
  const error = accept.error ?? decline.error ?? remove.error;

  return (
    <div className="cq-page">
      <h1>Amigos</h1>
      <StatusMessage error={error} />
      <LoadError query={incoming} what="las solicitudes recibidas" />
      {(incoming.data?.length ?? 0) > 0 && (
        <Card header="Solicitudes recibidas">
          {incoming.data!.map((r) => (
            <div key={r.requestId} className="cq-row">
              <Link to={`/app/jugadores/${r.playerId}`}>{r.firstName} {r.lastName}</Link>
              <div className="cq-actions">
                <Button size="sm" onClick={() => accept.mutate(r.requestId)}>Aceptar</Button>
                <Button size="sm" variant="secondary" onClick={() => decline.mutate(r.requestId)}>Rechazar</Button>
              </div>
            </div>
          ))}
        </Card>
      )}
      <Card header={`Mis amigos (${friends.data?.length ?? 0})`}>
        <QueryState query={friends} what="tus amigos" height={80} empty={<EmptyState title="Todavía no tienes amigos" description="Busca jugadores y envíales una solicitud." action={<Link to="/app/jugadores"><Button size="sm">Buscar jugadores</Button></Link>} />}>
          {(list) => list.map((f) => (
          <div key={f.playerId} className="cq-row">
            <span><Link to={`/app/jugadores/${f.playerId}`}>{f.firstName} {f.lastName}</Link> <span className="cq-muted">{f.clubName ?? ''}</span></span>
            <div className="cq-actions">
              <span className="cq-muted">ELO {f.eloNational ?? '—'}</span>
              <ChallengeButton opponentId={f.playerId} opponentName={`${f.firstName} ${f.lastName}`} />
              <Button size="sm" variant="secondary" onClick={() => remove.mutate(f.playerId)}>Quitar</Button>
            </div>
          </div>
        ))}
        </QueryState>
      </Card>
      <LoadError query={outgoing} what="las solicitudes enviadas" />
      {(outgoing.data?.length ?? 0) > 0 && (
        <Card header="Solicitudes enviadas">
          {outgoing.data!.map((r) => (
            <div key={r.requestId} className="cq-row">
              <Link to={`/app/jugadores/${r.playerId}`}>{r.firstName} {r.lastName}</Link>
              <Button size="sm" variant="secondary" onClick={() => remove.mutate(r.playerId)}>Cancelar</Button>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
};
