import { ReactNode, useCallback, useState } from 'react';
import { ConfirmDialog } from '@chessquery/ui-lib';

export interface ConfirmOptions {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  /** `danger` para lo que no se puede deshacer (abandonar, cerrar la sala). */
  tone?: 'danger' | 'default';
}

/**
 * Confirmación accesible en lugar de `window.confirm` (que no se puede estilar ni probar y bloquea la página):
 * `if (await ask({...})) accion()`, renderizando `dialog` en el mismo componente.
 */
export const useConfirm = () => {
  // `open` aparte de las opciones: al responder se cierra pero conserva el texto mientras el diálogo sale animado
  const [state, setState] = useState<{ options: ConfirmOptions; resolve: (ok: boolean) => void; open: boolean } | null>(null);
  const ask = useCallback((options: ConfirmOptions) =>
    new Promise<boolean>((resolve) => setState({ options, resolve, open: true })), []);
  const finish = (ok: boolean) => {
    if (!state?.open) return;
    state.resolve(ok);
    setState({ ...state, open: false });
  };
  const dialog = (
    <ConfirmDialog open={!!state?.open} title={state?.options.title ?? ''} message={state?.options.message ?? ''}
                   confirmLabel={state?.options.confirmLabel} tone={state?.options.tone}
                   onConfirm={() => finish(true)} onClose={() => finish(false)} />
  );
  return { ask, dialog };
};
