import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, ErrorAlert, Skeleton } from '@chessquery/ui-lib';
import { roomsApi } from '../api/rooms';
import type { RoomBoard, RoomSummary, RoomView } from '../api/roomTypes';
import { StatusMessage } from '../components/StatusMessage';
import { BoardGrid } from '../components/room/BoardGrid';
import { EMPTY_ROOM, RoomForm } from '../components/room/RoomForm';
import { RoomQr } from '../components/room/RoomQr';
import { roomKey, useLiveRoom } from '../components/room/useLiveRoom';
import { CATEGORY_LABEL } from '../lib/timeControl';
import { newest } from '../lib/versioned';
import { useConfirm } from '../components/useConfirm';

// La pizarra trae chess.js: se carga recién al abrir una sala
const PizarraEditor = lazy(() => import('../components/room/Pizarra').then((m) => ({ default: m.PizarraEditor })));

export const RoomList = ({ items, base, empty }: { items?: RoomSummary[]; base: string; empty: string }) => {
  if (!items) return <Skeleton height={80} />;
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

/** /club/salas: salas de juego del club (clases, prácticas) y creación de una nueva. */
export const OrganizerRooms = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const mine = useQuery({ queryKey: ['my-rooms'], queryFn: roomsApi.mine });
  const create = useMutation({
    mutationFn: roomsApi.create,
    onSuccess: (r) => { void qc.invalidateQueries({ queryKey: ['my-rooms'] }); navigate(`/club/salas/${r.id}`); },
  });
  return (
    <div className="cq-page">
      <p><Link to="/club">← Mi club</Link></p>
      <h1>Salas de juego</h1>
      <p className="cq-muted">
        Para una clase o una práctica: despliegas tableros, tus alumnos entran con un código y tú los asignas. Ves todos los
        tableros en vivo, de a 4 por pantalla.
      </p>
      <Card header="Nueva sala">
        <RoomForm initial={EMPTY_ROOM} submitLabel="Abrir sala" pending={create.isPending} error={create.error}
                  onSubmit={(req) => create.mutate(req)} />
      </Card>
      <Card header="Mis salas">
        <RoomList items={mine.data?.organized} base="/club/salas" empty="Todavía no abres salas" />
      </Card>
    </div>
  );
};

const inPlay = (b: RoomBoard) => b.game?.status === 'ACTIVE';

/** Puestos de un tablero: elegir quién juega con blancas y con negras entre los miembros de la sala. */
const SeatPicker = ({ room, board, onAssign }: { room: RoomView; board: RoomBoard; onAssign: (w: number | null, b: number | null) => void }) => {
  const [white, setWhite] = useState<number | null>(board.white?.playerId ?? null);
  const [black, setBlack] = useState<number | null>(board.black?.playerId ?? null);
  useEffect(() => { setWhite(board.white?.playerId ?? null); setBlack(board.black?.playerId ?? null); }, [board.white, board.black]);
  // Etiqueta visible corta («Blancas»), nombre accesible completo («Blancas tablero 1») para lectores y pruebas
  const select = (label: string, value: number | null, set: (v: number | null) => void) => (
    <label className="cq-seat"><span>{label.split(' ')[0]}</span>
      <select aria-label={label} value={value ?? ''} onChange={(e) => set(e.target.value ? Number(e.target.value) : null)}>
        <option value="">— libre —</option>
        {room.members.map((m) => (
          <option key={m.playerId} value={m.playerId}>{m.name}{m.boardNo && m.boardNo !== board.boardNo ? ` (tablero ${m.boardNo})` : ''}</option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="cq-seats">
      {select(`Blancas tablero ${board.boardNo}`, white, setWhite)}
      {select(`Negras tablero ${board.boardNo}`, black, setBlack)}
      <Button size="sm" variant="secondary" onClick={() => onAssign(white, black)}>Guardar puestos</Button>
    </div>
  );
};

/** La pizarra del docente y el botón para abrirla en el proyector. */
const DemoCard = ({ room, onSaved }: { room: RoomView; onSaved: (r: RoomView) => void }) => (
  <Card header="Pizarra del docente">
    <div className="cq-actions">
      <p className="cq-muted" style={{ margin: 0 }}>Arma una posición o analiza una línea: la sala la ve en vivo cuando la muestras.</p>
      {/* window.open sin noopener: la ventana nueva hereda la sesión (sessionStorage) y no pide entrar de nuevo */}
      <Button size="sm" variant="secondary" onClick={() => window.open(`/club/salas/${room.id}/pizarra?modo=proyector`, `pizarra-${room.id}`)}>
        Abrir en el proyector ↗
      </Button>
    </div>
    <Suspense fallback={<Skeleton height={320} />}>
      <PizarraEditor room={room} onSaved={onSaved} />
    </Suspense>
  </Card>
);

/** Quién entró y dónde juega; el organizador puede sacar a quien no está jugando. */
const MembersCard = ({ room: r, onRemove }: { room: RoomView; onRemove: (playerId: number) => void }) => (
  <Card header={`Jugadores (${r.members.length}/${r.maxPlayers})`}>
    {r.members.length === 0 ? <p className="cq-muted">Todavía no entra nadie: comparte el código o el QR.</p> : (
      <ul className="cq-list cq-stagger">
        {r.members.map((m) => {
          const playing = r.boards.some((b) => b.boardNo === m.boardNo && inPlay(b));
          return (
            <li key={m.playerId}>
              {m.name} <span className="cq-muted">· {m.boardNo ? `tablero ${m.boardNo}, ${m.color === 'WHITE' ? 'blancas' : 'negras'}` : 'espectador'}</span>{' '}
              {r.status === 'OPEN' && !playing && (
                <Button size="sm" variant="secondary" onClick={() => onRemove(m.playerId)}>Sacar de la sala</Button>
              )}
            </li>
          );
        })}
      </ul>
    )}
  </Card>
);

/** Qué puede hacer el organizador con un tablero: asignar puestos, iniciar o revancha (nada si está jugando). */
const BoardActions = ({ room, board: b, run }: { room: RoomView; board: RoomBoard; run: (fn: () => Promise<RoomView>) => void }) => {
  if (inPlay(b)) return <span className="cq-muted">Partida en curso</span>;
  const ready = !!b.white && !!b.black;
  return (
    <>
      <SeatPicker room={room} board={b} onAssign={(w, bl) => run(() => roomsApi.assign(room.id, b.boardNo, { whitePlayerId: w, blackPlayerId: bl }))} />
      {ready && !b.game && <Button size="sm" onClick={() => run(() => roomsApi.start(room.id, b.boardNo))}>Iniciar</Button>}
      {ready && b.game && <Button size="sm" onClick={() => run(() => roomsApi.rematch(room.id, b.boardNo))}>Revancha</Button>}
    </>
  );
};

/** Acciones de una sala abierta: iniciar los tableros listos, cambiar la configuración y cerrarla. */
const RoomToolbar = ({ editing, onStartAll, onEdit, onClose }: { editing: boolean; onStartAll: () => void; onEdit: () => void; onClose: () => void }) => (
  <>
    <Button onClick={onStartAll}>Iniciar todos los tableros listos</Button>
    <Button variant="secondary" onClick={onEdit}>{editing ? 'Cancelar cambios' : 'Cambiar tableros o cupo'}</Button>
    <Button variant="danger" onClick={onClose}>Cerrar sala</Button>
  </>
);

/** Los tableros en pantalla completa (proyector), de a 4 por pantalla. */
const ProjectorGrid = ({ room, onExit }: { room: RoomView; onExit: () => void }) => (
  <div className="cq-room-fullscreen" role="dialog" aria-modal="true" aria-label={`${room.name}: tableros en pantalla completa`}>
    <div className="cq-actions" style={{ justifyContent: 'space-between' }}>
      <h1 style={{ margin: 0 }}>{room.name}</h1>
      <Button size="sm" variant="secondary" onClick={onExit}>Salir de pantalla completa</Button>
    </div>
    <BoardGrid boards={room.boards} />
  </div>
);

/** /club/salas/:id: código y QR, miembros, puestos de cada tablero y la cuadrícula en vivo (modo proyector). */
export const OrganizerRoom = () => {
  const id = Number(useParams().id);
  const qc = useQueryClient();
  const room = useLiveRoom(id);
  const [projector, setProjector] = useState(false);
  const [editing, setEditing] = useState(false);
  const act = useMutation({
    mutationFn: (fn: () => Promise<RoomView>) => fn(),
    onSuccess: (r) => { qc.setQueryData<RoomView>(roomKey(id), newest(r)); void qc.invalidateQueries({ queryKey: ['my-rooms'] }); setEditing(false); },
  });
  const { ask, dialog } = useConfirm();
  const closeRoom = async () => {
    if (await ask({ title: '¿Cerrar la sala?', message: 'Nadie más podrá entrar ni empezar partidas. Las partidas en curso terminan normalmente.',
      confirmLabel: 'Cerrar sala', tone: 'danger' })) act.mutate(() => roomsApi.close(id));
  };
  useEffect(() => {
    if (!projector) return undefined;
    const exit = (e: KeyboardEvent) => { if (e.key === 'Escape') setProjector(false); };
    window.addEventListener('keydown', exit);
    return () => window.removeEventListener('keydown', exit);
  }, [projector]);

  if (room.isLoading) return <Skeleton height={320} />;
  if (room.error || !room.data) return <ErrorAlert message="No encontramos esa sala" onRetry={() => void room.refetch()} />;
  const r = room.data;
  const open = r.status === 'OPEN';
  const boardActions = (b: RoomBoard) => (open ? <BoardActions room={r} board={b} run={(fn) => act.mutate(fn)} /> : null);
  if (projector) return <ProjectorGrid room={r} onExit={() => setProjector(false)} />;

  return (
    <div className="cq-page">
      <p><Link to="/club/salas">← Salas de juego</Link></p>
      <div className="cq-actions">
        <h1 style={{ margin: 0 }}>{r.name}</h1>
        <Badge>{CATEGORY_LABEL[r.category]} {r.initialSeconds / 60}+{r.incrementSeconds}</Badge>
        <Badge>Sin ELO</Badge>
        {!open && <Badge>Cerrada</Badge>}
      </div>
      {open && <Card header="Para entrar"><RoomQr code={r.code} /></Card>}
      {open && <DemoCard room={r} onSaved={(saved) => qc.setQueryData<RoomView>(roomKey(id), newest(saved))} />}
      <div className="cq-actions">
        {open && <RoomToolbar editing={editing} onStartAll={() => act.mutate(() => roomsApi.startAll(id))}
                              onEdit={() => setEditing(!editing)} onClose={() => void closeRoom()} />}
        <Button variant="secondary" onClick={() => setProjector(true)}>Pantalla completa (proyector)</Button>
        {dialog}
        <StatusMessage error={act.error} />
      </div>
      {editing && (
        <Card header="Configuración">
          <RoomForm initial={{ name: r.name, boards: r.boardCount, maxPlayers: r.maxPlayers, minutes: r.initialSeconds / 60, incrementSeconds: r.incrementSeconds }}
                    submitLabel="Guardar" pending={act.isPending} error={null}
                    onSubmit={(req) => act.mutate(() => roomsApi.update(id, req))} />
        </Card>
      )}
      <MembersCard room={r} onRemove={(playerId) => act.mutate(() => roomsApi.remove(id, playerId))} />
      <BoardGrid boards={r.boards} actions={boardActions} />
    </div>
  );
};
