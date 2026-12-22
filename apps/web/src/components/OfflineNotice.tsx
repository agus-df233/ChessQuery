import { useSyncExternalStore } from 'react';
import { onlineManager } from '@tanstack/react-query';

const subscribe = (onChange: () => void) => onlineManager.subscribe(onChange);

/** Aviso fijo mientras el equipo no tiene red. Al volver, React Query recarga solo lo que está en pantalla. */
export const OfflineNotice = () => {
  const online = useSyncExternalStore(subscribe, () => onlineManager.isOnline());
  return (
    <div role="status" className={online ? undefined : 'cq-offline'}>
      {online ? null : 'Sin conexión. Lo que ves puede estar desactualizado; se actualizará solo al volver internet.'}
    </div>
  );
};
