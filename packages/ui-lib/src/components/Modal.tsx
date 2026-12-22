import { ReactNode, useEffect, useId, useRef } from 'react';
import { Icon } from './Icon';
import { useFocusTrap } from '../utils/useFocusTrap';
import { usePresence } from '../utils/usePresence';

type Size = 'sm' | 'md' | 'lg';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: Size;
  closeOnOverlay?: boolean;
  /** Etiqueta accesible cuando no se pasa `title` (ej. modales sin cabecera). */
  ariaLabel?: string;
}

const SIZE_MAX: Record<Size, number> = { sm: 380, md: 520, lg: 800 };

/** Encabezado con el título (que nombra al diálogo) y el botón de cerrar. */
const ModalHeader = ({ id: titleId, title, onClose }: { id: string; title: ReactNode; onClose: () => void }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '16px 20px',
      borderBottom: '1px solid var(--border)',
    }}
  >
    <div
      id={titleId}
      style={{ fontFamily: 'var(--font-head)', fontWeight: 600, fontSize: 15 }}
    >
      {title}
    </div>
    <button
      type="button"
      onClick={onClose}
      className="btn btn-ghost"
      style={{ padding: '4px 8px' }}
      aria-label="Cerrar"
    >
      <Icon name="x" />
    </button>
  </div>
);

/** Pie con las acciones, alineadas a la derecha. */
const ModalFooter = ({ children: footer }: { children: ReactNode }) => (
  <div
    style={{
      padding: '12px 20px',
      borderTop: '1px solid var(--border)',
      display: 'flex',
      justifyContent: 'flex-end',
      gap: 8,
    }}
  >
    {footer}
  </div>
);

/** Nombre del diálogo: su título visible si lo tiene; si no, `ariaLabel`. */
const labelling = (title: ReactNode, titleId: string, ariaLabel?: string) =>
  (title ? { 'aria-labelledby': titleId } : { 'aria-label': ariaLabel });

/** Fondo: mientras sale queda oculto para el lector de pantalla y deja de cerrar al tocarlo. */
const overlayProps = (leaving: boolean, onOverlay?: () => void) => (leaving
  ? { className: 'overlay is-leaving', 'aria-hidden': true }
  : { className: 'overlay', onClick: onOverlay });

/** Mientras está abierto: Escape cierra y el fondo no se desplaza. */
const useEscapeAndScrollLock = (open: boolean, onClose: () => void) => {
  useEffect(() => {
    if (!open) return undefined;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
};

export const Modal = ({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
  closeOnOverlay = true,
  ariaLabel,
}: ModalProps) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEscapeAndScrollLock(open, onClose);
  useFocusTrap(dialogRef, open);
  // Al cerrarse sale animado; mientras tanto ya no es un diálogo para el lector de pantalla ni recibe clics
  const { mounted, leaving } = usePresence(open);

  if (!mounted) return null;

  return (
    <div {...overlayProps(leaving, closeOnOverlay ? onClose : undefined)}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        {...labelling(title, titleId, ariaLabel)}
        tabIndex={-1}
        className="modal fade-up"
        style={{ maxWidth: SIZE_MAX[size] }}
        onClick={(e) => e.stopPropagation()}
      >
        {title && <ModalHeader id={titleId} title={title} onClose={onClose} />}
        <div style={{ padding: 20 }}>{children}</div>
        {footer && <ModalFooter>{footer}</ModalFooter>}
      </div>
    </div>
  );
};
