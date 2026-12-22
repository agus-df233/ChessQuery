import { Link, useLocation } from 'react-router-dom';
import { useAuth } from 'react-oidc-context';

/** Enlace que no lleva a ninguna parte: se dice, y se ofrece una salida según haya sesión o no. */
export const NotFound = () => {
  const { isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  return (
    <div className="cq-page cq-not-found">
      <h1>No encontramos esta página</h1>
      <p>La dirección <code>{pathname}</code> no existe. Puede que el enlace esté incompleto o que lo hayan quitado.</p>
      <div className="cq-actions">
        <Link className="btn btn-primary" to={isAuthenticated ? '/app' : '/'}>{isAuthenticated ? 'Ir a mi inicio' : 'Ir a la portada'}</Link>
        <Link to={isAuthenticated ? '/app/torneos' : '/torneos'}>Ver torneos</Link>
      </div>
    </div>
  );
};

/** Fuera de la app (sin menú), la misma página con el respiro de las páginas públicas. */
export const PublicNotFound = () => <main className="cq-public"><NotFound /></main>;
