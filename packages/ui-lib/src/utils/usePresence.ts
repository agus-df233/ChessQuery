import { useEffect, useState } from 'react';

/** Duración de las salidas (avisos, diálogos): igual a `--motion-base` en theme.css. */
export const EXIT_MS = 180;

/** true si el sistema pide «reducir movimiento» (en un entorno sin `matchMedia`, como las pruebas, false). */
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Patrón «saliendo, luego quitar»: al cerrarse, el elemento queda montado `ms` milisegundos con `leaving` en true para
 * que su animación de salida se vea, y después se desmonta. Con «reducir movimiento» se desmonta al instante. Mientras
 * sale, quien lo usa lo marca `aria-hidden`: para un lector de pantalla ya se cerró.
 */
export const usePresence = (open: boolean, ms = EXIT_MS) => {
  // `leaving` se deriva en el render (no en un efecto): el mismo render que cierra ya pinta la salida, sin un cuadro
  // intermedio en el que el diálogo siga «abierto» para el lector de pantalla.
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) {
      setShown(true);
      return undefined;
    }
    const timer = setTimeout(() => setShown(false), prefersReducedMotion() ? 0 : ms);
    return () => clearTimeout(timer);
  }, [open, ms]);
  return { mounted: open || shown, leaving: !open && shown };
};
