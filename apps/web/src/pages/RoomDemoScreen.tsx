import { useParams } from 'react-router-dom';
import { joinUrl } from '../api/rooms';
import { QueryPending, isGone } from '../components/QueryState';
import { QrCode } from '../components/QrCode';
import { PizarraView } from '../components/room/Pizarra';
import { useLiveRoom } from '../components/room/useLiveRoom';
import { ScreenControls, useIdle, useScreenMode, useWakeLock } from '../components/screen/ScreenKit';

/**
 * /club/salas/:id/pizarra: la pizarra del docente en el proyector o la TV de la sala, en grande y en vivo, con el
 * código y el QR para entrar a la sala. Solo muestra lo que el docente marcó como visible (lo que prepara oculto no
 * sale en el proyector). Mismo modo TV/proyector, pantalla completa y controles que se esconden que la pantalla del
 * torneo.
 */
export const RoomDemoScreen = () => {
  const id = Number(useParams().id);
  const room = useLiveRoom(id);
  const { mode, setMode } = useScreenMode();
  const idle = useIdle();
  useWakeLock();
  if (!room.data || isGone(room.error)) return <QueryPending query={room} what="la sala" notFound="No encontramos esa sala" height={400} />;
  const r = room.data;
  const demo = r.demo?.visible ? r.demo : null;
  return (
    <main className={`cq-screen${idle ? ' cq-screen-idle' : ''}`} data-modo={mode}>
      <header className="cq-screen-head">
        <div>
          <h1>{r.name}</h1>
          <p>Pizarra del docente</p>
        </div>
        {r.status === 'OPEN' && (
          <div className="cq-screen-qr">
            <QrCode value={joinUrl(r.code)} label="QR para entrar a la sala" size={120} />
            <span>Código {r.code}</span>
          </div>
        )}
      </header>
      <section aria-live="polite" className="cq-screen-panel">
        {demo ? <PizarraView demo={demo} size="lg" /> : <p className="cq-screen-empty">El docente está preparando la pizarra…</p>}
      </section>
      <ScreenControls mode={mode} setMode={setMode} />
    </main>
  );
};
