import { Component, type ReactNode } from 'react';
import { ErrorAlert } from '@chessquery/ui-lib';

interface Props {
  children: ReactNode;
  /** Al cambiar (p. ej. la ruta), se olvida el error y se vuelve a intentar. */
  resetKey?: string;
}

/** Falló la descarga de una parte de la app: sin red, o se publicó una versión nueva y ese archivo ya no existe. */
const CHUNK_ERROR = /dynamically imported module|Importing a module script failed|error loading dynamically/i;

/**
 * Red de seguridad: un error al dibujar muestra un aviso con salida en vez de dejar la pantalla en blanco. Si lo que
 * falló fue descargar una parte de la app, reintentar recarga la página para traer la versión actual.
 */
export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (CHUNK_ERROR.test(error.message)) {
      return <ErrorAlert title="No pudimos abrir esta parte de la app"
        message="Puede ser la conexión o una versión nueva de ChessQuery." onRetry={() => window.location.reload()} />;
    }
    return <ErrorAlert title="Algo falló en esta pantalla"
      message="Tus datos guardados están a salvo. Si vuelve a pasar, recarga la página." onRetry={() => this.setState({ error: null })} />;
  }
}
