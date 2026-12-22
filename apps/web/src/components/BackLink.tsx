import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, Isotipo } from '@chessquery/ui-lib';

/** Enlace para volver a la pantalla de la que esta depende, siempre arriba y alineado con el título. */
export const BackLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <p className="cq-back"><Link to={to}><Icon name="arrow-left" /> {children}</Link></p>
);

/** La marca en las páginas públicas; lleva a la portada. */
export const BrandLink = () => <Link to="/" className="cq-landing-logo"><Isotipo size={26} /> chessquery</Link>;
