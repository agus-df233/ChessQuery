import { Link } from 'react-router-dom';
import { Badge } from '@chessquery/ui-lib';
import type { RoomSummary } from '../../api/roomTypes';
import { CATEGORY_LABEL } from '../../lib/timeControl';

/** Lista de salas con enlace a cada una ({@code base} = /app/salas o /club/salas). */
export const RoomList = ({ items, base, empty }: { items: RoomSummary[]; base: string; empty: string }) => {
  if (items.length === 0) return <p className="cq-muted">{empty}</p>;
  return (
    <ul className="cq-list cq-stagger">
      {items.map((r) => (
        <li key={r.id}>
          <Link to={`${base}/${r.id}`}>{r.name}</Link>{' '}
          <span className="cq-muted">
            · {r.boardCount} tableros · {r.memberCount}/{r.maxPlayers} jugadores · {CATEGORY_LABEL[r.category]}
            {r.code && r.status === 'OPEN' ? ` · código ${r.code}` : ''}
          </span>{' '}
          {r.status === 'CLOSED' && <Badge>Cerrada</Badge>}
        </li>
      ))}
    </ul>
  );
};
