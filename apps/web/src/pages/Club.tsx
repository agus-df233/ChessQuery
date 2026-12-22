import { ChangeEvent, FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon, Badge, Button, Card, Table, type TableColumn, FileInput, Modal, useToast } from '@chessquery/ui-lib';
import { useMe } from '../api/hooks';
import { claimUrl, organizationsApi } from '../api/users';
import { tournamentsApi } from '../api/tournaments';
import type { ImportReport, InviteView, Organization, OrganizationRequest, Profile, RosterCreateRequest } from '../api/types';
import { parseRosterCsv, type RosterCsvRow } from '../lib/rosterCsv';
import { QueryPending } from '../components/QueryState';
import { StatusMessage } from '../components/StatusMessage';
import { QrCode } from '../components/QrCode';
import { useConfirm } from '../components/useConfirm';
import { Field } from '../components/Field';
import { useDoneFlash } from '../lib/useDoneFlash';

const EMPTY_CLUB: OrganizationRequest = { name: '', city: '', description: '' };

/** Valores iniciales del formulario: los del club existente (sin nulls) o vacíos al crear. */
const initialClubForm = (o?: Organization): OrganizationRequest =>
  o ? { name: o.name, city: o.city ?? '', description: o.description ?? '' } : EMPTY_CLUB;

/** Formulario de creación/edición del club. */
const ClubForm = ({ initial, onSubmit, pending, error, submitLabel }: {
  initial?: Organization; onSubmit: (b: OrganizationRequest) => void; pending: boolean; error: unknown; submitLabel: string;
}) => {
  const [form, setForm] = useState<OrganizationRequest>(() => initialClubForm(initial));
  const set = (patch: Partial<OrganizationRequest>) => setForm({ ...form, ...patch });
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit(form); }}>
      <div className="cq-form">
        <Field label="Nombre del club"><input required maxLength={150} value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Ciudad"><input maxLength={120} value={form.city ?? ''} onChange={(e) => set({ city: e.target.value })} /></Field>
        <label style={{ gridColumn: '1 / -1' }}>Descripción<textarea maxLength={500} rows={3} value={form.description ?? ''} onChange={(e) => set({ description: e.target.value })} /></label>
      </div>
      <div className="cq-actions" style={{ marginTop: 12 }}>
        <Button type="submit" loading={pending}>{submitLabel}</Button>
        <StatusMessage error={error} />
      </div>
    </form>
  );
};

/** Sin club todavía: crearlo convierte al jugador en organizador. */
export const CreateClub = () => {
  const qc = useQueryClient();
  const create = useMutation({ mutationFn: organizationsApi.create, onSuccess: () => void qc.invalidateQueries({ queryKey: ['me'] }) });
  return (
    <div className="cq-page">
      <h1>Crear mi club</h1>
      <p className="cq-muted">Con tu club podrás cargar a tus jugadores y organizar torneos. Empiezas en el plan gratuito.</p>
      <Card><ClubForm onSubmit={(b) => create.mutate(b)} pending={create.isPending} error={create.error} submitLabel="Crear club" /></Card>
    </div>
  );
};

/** Alta individual de un jugador provisorio en el roster. */
const AddPlayerCard = ({ onAdded }: { onAdded: () => void }) => {
  const add = useMutation({ mutationFn: organizationsApi.addToRoster, onSuccess: onAdded });
  const added = useDoneFlash(add.isSuccess && add.submittedAt);
  const [player, setPlayer] = useState<RosterCreateRequest>({ firstName: '', lastName: '' });
  const set = (patch: Partial<RosterCreateRequest>) => setPlayer({ ...player, ...patch });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    add.mutate(player, { onSuccess: () => setPlayer({ firstName: '', lastName: '' }) });
  };
  return (
    <Card header="Agregar jugador al roster">
      <form onSubmit={onSubmit}>
        <div className="cq-form">
          <Field label="Nombre"><input required value={player.firstName} onChange={(e) => set({ firstName: e.target.value })} /></Field>
          <Field label="Apellido"><input required value={player.lastName} onChange={(e) => set({ lastName: e.target.value })} /></Field>
          <Field label="RUT"><input value={player.rut ?? ''} onChange={(e) => set({ rut: e.target.value || undefined })} /></Field>
          <Field label="Correo"><input type="email" value={player.email ?? ''} onChange={(e) => set({ email: e.target.value || undefined })} /></Field>
          <Field label="ELO nacional"><input type="number" min={0} value={player.eloNational ?? ''} onChange={(e) => set({ eloNational: Number(e.target.value) || undefined })} /></Field>
        </div>
        <div className="cq-actions" style={{ marginTop: 12 }}>
          <Button type="submit" loading={add.isPending} done={added}>Agregar</Button>
          <StatusMessage error={add.error} />
        </div>
      </form>
    </Card>
  );
};

const countBy = (rows: RosterCsvRow[], status: RosterCsvRow['status']) => rows.filter((r) => r.status === status).length;

const TEMPLATE = 'nombre,apellido,email,rut,elo\nAna,Soto,ana@correo.cl,11.111.111-1,1650\nLuis,Paz,,,\n';
const templateHref = `data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`;

/** Torneos abiertos del club, para inscribir ahí a los recién importados. */
const useOpenTournaments = () => useQuery({
  queryKey: ['my-tournaments'], queryFn: tournamentsApi.mine,
  select: (m) => m.organized.filter((t) => t.status === 'OPEN'),
});

/** Informe del servidor en una línea ("Importados 4, 1 duplicado, 1 con error, inscritos en Copa: 4"). */
const reportLine = (r: ImportReport, enrolled: string | null) => [
  `Importados ${r.created}`,
  r.duplicates ? `${r.duplicates} duplicado${r.duplicates > 1 ? 's' : ''}` : null,
  r.errors ? `${r.errors} con error` : null,
  enrolled,
].filter(Boolean).join(', ');

/**
 * Carga masiva: vista previa fila a fila (ok / duplicado / error) en el navegador; el servidor importa todas en una
 * llamada y vuelve a validar cada fila (informe por fila). Opcional: inscribir a los importados en un torneo abierto.
 */
const CsvImportCard = ({ roster, onImported }: { roster: Profile[]; onImported: () => void }) => {
  const [preview, setPreview] = useState<RosterCsvRow[] | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [tournamentId, setTournamentId] = useState('');
  const open = useOpenTournaments();
  const run = useMutation({
    mutationFn: async (rows: RosterCreateRequest[]) => {
      const report = await organizationsApi.importRoster(rows);
      const ids = report.rows.filter((r) => r.outcome === 'CREATED').map((r) => r.playerId!);
      if (!tournamentId || ids.length === 0) return reportLine(report, null);
      const enrolled = await tournamentsApi.registerAll(Number(tournamentId), ids);
      const name = open.data?.find((t) => t.id === Number(tournamentId))?.name;
      return reportLine(report, `inscritos en ${name}: ${enrolled.filter((e) => e.outcome === 'REGISTERED').length}`);
    },
    onSuccess: (line) => { setResult(line); setPreview(null); onImported(); },
  });

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreview(parseRosterCsv(await file.text(), roster));
    setResult(null);
  };
  const importRows = () => run.mutate((preview ?? []).filter((r) => r.status === 'ok' && r.input).map((r) => r.input!));
  return (
    <Card header="Cargar jugadores desde un archivo">
      <p className="cq-muted" style={{ marginTop: 0 }}>
        Un CSV con nombre, apellido, correo, RUT y ELO. En Excel: Archivo, Guardar como, CSV. <a href={templateHref} download="plantilla-roster.csv">Descargar plantilla</a>
      </p>
      <FileInput label="Archivo CSV del roster" buttonText="Elegir archivo CSV" accept=".csv,text/csv" onChange={(e) => void onFile(e)} />
      {preview && (
        <div style={{ marginTop: 12 }}>
          <p className="cq-muted">
            {countBy(preview, 'ok')} para importar · {countBy(preview, 'duplicate')} duplicados · {countBy(preview, 'error')} con error
          </p>
          <ul className="cq-csv-preview">
            {preview.map((r) => <li key={r.line}>Línea {r.line}: {r.status === 'ok' ? `${r.input!.firstName} ${r.input!.lastName}` : r.reason}</li>)}
          </ul>
          {(open.data?.length ?? 0) > 0 && (
            <Field label="Inscribir también en">
              <select value={tournamentId} onChange={(e) => setTournamentId(e.target.value)}>
                <option value="">Ningún torneo</option>
                {open.data!.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </Field>
          )}
          <Button onClick={importRows} loading={run.isPending} disabled={countBy(preview, 'ok') === 0}>Importar</Button>
        </div>
      )}
      <StatusMessage error={run.error} success={result} />
    </Card>
  );
};

/**
 * Invitación para que el jugador real reclame su perfil (con su cuenta, aunque use otro email): enlace y QR para
 * entregarle o imprimir. Vence a los 30 días y sirve una sola vez.
 */
const InviteBox = ({ invite }: { invite: InviteView & { name: string } }) => {
  const url = claimUrl(invite.token);
  return (
    <div className="cq-room-code" style={{ padding: 16 }} role="status">
      <div>
        <p style={{ marginTop: 0 }}>Invitación para <strong>{invite.name}</strong>: con su cuenta, une este perfil (y sus torneos) al suyo.</p>
        <input readOnly value={url} aria-label={`Enlace de invitación de ${invite.name}`} onFocus={(e) => e.target.select()} style={{ width: '100%' }} />
        <p className="cq-muted">Vence el {new Date(invite.expiresAt).toLocaleDateString('es-CL')} y sirve una sola vez.</p>
      </div>
      <QrCode value={url} label={`QR de invitación de ${invite.name}`} />
    </div>
  );
};

/** Editar etiquetas de un jugador del roster (reemplaza el `window.prompt` del navegador). */
const TagsDialog = ({ player, pending, onSave, onClose }: {
  player: Profile; pending: boolean; onSave: (tags: string[]) => void; onClose: () => void;
}) => {
  const [value, setValue] = useState(player.tags.join(', '));
  const save = () => onSave(value.split(',').map((t) => t.trim()).filter(Boolean));
  return (
    <Modal open onClose={onClose} size="sm" title={`Etiquetas de ${player.firstName} ${player.lastName}`}
           footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save} loading={pending}>Guardar etiquetas</Button></>}>
      <form className="cq-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Etiquetas (separadas por coma)">
          <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} placeholder="sub12, federado" />
        </Field>
      </form>
    </Modal>
  );
};

/** Roster activo con etiquetas editables, invitación para reclamar el perfil y baja lógica. */
const RosterTable = ({ active, onChanged }: { active: Profile[]; onChanged: () => void }) => {
  const toast = useToast();
  const deactivate = useMutation({ mutationFn: organizationsApi.deactivate, onSuccess: () => { onChanged(); toast.success('Jugador dado de baja del roster'); } });
  const invite = useMutation({
    mutationFn: async (p: Profile) => ({ ...(await organizationsApi.invite(p.id)), name: `${p.firstName} ${p.lastName}` }),
  });
  const [editing, setEditing] = useState<Profile | null>(null);
  const tags = useMutation({
    mutationFn: (v: { id: number; tags: string[] }) => organizationsApi.updateTags(v.id, v.tags),
    onSuccess: () => { setEditing(null); onChanged(); toast.success('Etiquetas guardadas'); },
  });
  const editTags = (p: Profile) => setEditing(p);
  const { ask, dialog } = useConfirm();
  const remove = async (p: Profile) => {
    const ok = await ask({ title: `¿Dar de baja a ${p.firstName} ${p.lastName}?`, confirmLabel: 'Dar de baja', tone: 'danger',
      message: 'Sale del roster activo; su historial de torneos se conserva.' });
    if (ok) deactivate.mutate(p.id);
  };
  const columns: TableColumn<Profile>[] = [
    { key: 'name', header: 'Jugador', render: (p) => `${p.firstName} ${p.lastName}`, mobile: { full: true, label: '' } },
    { key: 'rut', header: 'RUT', render: (p) => p.rut ?? '—' },
    { key: 'elo', header: 'ELO', align: 'right', render: (p) => p.ratings.national ?? '—' },
    { key: 'tags', header: 'Etiquetas', mobile: { full: true }, render: (p) => (
      <div className="cq-tags">
        {p.tags.map((t) => <Badge key={t}>{t}</Badge>)}
        <button type="button" className="cq-input" style={{ minHeight: 28, padding: '2px 8px' }}
          aria-label={`Editar etiquetas de ${p.firstName} ${p.lastName}`} onClick={() => editTags(p)}><Icon name="pencil-simple" /></button>
      </div>
    )},
    { key: 'acc', header: 'Cuenta', render: (p) => p.provisional ? <Badge variant="warning">Provisorio</Badge> : <Badge variant="success">Con cuenta</Badge> },
    { key: 'act', header: 'Acciones', mobile: { full: true, label: '' }, render: (p) => (
      <div className="cq-actions">
        {p.provisional && (
          <Button size="sm" onClick={() => invite.mutate(p)} aria-label={`Invitar a ${p.firstName} ${p.lastName} a reclamar su perfil`}>Invitar</Button>
        )}
        <Button size="sm" variant="secondary" onClick={() => void remove(p)} aria-label={`Dar de baja a ${p.firstName} ${p.lastName}`}>Baja</Button>
      </div>
    )},
  ];
  return (
    <Card header={`Roster (${active.length} activos)`} padded={false}>
      <Table label="Roster del club" stackOnMobile columns={columns} rows={active} rowKey={(p) => p.id} emptyMessage="Tu roster está vacío." />
      {invite.data && <InviteBox invite={invite.data} />}
      <StatusMessage error={deactivate.error ?? tags.error ?? invite.error} />
      {editing && <TagsDialog player={editing} pending={tags.isPending} onClose={() => setEditing(null)}
                              onSave={(t) => tags.mutate({ id: editing.id, tags: t })} />}
      {dialog}
    </Card>
  );
};

/** Panel del club: datos, plan y roster provisorio con carga por CSV. */
export const ClubPanel = () => {
  const qc = useQueryClient();
  const org = useQuery({ queryKey: ['org'], queryFn: organizationsApi.mine });
  const roster = useQuery({ queryKey: ['roster'], queryFn: organizationsApi.roster });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['org'] }); void qc.invalidateQueries({ queryKey: ['roster'] }); };
  const toast = useToast();
  const update = useMutation({ mutationFn: organizationsApi.update, onSuccess: () => { refresh(); toast.success('Datos del club guardados'); } });

  if (!org.data) return <QueryPending query={org} what="tu club" />;
  if (!roster.data) return <QueryPending query={roster} what="el roster del club" />;
  const o = org.data;
  const all = roster.data;
  return (
    <div className="cq-page">
      <h1>{o.name}</h1>
      <div className="cq-actions">
        <Badge variant={o.plan === 'PRO' ? 'gold' : 'neutral'}>{o.plan === 'PRO' ? 'Plan Pro' : 'Plan gratis'}</Badge>
        <span className="cq-muted">Roster {o.rosterCount}/{o.maxRosterPlayers} · Torneos activos máx. {o.maxActiveTournaments}</span>
        <Link to="/club/torneos"><Button size="sm">Torneos del club</Button></Link>
        <Link to="/club/salas"><Button size="sm" variant="secondary">Salas de juego</Button></Link>
      </div>
      <Card header="Datos del club"><ClubForm initial={o} onSubmit={(b) => update.mutate(b)} pending={update.isPending} error={update.error} submitLabel="Guardar" /></Card>
      <AddPlayerCard onAdded={refresh} />
      <CsvImportCard roster={all} onImported={refresh} />
      <RosterTable active={all.filter((p) => p.active)} onChanged={refresh} />
    </div>
  );
};

/** Punto de entrada de /club: crea o administra según el estado del usuario. */
export const Club = () => {
  const me = useMe();
  if (!me.data) return <QueryPending query={me} what="tu perfil" />; // sin saberlo, no se ofrece crear un club que quizás ya existe
  return me.data.organizer ? <ClubPanel /> : <CreateClub />;
};
