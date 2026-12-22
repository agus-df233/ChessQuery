import { FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, EmptyState, Table, type TableColumn } from '@chessquery/ui-lib';
import { usersApi } from '../api/users';
import type { SearchResult } from '../api/types';
import { displayName, categoryLabel } from '../lib/ratings';
import { QueryPending, QueryState } from '../components/QueryState';
import { RatingsGrid } from '../components/RatingsGrid';
import { RatingChart } from '../components/RatingChart';
import { FriendButton } from '../components/FriendButton';
import { ChallengeButton } from '../components/game/ChallengeButton';

/** Búsqueda de jugadores por nombre (tolerante a errores de tipeo), RUT o FIDE id. */
export const PlayerSearch = () => {
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const results = useQuery({ queryKey: ['search', q], queryFn: () => usersApi.search(q), enabled: q.length >= 2 });
  const columns: TableColumn<SearchResult>[] = [
    { key: 'name', header: 'Jugador', render: (r) => <Link to={`/app/jugadores/${r.id}`}>{displayName(r)}</Link>, mobile: { full: true, label: '' } },
    { key: 'club', header: 'Club', render: (r) => r.clubName ?? '—' },
    { key: 'nat', header: 'ELO Nac.', align: 'right', render: (r) => r.eloNational ?? '—' },
    { key: 'fide', header: 'FIDE', align: 'right', render: (r) => r.eloFideStandard ?? '—' },
  ];
  const onSubmit = (e: FormEvent) => { e.preventDefault(); setQ(input.trim()); };
  return (
    <div className="cq-page">
      <h1>Jugadores</h1>
      <form onSubmit={onSubmit} className="cq-actions">
        <input className="cq-input" aria-label="Buscar jugador" placeholder="Nombre, RUT o FIDE id" value={input} onChange={(e) => setInput(e.target.value)} style={{ flex: 1, minWidth: 220 }} />
        <Button type="submit" disabled={input.trim().length < 2}>Buscar</Button>
      </form>
      {q && (
        <QueryState query={results} what="los resultados" height={120}
                    empty={<EmptyState title="Sin resultados" description="Prueba con otro nombre o revisa el RUT." />}>
          {(rows) => <Card padded={false}><Table label="Resultados de la búsqueda" stackOnMobile columns={columns} rows={rows} rowKey={(r) => r.id} /></Card>}
        </QueryState>
      )}
    </div>
  );
};

/** Perfil público de otro jugador (sin datos personales) con botón de amistad y su curva. */
export const PlayerDetail = () => {
  const id = Number(useParams().id);
  const profile = useQuery({ queryKey: ['public-profile', id], queryFn: () => usersApi.publicProfile(id) });
  const history = useQuery({ queryKey: ['history', id], queryFn: () => usersApi.ratingHistory(id, 'NATIONAL', 12) });
  if (!profile.data) return <QueryPending query={profile} what="la ficha" notFound="No encontramos a ese jugador" />;
  const p = profile.data;
  return (
    <div className="cq-page">
      <h1>{displayName(p)}</h1>
      <div className="cq-actions">
        <Badge variant="info">{categoryLabel(p.ageCategory)}</Badge>
        {p.club?.name && <Badge>{p.club.name}</Badge>}
        {p.country?.name && <Badge>{p.country.name}</Badge>}
        {p.fideId && <Badge variant="gold">FIDE {p.fideId}</Badge>}
      </div>
      <div className="cq-actions">
        <FriendButton otherId={id} />
        <ChallengeButton opponentId={id} opponentName={`${p.firstName} ${p.lastName}`} />
      </div>
      <Card header="Ratings"><RatingsGrid ratings={p.ratings} /></Card>
      <Card header="ELO nacional, últimos 12 meses">
        <QueryState query={history} what="el historial" height={160}>{(points) => <RatingChart points={points} label="ELO Nacional" />}</QueryState>
      </Card>
    </div>
  );
};
