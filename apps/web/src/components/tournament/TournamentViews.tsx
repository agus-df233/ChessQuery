import { Badge, Card, Table, type TableColumn } from '@chessquery/ui-lib';
import type { EntryView, RoundView, StandingView, TournamentView } from '../../api/tournamentTypes';
import { STATUS_BADGE, STATUS_LABEL, registrationSummary, summary } from './labels';

const name = (p: { name: string; title: string | null }) => (p.title ? `${p.title} ${p.name}` : p.name);

export const TournamentHeader = ({ t }: { t: TournamentView }) => (
  <div>
    <h1 style={{ marginBottom: 4 }}>{t.name}</h1>
    <div className="cq-actions">
      <Badge variant={STATUS_BADGE[t.status]}>{STATUS_LABEL[t.status]}</Badge>
      {t.currentRound > 0 && <span className="cq-muted">Ronda {t.currentRound} de {t.roundsPlanned}</span>}
      {t.rated && <Badge variant="gold">Válido para rating</Badge>}
    </div>
    <p className="cq-muted">{summary(t)}</p>
    {t.status === 'OPEN' && registrationSummary(t) && <p className="cq-muted">Inscripción: {registrationSummary(t)}</p>}
  </div>
);

/** Tabla con desempates: Buchholz corte 1, Buchholz, Sonneborn-Berger y victorias. */
export const StandingsCard = ({ rows }: { rows: StandingView[] }) => {
  const columns: TableColumn<StandingView>[] = [
    { key: 'pos', header: '#', width: 44, render: (r) => r.position, mobile: { label: 'Puesto' } },
    { key: 'name', header: 'Jugador', render: (r) => name(r.player), mobile: { full: true, order: -1, label: '' } },
    { key: 'pts', header: 'Pts', align: 'right', render: (r) => <strong>{r.points.toFixed(1)}</strong>, mobile: { label: 'Puntos' } },
    { key: 'bc1', header: 'Bu-1', align: 'right', render: (r) => r.buchholzCut1.toFixed(1) },
    { key: 'bu', header: 'Bu', align: 'right', render: (r) => r.buchholz.toFixed(1) },
    { key: 'sb', header: 'SB', align: 'right', render: (r) => r.sonnebornBerger.toFixed(2) },
    { key: 'w', header: 'V', align: 'right', render: (r) => r.wins },
  ];
  return (
    <Card header="Clasificación" padded={false}>
      <Table label="Clasificación" stackOnMobile stackColumns={3} columns={columns} rows={rows} rowKey={(r) => r.player.playerId} emptyMessage="Aún no hay resultados." />
      <p className="cq-muted" style={{ padding: '8px 16px', margin: 0 }}>
        Bu-1: Buchholz sin el peor rival · Bu: Buchholz · SB: Sonneborn-Berger · V: victorias
      </p>
    </Card>
  );
};

export const PlayersCard = ({ players }: { players: EntryView[] }) => {
  const columns: TableColumn<EntryView>[] = [
    { key: 'n', header: 'N°', width: 44, render: (e) => e.startRank, mobile: { label: 'N° inicial' } },
    { key: 'name', header: 'Jugador', mobile: { full: true, order: -1, label: '' }, render: (e) => (e.withdrawnFromRound
      ? <>{name(e.player)} <span className="cq-muted">· retirado desde la ronda {e.withdrawnFromRound}</span></>
      : name(e.player)) },
    { key: 'club', header: 'Club', render: (e) => e.clubName ?? '—' },
    { key: 'elo', header: 'Rating', align: 'right', render: (e) => e.player.rating ?? '—' },
  ];
  return (
    <Card header={`Inscritos (${players.length})`} padded={false}>
      <Table label="Inscritos" stackOnMobile stackColumns={3} columns={columns} rows={players} rowKey={(e) => e.player.playerId} emptyMessage="Todavía no hay inscritos." />
    </Card>
  );
};

/**
 * Mesas de una ronda. {@code renderResult} permite al organizador poner un selector en vez del texto; {@code extra}
 * agrega algo bajo el resultado (la planilla de la mesa o el enlace a la partida publicada).
 */
export const RoundCard = ({ round, renderResult, extra }: {
  round: RoundView; renderResult?: (board: RoundView['boards'][number]) => React.ReactNode;
  extra?: (board: RoundView['boards'][number]) => React.ReactNode;
}) => {
  const columns: TableColumn<RoundView['boards'][number]>[] = [
    // En el celular: «Mesa N» arriba, blancas y negras lado a lado y el resultado a todo el ancho al final
    { key: 'b', header: 'Mesa', width: 56, render: (b) => b.board, mobile: { full: true, order: -1 } },
    { key: 'w', header: 'Blancas', render: (b) => name(b.white), mobile: { order: 1 } },
    { key: 'r', header: 'Resultado', align: 'center', mobile: { full: true, order: 3 },
      render: (b) => (
        <>
          {renderResult && b.black ? renderResult(b) : b.resultLabel ?? 'pendiente'}
          {extra && b.black && <div className="cq-board-extra">{extra(b)}</div>}
        </>
      ) },
    { key: 'n', header: 'Negras', render: (b) => (b.black ? name(b.black) : 'descansa (bye)'), mobile: { order: 2 } },
  ];
  return (
    <Card header={`Ronda ${round.number}${round.complete ? '' : ' · en juego'}`} padded={false}>
      <Table label={`Mesas de la ronda ${round.number}`} stackOnMobile columns={columns} rows={round.boards} rowKey={(b) => b.board} />
    </Card>
  );
};
