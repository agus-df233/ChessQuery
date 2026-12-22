import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, EmptyState } from '@chessquery/ui-lib';
import { publicTournamentsApi } from '../api/tournaments';
import { QueryState } from '../components/QueryState';
import { QrCode } from '../components/QrCode';
import { FollowPlayer } from '../components/tournament/FollowPlayer';
import type { FederationTournament, TournamentDetail, TournamentView } from '../api/tournamentTypes';
import { STATUS_BADGE, STATUS_LABEL, byRelevance, formatDate, summary } from '../components/tournament/labels';
import { TournamentDetailView, useTournament } from '../components/tournament/TournamentDetailView';
import { BackLink, BrandLink } from '../components/BackLink';

/** Tarjeta de un torneo de club con enlace a su detalle ({@code base} = /torneos o /app/torneos). */
export const TournamentItem = ({ t, base, children }: { t: TournamentView; base: string; children?: React.ReactNode }) => (
  <li className="cq-tournament-item">
    <div>
      <Link to={`${base}/${t.id}`} style={{ fontWeight: 600 }}>{t.name}</Link>{' '}
      <Badge variant={STATUS_BADGE[t.status]}>{STATUS_LABEL[t.status]}</Badge>
      <div className="cq-muted">{summary(t)}</div>
    </div>
    {children}
  </li>
);

/** Cuántos torneos se muestran de entrada y cuántos agrega «Mostrar más»; con más que eso aparece el buscador. */
const LIST_STEP = 20;

/** Sin distinguir mayúsculas ni tildes: «nunoa» encuentra «Ñuñoa». */
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const matches = (t: TournamentView, query: string) => plain(`${t.name} ${t.city ?? ''}`).includes(plain(query.trim()));

export const TournamentList = ({ items, base, empty, action }: {
  items: TournamentView[]; base: string; empty: string; action?: (t: TournamentView) => React.ReactNode;
}) => {
  const [shown, setShown] = useState(LIST_STEP);
  const [query, setQuery] = useState('');
  if (items.length === 0) return <EmptyState title={empty} />;
  const found = items.filter((t) => matches(t, query));
  return (
    <>
      {items.length > LIST_STEP && (
        <div className="cq-form cq-list-search">
          <label>Buscar torneo<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre o ciudad" /></label>
        </div>
      )}
      {found.length === 0 && <p className="cq-muted" role="status">Ningún torneo coincide con «{query.trim()}».</p>}
      <ul className="cq-list cq-tournaments cq-stagger">
        {found.slice(0, shown).map((t) => <TournamentItem key={t.id} t={t} base={base}>{action?.(t)}</TournamentItem>)}
      </ul>
      {found.length > shown && (
        <Button variant="secondary" onClick={() => setShown(shown + LIST_STEP)}>Mostrar más ({found.length - shown} restantes)</Button>
      )}
    </>
  );
};

const fedLine = (f: FederationTournament) =>
  [formatDate(f.startDate), f.city, f.type, f.rounds && `${f.rounds} rondas`, f.timeControl].filter(Boolean).join(' · ');

/** Calendario de la Federación Chilena de Ajedrez (lo trae el ETL; solo datos del evento). */
export const FederationCalendar = () => {
  const calendar = useQuery({ queryKey: ['federation-calendar'], queryFn: publicTournamentsApi.calendar });
  return (
    <Card header="Calendario de la Federación">
      <QueryState query={calendar} what="el calendario de la Federación" height={80}
                  empty={<p className="cq-muted">Sin torneos federados próximos.</p>}>
        {(events) => (
          <ul className="cq-list cq-stagger">
            {events.map((f) => (
              <li key={f.federationTournamentId}>
                <strong>{f.title}</strong>{' '}
                {f.ratedFide && <Badge variant="gold">FIDE</Badge>}{' '}
                {f.ratedNational && <Badge>Nacional</Badge>}
                <div className="cq-muted">{fedLine(f)}</div>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </Card>
  );
};

/** /torneos: torneos de los clubes y calendario federativo, sin login. */
export const PublicTournaments = () => {
  const list = useQuery({ queryKey: ['public-tournaments'], queryFn: () => publicTournamentsApi.list() });
  return (
    <main className="cq-page cq-public">
      <header className="cq-public-header">
        <BrandLink />
        <Link to="/">Entrar</Link>
      </header>
      <h1>Torneos</h1>
      <Card header="Torneos de los clubes">
        <QueryState query={list} what="los torneos" height={80}>
          {(items) => <TournamentList items={[...items].sort(byRelevance)} base="/torneos" empty="Aún no hay torneos publicados" />}
        </QueryState>
      </Card>
      <FederationCalendar />
    </main>
  );
};

/** Abierto: invitación a inscribirse (enlace y QR). En juego o terminado: seguir a un jugador. */
const PublicActions = ({ d }: { d: TournamentDetail }) => {
  const { rounds, standings } = useTournament(d.tournament.id);
  if (d.tournament.status === 'OPEN') {
    return (
      <div className="cq-room-code">
        <div>
          <p>¿Quieres jugarlo? Inscríbete con tu cuenta de ChessQuery.</p>
          <Link to={`/app/torneos/${d.tournament.id}`}>Inscribirme en este torneo</Link>
        </div>
        <QrCode value={`${window.location.origin}/app/torneos/${d.tournament.id}`} label="QR para inscribirse en el torneo" size={120} />
      </div>
    );
  }
  return <FollowPlayer tournamentId={d.tournament.id} players={d.players} rounds={rounds.data ?? []} standings={standings.data ?? []} />;
};

/** /torneos/:id: pantalla pública para la sala (QR): tabla, rondas e inscritos, se refresca sola. */
export const PublicTournamentDetail = () => {
  const { id } = useParams();
  return (
    <main className="cq-public">
      <BackLink to="/torneos">Torneos</BackLink>
      <TournamentDetailView id={Number(id)} actions={(d) => <PublicActions d={d} />} />
    </main>
  );
};
