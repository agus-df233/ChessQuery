import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { publicTournamentsApi } from '../../api/tournaments';
import type { LiveView } from '../../api/tournamentTypes';
import { newest } from '../../lib/versioned';

const RETRY_AFTER_ERROR_MS = 3_000;

export const liveKey = (id: number) => ['tournament-live', id] as const;

/**
 * Torneo en vivo para la pantalla de la sala, los apoderados y el organizador: encadena long polls por versión (el
 * servidor responde apenas cambia algo o a los 25 s) y reparte cada estado nuevo en las mismas cachés que usan las
 * vistas (detalle, rondas, tabla). Un torneo terminado deja de escuchar.
 *
 * `connected` pasa a false si un long poll falla o el navegador pierde la red, para que la pantalla avise en vez de
 * mostrar en silencio datos viejos; vuelve a true con la próxima respuesta.
 */
export const useLiveTournament = (id: number) => {
  const qc = useQueryClient();
  const [round, setRound] = useState(0);
  const [connected, setConnected] = useState(true);
  const live = useQuery({ queryKey: liveKey(id), queryFn: () => publicTournamentsApi.live(id) });
  const version = live.data?.version;
  const listening = !!live.data && live.data.detail.tournament.status !== 'FINISHED';

  useEffect(() => {
    if (!live.data) return;
    qc.setQueryData(['tournament', id], live.data.detail);
    qc.setQueryData(['tournament-rounds', id], live.data.rounds);
    qc.setQueryData(['tournament-standings', id], live.data.standings);
    // Las partidas publicadas no vienen completas en la vista en vivo: con cada cambio se vuelven a pedir
    void qc.invalidateQueries({ queryKey: ['tournament-games', id] });
  }, [qc, id, live.data]);

  useEffect(() => {
    const offline = () => setConnected(false);
    const online = () => setRound((r) => r + 1); // reintenta de inmediato; el aviso se va con la próxima respuesta
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    return () => { window.removeEventListener('offline', offline); window.removeEventListener('online', online); };
  }, []);

  useEffect(() => {
    if (!listening || version === undefined) return undefined;
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;
    const next = () => setRound((r) => r + 1);
    publicTournamentsApi.waitLive(id, version, controller.signal)
      .then((latest: LiveView) => {
        qc.setQueryData<LiveView>(liveKey(id), newest(latest));
        setConnected(true);
        next();
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setConnected(false);
        retry = setTimeout(next, RETRY_AFTER_ERROR_MS);
      });
    return () => { controller.abort(); clearTimeout(retry); };
  }, [qc, id, version, listening, round]);

  return { live, connected };
};
