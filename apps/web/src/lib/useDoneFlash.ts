import { useEffect, useState } from 'react';

/** Cuánto se ve el ✓ de «listo» en un botón. */
export const DONE_MS = 1600;

/**
 * true durante {@link DONE_MS} ms cada vez que `key` cambia a un valor verdadero: para el ✓ de un botón tras guardar.
 * Con una mutación de TanStack Query: `useDoneFlash(save.isSuccess && save.submittedAt)`, así cada guardado nuevo vuelve
 * a mostrar el ✓ aunque el anterior también haya salido bien.
 */
export const useDoneFlash = (key: unknown, ms = DONE_MS) => {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!key) return undefined;
    setDone(true);
    const timer = setTimeout(() => setDone(false), ms);
    return () => clearTimeout(timer);
  }, [key, ms]);
  return done;
};
