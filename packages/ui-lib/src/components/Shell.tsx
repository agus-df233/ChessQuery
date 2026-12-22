import { ReactNode, useCallback, useEffect, useState } from 'react';
import { cn } from '../utils/cn';
import { Icon } from './Icon';

export interface ShellNavItem {
  id: string;
  label: string;
  icon?: ReactNode;
  desc?: string;
  href?: string;
  active?: boolean;
  onClick?: () => void;
}

export interface ShellUser {
  name: string;
  role?: string;
  email?: string;
}

export interface ShellProps {
  brand?: ReactNode;
  subtitle?: string;
  items: ShellNavItem[];
  user?: ShellUser;
  onLogout?: () => void;
  /** Control para cambiar de modo (p. ej. Jugador | Organizador): va arriba del menú y en la barra móvil. */
  switcher?: ReactNode;
  /** Pestañas inferiores en el celular (dirección «Bolsillo», modo jugador). Sin ellas, solo el menú lateral. */
  tabs?: ShellNavItem[];
  children: ReactNode;
}

/** Isotipo de la marca: un tablero de 2 × 2 en un cuadrado redondeado (docs/marca/manual-de-marca.html). */
export const Isotipo = ({ size = 26 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false" style={{ flexShrink: 0 }}>
    <rect width="32" height="32" rx="9" fill="var(--cq-accent-soft)" />
    <path d="M16 0h7a9 9 0 0 1 9 9v7H16zM0 16h16v16H9a9 9 0 0 1-9-9z" fill="var(--cq-accent)" />
  </svg>
);

/** Logotipo: isotipo + «chessquery» en minúscula. */
const Logotipo = ({ brand, size = 26 }: { brand?: ReactNode; size?: number }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
    <Isotipo size={size} />
    <span className="cq-logotype" style={{ fontFamily: 'var(--font-head)', fontWeight: 700, fontSize: 20, letterSpacing: '-0.03em', lineHeight: 1 }}>
      {brand ?? 'chessquery'}
    </span>
  </div>
);

const BrandMark = ({ brand }: { brand?: ReactNode }) => <Logotipo brand={brand} size={24} />;

type Tema = 'light' | 'dark';
const TEMA_KEY = 'cq-tema';

/** Tema guardado en este navegador (claro por omisión: es el principal de la marca). */
export const temaGuardado = (): Tema => {
  try { return localStorage.getItem(TEMA_KEY) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }
};

/** Aplica el tema en <html data-theme>; theme.css define el oscuro con ese atributo. */
export const aplicarTema = (tema: Tema) => {
  document.documentElement.dataset.theme = tema;
  try { localStorage.setItem(TEMA_KEY, tema); } catch { /* sin almacenamiento: el tema dura la sesión */ }
};

const TemaToggle = () => {
  const [tema, setTema] = useState<Tema>(temaGuardado);
  const oscuro = tema === 'dark';
  return (
    <button type="button" className="btn btn-ghost" aria-pressed={oscuro}
            onClick={() => { const nuevo: Tema = oscuro ? 'light' : 'dark'; aplicarTema(nuevo); setTema(nuevo); }}
            style={{ width: '100%', justifyContent: 'center', fontSize: 14 }}>
      <Icon name={oscuro ? 'sun' : 'moon'} /> {oscuro ? 'Tema claro' : 'Tema oscuro'}
    </button>
  );
};

const GROTESK = 'var(--font-head)';

/** Cierra el menú lateral (móvil) con Escape mientras está abierto. */
const useCloseOnEscape = (open: boolean, close: () => void) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);
};

const SidebarBrand = ({ brand, subtitle }: { brand?: ReactNode; subtitle?: string }) => (
  <div style={{ padding: '20px 18px 16px', borderBottom: '1px solid var(--border)' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div>
        <Logotipo brand={brand} />
        {subtitle && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6, marginLeft: 36 }}>{subtitle}</div>}
      </div>
    </div>
  </div>
);

const NavButton = ({ item, onNavigate }: { item: ShellNavItem; onNavigate: () => void }) => (
  <button
    type="button"
    onClick={() => { item.onClick?.(); onNavigate(); }}
    className={cn('shell-nav-item', item.active && 'active')}
    aria-current={item.active ? 'page' : undefined}
    style={{
      display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 44, padding: '8px 10px', borderRadius: 'var(--r-sm)',
      border: 'none', cursor: 'pointer', marginBottom: 2, transition: 'background-color var(--motion-fast) ease, color var(--motion-fast) ease', textAlign: 'left',
      background: item.active ? 'var(--accent-dim)' : 'transparent',
      color: item.active ? 'var(--cq-accent-text)' : 'var(--text)',
    }}
  >
    {item.icon && <span aria-hidden="true" style={{ display: 'inline-flex', fontSize: 20, flexShrink: 0 }}>{item.icon}</span>}
    <div style={{ overflow: 'hidden', flex: 1 }}>
      <div style={{ fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: 15, lineHeight: 1.2 }}>{item.label}</div>
      {item.desc && (
        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 1 }}>{item.desc}</div>
      )}
    </div>
  </button>
);

const UserFooter = ({ user, onLogout }: { user: ShellUser; onLogout?: () => void }) => (
  <div style={{ padding: 12, borderTop: '1px solid var(--border)' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 9 }}>
      <div style={{
        width: 34, height: 34, borderRadius: '50%', flexShrink: 0, background: 'var(--accent-dim)',
        border: '2px solid var(--accent-outline)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: GROTESK, fontWeight: 700, fontSize: 13, color: 'var(--accent)',
      }}>
        {user.name.charAt(0).toUpperCase()}
      </div>
      <div style={{ overflow: 'hidden', flex: 1 }}>
        <div style={{ fontFamily: GROTESK, fontWeight: 600, fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {user.name}
        </div>
        {user.role && <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{user.role}</div>}
      </div>
    </div>
    <TemaToggle />
    {onLogout && (
      <button type="button" className="btn btn-ghost" onClick={onLogout}
              style={{ width: '100%', justifyContent: 'center', fontSize: 14 }}>
        <Icon name="sign-out" /> Cerrar sesión
      </button>
    )}
  </div>
);

export const Shell = ({ brand, subtitle, items, user, onLogout, switcher, tabs, children }: ShellProps) => {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useCloseOnEscape(open, close);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      {/* Topbar móvil con hamburguesa (oculta en desktop vía CSS) */}
      <header className="app-topbar">
        <button type="button" className="hamburger" aria-label="Abrir menú" aria-expanded={open} onClick={() => setOpen(true)}>
          <Icon name="list" size={22} />
        </button>
        <BrandMark brand={brand} />
        {switcher && <div className="app-topbar-switcher">{switcher}</div>}
      </header>

      {open && <div className="app-overlay" onClick={close} aria-hidden="true" />}

      <aside className={cn('sidebar', open && 'open')}>
        <SidebarBrand brand={brand} subtitle={subtitle} />
        {switcher && <div className="sidebar-switcher">{switcher}</div>}
        <nav aria-label="Navegación principal" style={{ flex: 1, padding: '10px' }}>
          {/* Al navegar se cierra el drawer (móvil). */}
          {items.map((item) => <NavButton key={item.id} item={item} onNavigate={close} />)}
        </nav>
        {user && <UserFooter user={user} onLogout={onLogout} />}
      </aside>

      <main id="contenido" tabIndex={-1} className={cn('main fade-up', tabs && 'main-with-tabs')}>{children}</main>

      {tabs && (
        <nav className="app-tabs" aria-label="Accesos rápidos">
          {tabs.map((tab) => (
            <button key={tab.id} type="button" className="app-tab" aria-current={tab.active ? 'page' : undefined}
                    onClick={() => { tab.onClick?.(); close(); }}>
              <span aria-hidden="true" className="app-tab-icon">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
};
