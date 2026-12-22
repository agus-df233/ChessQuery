import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button, Modal } from '@chessquery/ui-lib';
import { useMe } from '../../api/hooks';
import { roomsApi } from '../../api/rooms';
import type { DemoRequest } from '../../api/roomTypes';
import { commentAt, currentLine } from '../../lib/analysis';
import { NO_MARKS } from '../chess/Board';
import { QueryState } from '../QueryState';
import { StatusMessage } from '../StatusMessage';
import type { AnalysisDesk, Desk } from './useAnalysis';

/** Topes de la pizarra de la sala (RoomDtos.DemoRequest). */
const MAX_MOVES = 300;
const MAX_NOTE = 280;

/** La línea que se está mirando, tal como la espera la pizarra de la sala (que no tiene variantes). */
export const toDemo = ({ analysis, marks }: Desk): DemoRequest => ({
  fen: analysis.fen, moves: currentLine(analysis).slice(0, Math.max(MAX_MOVES, analysis.path.length)), cursor: analysis.path.length,
  marks: marks === NO_MARKS || !(marks.arrows.length + marks.squares.length) ? null : JSON.stringify(marks),
  note: commentAt(analysis).slice(0, MAX_NOTE).trim() || null, visible: true,
});

const RoomPicker = ({ desk }: { desk: AnalysisDesk }) => {
  const rooms = useQuery({ queryKey: ['my-rooms'], queryFn: roomsApi.mine });
  const send = useMutation({ mutationFn: (id: number) => roomsApi.demo(id, toDemo(desk.desk)) });
  return (
    <QueryState query={rooms} what="tus salas" height={80}>
      {({ organized }) => {
        const open = organized.filter((r) => r.status === 'OPEN');
        if (!open.length) return <p>No tienes una sala abierta. <Link to="/club/salas">Abrir una sala</Link></p>;
        return (
          <>
          <ul className="cq-list">
            {open.map((r) => (
              <li key={r.id} className="cq-tournament-item">
                <span>{r.name}</span>
                <Button size="sm" aria-label={`Enviar a ${r.name}`} loading={send.isPending && send.variables === r.id} onClick={() => send.mutate(r.id)}>Enviar</Button>
              </li>
            ))}
          </ul>
          <StatusMessage error={send.error} success={send.isSuccess ? `${send.data.name} ya lo ve en la pizarra.` : null} />
          </>
        );
      }}
    </QueryState>
  );
};

/** Para el docente: mostrar esta línea en la pizarra de una de sus salas abiertas. */
export const SendToRoom = ({ desk }: { desk: AnalysisDesk }) => {
  const me = useMe();
  const [open, setOpen] = useState(false);
  if (!me.data?.organizer) return null;
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>Enviar a mi sala</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Enviar a mi sala">
        <p style={{ marginTop: 0 }}>Reemplaza lo que muestra la pizarra de la sala por esta línea, sus marcas y el comentario de la jugada.</p>
        {open && <RoomPicker desk={desk} />}
      </Modal>
    </>
  );
};
