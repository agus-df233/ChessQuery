import { ReactNode, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from 'react-oidc-context';
import { Icon, Shell, prefersReducedMotion, type IconName, type ShellNavItem, type ShellUser } from '@chessquery/ui-lib';
import type { Me } from '../api/types';
import { useMe } from '../api/hooks';
import { signOut } from '../auth/provider';
import { useConfirm } from './useConfirm';
import { ErrorBoundary } from './ErrorBoundary';

type MenuEntry = [id: string, label: string, href: string, icon: IconName];

/** Un ícono por sección, el mismo en el menú y en las pestañas. Las piezas quedan solo donde hay ajedrez. */
const PLAYER_MENU: MenuEntry[] = [
  ['inicio', 'Inicio', '/app', 'house'],
  ['partidas', 'Partidas', '/app/partidas', 'checkerboard'],
  ['torneos', 'Torneos', '/app/torneos', 'trophy'],
  ['salas', 'Salas', '/app/salas', 'chalkboard-teacher'],
  ['analisis', 'Análisis', '/app/analisis', 'strategy'],
  ['jugadores', 'Jugadores', '/app/jugadores', 'magnifying-glass'],
  ['ranking', 'Ranking', '/app/ranking', 'ranking'],
  ['amigos', 'Amigos', '/app/amigos', 'users'],
  ['perfil', 'Mi perfil', '/app/perfil', 'user-circle'],
];

/** Pestañas inferiores del jugador en el celular (dirección «Bolsillo»): lo más usado, a un toque. */
const PLAYER_TABS: MenuEntry[] = [
  ['inicio', 'Inicio', '/app', 'house'],
  ['partidas', 'Partidas', '/app/partidas', 'checkerboard'],
  ['torneos', 'Torneos', '/app/torneos', 'trophy'],
  ['salas', 'Salas', '/app/salas', 'chalkboard-teacher'],
  ['perfil', 'Perfil', '/app/perfil', 'user-circle'],
];

const ORGANIZER_MENU: MenuEntry[] = [
  ['club', 'Mi club', '/club', 'shield-chevron'],
  ['club-torneos', 'Torneos del club', '/club/torneos', 'trophy'],
  ['club-salas', 'Salas de juego', '/club/salas', 'chalkboard-teacher'],
];

/** El modo sale de la ruta: todo lo que vive bajo /club es del organizador. */
export const organizerMode = (pathname: string) => pathname === '/club' || pathname.startsWith('/club/');

/** Menú según el modo; quien aún no tiene club ve «Crear mi club» al final del menú del jugador. */
export const menuFor = (organizer: boolean, inOrganizerMode: boolean): MenuEntry[] => {
  if (organizer && inOrganizerMode) return ORGANIZER_MENU;
  return organizer ? PLAYER_MENU : [...PLAYER_MENU, ['club', 'Crear mi club', '/club', 'shield-chevron']];
};

/** Jugador | Organizador: enlaces reales (navegables con teclado), el activo con aria-current. */
const ModeSwitch = ({ organizerActive }: { organizerActive: boolean }) => (
  <div className="mode-switch" role="group" aria-label="Modo">
    <Link to="/app" aria-current={organizerActive ? undefined : 'page'}>Jugador</Link>
    <Link to="/club" aria-current={organizerActive ? 'page' : undefined}>Organizador</Link>
  </div>
);

/** Las raíces de cada modo (/app, /club) solo se marcan en su ruta exacta; el resto también en sus subrutas. */
const ROOTS = ['/app', '/club'];
export const isActive = (pathname: string, href: string) =>
  pathname === href || (!ROOTS.includes(href) && pathname.startsWith(`${href}/`));

/** Datos del usuario para el pie del menú (sin perfil cargado todavía, no se muestra). */
const shellUser = (me: Me | undefined): ShellUser | undefined => {
  const p = me?.profile;
  if (!p) return undefined;
  return { name: p.displayName ?? `${p.firstName} ${p.lastName}`, email: p.email ?? undefined, role: me.organizer ? 'Organizador' : 'Jugador' };
};

/**
 * Entrada de cada pantalla: un fundido con una subida de 4 px al cambiar de ruta (Web Animations API, sin desmontar la
 * página ni volver a pedir datos). Con «reducir movimiento» no se anima.
 */
const usePageEnter = (pathname: string) => {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; } // la primera carga ya tiene su propio esqueleto
    if (prefersReducedMotion() || typeof ref.current?.animate !== 'function') return;
    ref.current.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
      { duration: 180, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
  }, [pathname]);
  return ref;
};

/**
 * Marco de navegación de la app autenticada. Una sola app con dos modos: jugador (/app) y organizador (/club). Quien
 * tiene club cambia de modo con el selector de arriba; quien no, ve «Crear mi club» (crearlo es lo que lo hace
 * organizador).
 */
export const Layout = ({ children }: { children: ReactNode }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const auth = useAuth();
  const me = useMe();
  const organizer = !!me.data?.organizer;
  const inOrganizerMode = organizerMode(pathname);
  const page = usePageEnter(pathname);

  const { ask, dialog } = useConfirm();
  const logout = async () => {
    if (await ask({ title: '¿Cerrar sesión?', message: 'Para volver a entrar usarás tu cuenta de Google.', confirmLabel: 'Cerrar sesión' })) {
      void signOut(auth);
    }
  };
  const toItem = ([id, label, href, icon]: MenuEntry): ShellNavItem =>
    ({ id, label, icon: <Icon name={icon} />, href, active: isActive(pathname, href), onClick: () => navigate(href) });
  const items = menuFor(organizer, inOrganizerMode).map(toItem);
  // El organizador trabaja en «Consola» (menú lateral); el jugador además tiene pestañas abajo en el celular
  const tabs = inOrganizerMode ? undefined : PLAYER_TABS.map(toItem);
  return (
    <Shell subtitle={inOrganizerMode ? 'Organizador' : 'Jugador'} items={items} tabs={tabs} user={shellUser(me.data)}
           switcher={organizer ? <ModeSwitch organizerActive={inOrganizerMode} /> : undefined}
           onLogout={() => void logout()}>
      <div ref={page} className="cq-page-enter"><ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary></div>
      {dialog}
    </Shell>
  );
};
