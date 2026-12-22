import { FormEvent, Suspense, lazy, useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, Skeleton } from '@chessquery/ui-lib';
import { publicTournamentsApi, tournamentsApi } from '../api/tournaments';
import type { CheckinResult, RegistrationView } from '../api/tournamentTypes';
import { QueryPending } from '../components/QueryState';
import { StatusMessage } from '../components/StatusMessage';
import { registrationsKey, useRegistrationAction } from '../components/tournament/RegistrationsCard';
import { Field } from '../components/Field';
import { useDoneFlash } from '../lib/useDoneFlash';
import { BackLink } from '../components/BackLink';

// El lector de QR (zxing) pesa más que el resto de la app junta: solo se baja al abrir la acreditación
const QrScanner = lazy(() => import('../components/tournament/QrScanner').then((m) => ({ default: m.QrScanner })));

/** Lo que dice la pantalla tras leer un QR (también para lectores de pantalla). */
const resultMessage = (r: CheckinResult) =>
  (r.alreadyCheckedIn ? `${r.registration.name} ya estaba acreditado` : `${r.registration.name} acreditado`);

/**
 * /club/torneos/:id/acreditacion: el día del torneo, el organizador lee con la cámara el QR de cada jugador (o
 * ingresa el código, o lo marca en la lista si no trae celular). Quien no se acredite no juega la ronda 1.
 */
export const OrganizerCheckin = () => {
  const id = Number(useParams().id);
  const tournament = useQuery({ queryKey: ['tournament', id], queryFn: () => publicTournamentsApi.detail(id) });
  const list = useQuery({ queryKey: registrationsKey(id), queryFn: () => tournamentsApi.registrations(id) });
  const [last, setLast] = useState<CheckinResult | null>(null);
  const [code, setCode] = useState('');
  const [filter, setFilter] = useState('');
  const scan = useRegistrationAction(id, (value: string) => tournamentsApi.checkin(id, value));
  const scanned = useDoneFlash(scan.isSuccess && scan.submittedAt);
  const toggle = useRegistrationAction(id, (r: RegistrationView) =>
    (r.checkedInAt ? tournamentsApi.undoCheckin(id, r.playerId) : tournamentsApi.checkinManually(id, r.playerId)));
  const onCode = useCallback((value: string) => scan.mutate(value, { onSuccess: (r) => setLast(r as CheckinResult) }), [scan.mutate]); // mutate es estable entre renders

  if (!tournament.data) return <QueryPending query={tournament} what="el torneo" notFound="No encontramos ese torneo" height={320} />;
  if (!list.data) return <QueryPending query={list} what="las inscripciones" notFound="No diriges este torneo" height={320} />;
  const confirmed = list.data.filter((r) => r.status === 'CONFIRMED');
  const done = confirmed.filter((r) => r.checkedInAt).length;
  const shown = confirmed.filter((r) => r.name.toLowerCase().includes(filter.trim().toLowerCase()));
  const submit = (e: FormEvent) => { e.preventDefault(); onCode(code); setCode(''); };
  return (
    <div className="cq-page">
      <BackLink to={`/club/torneos/${id}`}>{tournament.data.tournament.name}</BackLink>
      <h1>Acreditación</h1>
      <p role="status" aria-live="polite"><strong>{done} de {confirmed.length}</strong> jugadores acreditados.
        {last && <> Último: <strong>{resultMessage(last)}</strong>.</>}</p>
      <Card header="Leer el QR del jugador">
        <Suspense fallback={<Skeleton height={200} />}><QrScanner onCode={onCode} /></Suspense>
        <form className="cq-inline-form" onSubmit={submit}>
          <Field label="Código de acreditación">
            <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
          </Field>
          <Button type="submit" disabled={!code.trim()} loading={scan.isPending} done={scanned}>Acreditar</Button>
        </form>
        <StatusMessage error={scan.error} />
      </Card>
      <Card header="Lista de confirmados">
        <Field label="Buscar jugador"><input value={filter} onChange={(e) => setFilter(e.target.value)} /></Field>
        <ul className="cq-list">
          {shown.map((r) => (
            <li key={r.playerId} className="cq-row">
              <span>{r.name} {r.checkedInAt && <Badge variant="success">Acreditado</Badge>}</span>
              <Button size="sm" variant={r.checkedInAt ? 'secondary' : 'primary'} onClick={() => toggle.mutate(r)}
                      aria-label={r.checkedInAt ? `Deshacer acreditación de ${r.name}` : `Acreditar a ${r.name}`}>
                {r.checkedInAt ? 'Deshacer' : 'Acreditar'}
              </Button>
            </li>
          ))}
        </ul>
        <StatusMessage error={toggle.error} />
      </Card>
    </div>
  );
};
