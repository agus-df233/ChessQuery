import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { ErrorAlert, Skeleton } from '@chessquery/ui-lib';
import { isApiError } from '../api/client';

/** Lo que estas piezas necesitan de una consulta de React Query. */
type Query<T> = Pick<UseQueryResult<T>, 'data' | 'error' | 'fetchStatus' | 'refetch'>;

interface FailureProps<T> {
  query: Query<T>;
  /** Qué se estaba cargando, para completar «No pudimos cargar …» (p. ej. «tus amigos»). */
  what: string;
  /** Mensaje cuando la API dice que no existe o no es tuyo (404 o 403). */
  notFound?: string;
}

/** La API respondió que no existe o que no puedes verlo: reintentar no sirve y los datos previos ya no valen. */
export const isGone = (error: unknown) => isApiError(error) && (error.status === 404 || error.status === 403);

/** El error de una carga sin datos que mostrar; nunca se disfraza de lista vacía. Sin error no dibuja nada. */
export const LoadError = <T,>({ query, what, notFound }: FailureProps<T>) => {
  const { error } = query;
  if (notFound && isGone(error)) return <ErrorAlert title={notFound} />;
  if (query.data !== undefined) return null;
  const retry = () => void query.refetch();
  if (query.fetchStatus === 'paused') {
    return <ErrorAlert title="Sin conexión" message={`Cargaremos ${what} apenas vuelva internet.`} onRetry={retry} />;
  }
  if (!error) return null;
  return <ErrorAlert title={`No pudimos cargar ${what}`} message={isApiError(error) ? error.message : undefined} onRetry={retry} />;
};

/** Mientras no hay datos: el error si falló o está sin conexión; si no, el esqueleto. */
export const QueryPending = <T,>({ height = 200, ...props }: FailureProps<T> & { height?: number }) => {
  const { data, error, fetchStatus } = props.query;
  const failed = error || (data === undefined && fetchStatus === 'paused');
  return failed ? <LoadError {...props} /> : <Skeleton height={height} />;
};

/**
 * Una consulta en pantalla: cargando, error con «Reintentar», vacío o contenido. Si ya había datos y falla un refresco,
 * los conserva.
 */
export const QueryState = <T,>({ empty, isEmpty = (d) => Array.isArray(d) && d.length === 0, children, ...pending }: FailureProps<T> & {
  height?: number; empty?: ReactNode; isEmpty?: (data: T) => boolean; children: (data: T) => ReactNode;
}) => {
  const { data } = pending.query;
  if (data === undefined) return <QueryPending {...pending} />;
  return <>{empty !== undefined && isEmpty(data) ? empty : children(data)}</>;
};
