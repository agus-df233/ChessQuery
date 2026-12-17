import { isApiError } from '../api/client';

/**
 * Mensaje de estado de una operación: error de la API (con su `message`), error genérico o éxito.
 * Va con role=alert/status para que los lectores de pantalla lo anuncien. Entra deslizándose, con un ícono (✓ o !)
 * puesto por CSS: no cambia el texto del mensaje. La `key` es el texto: un mensaje nuevo vuelve a animarse.
 */
export const StatusMessage = ({ error, success }: { error?: unknown; success?: string | null }) => {
  if (error) {
    const text = isApiError(error) ? error.message : 'Ocurrió un error inesperado';
    return <p key={text} role="alert" className="cq-msg cq-msg-err">{text}</p>;
  }
  if (success) return <p key={success} role="status" className="cq-msg cq-ok">{success}</p>;
  return null;
};
