import { FormEvent, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from 'react-oidc-context';
import { Button, Card, Icon, Isotipo } from '@chessquery/ui-lib';
import { googleSignin, isCognito, isTaller } from '../auth/provider';
import { interestApi, type InterestKind } from '../api/interest';
import { isApiError } from '../api/client';
import { ChessPiece } from '../components/chess/ChessPiece';

/**
 * Directo a Google, sin pasar por la pantalla del IdP: `domain_hint=google` en Entra External ID ("issuer
 * acceleration") o `identity_provider=Google` en Cognito. Sin hint, Entra ofrece además el correo con código; en
 * Cognito el login es solo con Google.
 */

/** Error devuelto por el IdP (p. ej. el usuario canceló en Google) en palabras simples. */
const loginErrorMessage = (error: Error | undefined): string | null => {
  if (!error) return null;
  return /access_denied|cancel/i.test(error.message)
    ? 'Cancelaste el inicio de sesión. Puedes intentarlo de nuevo cuando quieras.'
    : 'No pudimos iniciar tu sesión. Intenta de nuevo en unos segundos.';
};

interface RoleAccess { key: string; title: string; points: string[]; cta: string; to: string }

/** Los dos caminos de entrada. Ambos usan el mismo login; cambia adónde vuelve la persona (state → returnTo). */
const ROLES: RoleAccess[] = [
  {
    key: 'jugador', title: 'Juega y sigue tu progreso', to: '/app', cta: 'Entrar como jugador',
    points: ['Partidas 1 vs 1 con reloj y ELO por ritmo', 'Tus ratings de la Federación, FIDE, Lichess y Chess.com juntos',
      'Desafía a un amigo con un enlace o un QR'],
  },
  {
    key: 'organizador', title: 'Tu club y tus torneos, sin papel', to: '/club',
    cta: 'Entrar como organizador',
    points: ['Roster por CSV e inscripciones con cupo y aprobación', 'Acreditación con QR, rondas y TRF para homologar',
      'Pantalla en vivo para la sala y salas de clase'],
  },
];

/** A quién le sirve ChessQuery (docs/marca/plataforma-de-marca.md), con una captura real de la app (datos ficticios). */
const SEGMENTS = [
  { key: 'clubes', shot: 'club', alt: 'Pantalla de la sala con las mesas y los resultados de la ronda', title: 'Clubes', text: 'Organiza un torneo completo desde el celular: inscripción, rondas, resultados y la tabla en la TV de la sala, sin papel.' },
  { key: 'colegios', shot: 'colegio', alt: 'Pizarra del profesor en el proyector con una posición para la clase', title: 'Colegios y liceos', text: 'Un taller extraprogramático que engancha: cada alumno juega desde su celular y el profe muestra la jugada en el proyector. Sin costo para el colegio.' },
  { key: 'jugadores', shot: 'jugador', alt: 'Partida de un torneo para repasar jugada por jugada', title: 'Jugadores y apoderados', text: 'Juega en vivo, sigue tu progreso por ritmo y sigue a tu hijo en el torneo sin crear una cuenta.' },
];

/** Cuentas de ejemplo de `make demo-seed`: el IdP simulado entra directo con este login_hint (infra/mock-oidc). */
const DEMO = [
  { key: 'organizadora', hint: 'profe-demo', to: '/club', label: 'Probar como organizadora', text: 'Un club con roster, un torneo en juego, la pantalla de la sala y una clase con pizarra.' },
  { key: 'jugador', hint: 'valentina-nueva', to: '/app', label: 'Probar como jugador', text: 'Una jugadora recién llegada: bienvenida, desafíos, partidas en vivo y su perfil.' },
];

/** Posición de ejemplo para el tablero de la portada (la del lienzo de diseño), con la última jugada Cf3-d4. */
const HERO_FEN = '2r2rk1/pp2qppp/2n1bn2/3p4/3N4/4B1P1/PP2PPBP/2RQ1RK1';
const HERO_LAST = new Set(['d4', 'f3']);

const heroSquares = () => HERO_FEN.split('/').flatMap((row, r) => {
  const cells: { sq: string; piece?: string }[] = [];
  for (const ch of row) {
    if (/\d/.test(ch)) { for (let i = 0; i < Number(ch); i += 1) cells.push({ sq: '' }); continue; }
    cells.push({ sq: '', piece: ch });
  }
  return cells.map((c, f) => ({ ...c, sq: `${'abcdefgh'[f]}${8 - r}`, dark: (r + f) % 2 === 1 }));
});

/** Tablero decorativo de la portada: el mismo diseño que los tableros de la app (damero en-croissant y piezas celtic). */
const HeroBoard = () => (
  <figure className="cq-hero-figure">
    <div className="cq-hero-board" role="img" aria-label="Tablero con una partida en juego; la última jugada está marcada en verde">
      {heroSquares().map((c) => (
        <span key={c.sq} className={`cq-hero-sq ${c.dark ? 'cq-sq-dark' : 'cq-sq-light'} ${HERO_LAST.has(c.sq) ? 'cq-sq-last' : ''}`}>
          <ChessPiece piece={c.piece} />
        </span>
      ))}
    </div>
    <figcaption className="cq-hero-chip"><strong>Mesa 4</strong> · 1-0 · la tabla ya está al día</figcaption>
  </figure>
);

const RoleCard = ({ role, onEnter, loading, taller }: { role: RoleAccess; onEnter: () => void; loading: boolean; taller: boolean }) => (
  <article aria-labelledby={`rol-${role.key}`}>
    <Card className="cq-role-card">
      <h3 id={`rol-${role.key}`}>{role.title}</h3>
      <ul>{role.points.map((point) => <li key={point}>{point}</li>)}</ul>
      <Button size="lg" fullWidth variant={role.to === '/app' ? 'primary' : 'secondary'} onClick={onEnter} loading={loading}>{taller ? role.cta : `${role.cta} con Google`}</Button>
    </Card>
  </article>
);

/** «Probar sin compromiso»: solo con el IdP simulado (local o red local), con las cuentas de ejemplo de la semilla. */
const TryDemo = ({ onTry, loading }: { onTry: (hint: string, to: string) => void; loading: boolean }) => (
  <div className="cq-try-grid">
    {DEMO.map((d) => (
      <Card key={d.key} className="cq-try-card">
        <p>{d.text}</p>
        <Button size="lg" fullWidth variant={d.to === '/club' ? 'primary' : 'secondary'} onClick={() => onTry(d.hint, d.to)} loading={loading}>{d.label}</Button>
      </Card>
    ))}
  </div>
);

const KINDS: { value: InterestKind; label: string; orgLabel: string }[] = [
  { value: 'CLUB', label: 'Un club', orgLabel: 'Nombre del club' },
  { value: 'SCHOOL', label: 'Un colegio o liceo', orgLabel: 'Nombre del colegio o liceo' },
  { value: 'PLAYER', label: 'Soy jugador o jugadora', orgLabel: 'Tu nombre' },
];

type FormState = { kind: InterestKind; organizationName: string; commune: string; email: string; consent: boolean; website: string };
const EMPTY: FormState = { kind: 'CLUB', organizationName: '', commune: '', email: '', consent: false, website: '' };

/** Lo que falta para enviar, en palabras simples (null si está todo). */
const missingField = (f: FormState): string | null => {
  if (!f.organizationName.trim()) return 'Escribe el nombre para saber a quién contactar.';
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return 'Revisa el correo: parece incompleto.';
  if (!f.consent) return 'Marca la casilla para que podamos escribirte.';
  return null;
};

/** Formulario de interés (HU-59): nombre, comuna y correo, con consentimiento explícito (Ley 21.719). */
const InterestForm = () => {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const orgLabel = KINDS.find((k) => k.value === form.kind)?.orgLabel ?? 'Nombre';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const missing = missingField(form);
    setError(missing);
    if (missing) return;
    setStatus('sending');
    try {
      await interestApi.register({ ...form, commune: form.commune.trim() || undefined, email: form.email.trim() });
      setStatus('done');
    } catch (err) {
      setStatus('idle');
      setError(isApiError(err) ? err.message : 'No pudimos guardar tus datos. Revisa tu conexión e inténtalo de nuevo.');
    }
  };

  if (status === 'done') {
    return <p className="cq-ok cq-interest-done" role="status">¡Gracias! Te escribiremos a {form.email.trim()} cuando tengamos novedades.</p>;
  }
  return (
    <form className="cq-form cq-interest-form" onSubmit={(e) => void submit(e)} noValidate>
      <label>¿Quién eres?
        <select value={form.kind} onChange={(e) => set('kind', e.target.value as InterestKind)}>
          {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
      </label>
      <label>{orgLabel}
        <input value={form.organizationName} maxLength={120} onChange={(e) => set('organizationName', e.target.value)} autoComplete="organization" />
      </label>
      <label>Comuna (opcional)
        <input value={form.commune} maxLength={80} onChange={(e) => set('commune', e.target.value)} autoComplete="address-level2" />
      </label>
      <label>Correo
        <input type="email" inputMode="email" value={form.email} maxLength={254} onChange={(e) => set('email', e.target.value)} autoComplete="email" />
      </label>
      <label className="cq-honeypot" aria-hidden="true">Sitio web
        <input tabIndex={-1} value={form.website} onChange={(e) => set('website', e.target.value)} autoComplete="off" />
      </label>
      <label className="cq-radio cq-consent">
        <input type="checkbox" checked={form.consent} onChange={(e) => set('consent', e.target.checked)} />
        Acepto que ChessQuery me escriba a este correo sobre el lanzamiento. No lo compartimos con nadie y puedo pedir que lo borren.
      </label>
      {error && <p role="alert" className="cq-error-text">{error}</p>}
      <div className="cq-actions">
        <Button type="submit" size="lg" loading={status === 'sending'}>Quiero que me contacten</Button>
      </div>
    </form>
  );
};

/** Portada pública: qué es ChessQuery, para quién, cómo probarlo y cómo entrar. El login lo hace el IdP. */
export const Landing = () => {
  const auth = useAuth();
  if (auth.isAuthenticated) return <Navigate to="/app" replace />;
  const error = loginErrorMessage(auth.error);
  const taller = isTaller();
  // En el taller no hay Google: el IdP local pide nombre y apellido
  const enter = (to: string) => void auth.signinRedirect(taller ? { state: to } : { ...googleSignin(), state: to });
  const tryDemo = (hint: string, to: string) => void auth.signinRedirect({ state: to, extraQueryParams: { login_hint: hint } });
  return (
    <div className="cq-landing">
      <header className="cq-landing-bar">
        <span className="cq-landing-logo"><Isotipo size={30} /> chessquery</span>
        <nav aria-label="Sin cuenta" className="cq-landing-public">
          <Link to="/ranking">Ranking de Chile</Link> <Link to="/torneos">Torneos y calendario</Link>
        </nav>
      </header>
      <main>
        <section className="cq-landing-hero" aria-labelledby="titulo">
          <div>
            <p className="cq-eyebrow">Plataforma chilena de ajedrez</p>
            <h1 id="titulo">El ajedrez de tu club, en un solo lugar.</h1>
            <p className="cq-landing-lead">Torneos, clases y partidas en vivo para clubes, colegios y jugadores de Chile. Desde el celular y en la pantalla de la sala.</p>
            {error && <p role="alert" className="cq-error-text">{error}</p>}
            <div className="cq-actions">
              <a className="btn btn-primary btn-lg" href="#probar">Probar sin compromiso</a>
              <a className="btn btn-secondary btn-lg" href="#interes">Quiero usarlo en mi club</a>
            </div>
            <p className="cq-hero-try"><Link to="/analisis">Mover piezas ahora, sin cuenta <Icon name="arrow-right" /></Link></p>
          </div>
          <HeroBoard />
        </section>

        <section className="cq-landing-section" aria-labelledby="para-quien">
          <h2 id="para-quien">Hecho para el día del torneo y para la sala de clases</h2>
          <div className="cq-segments">
            {SEGMENTS.map((s) => (
              <article key={s.key} className="cq-segment">
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
                <img src={`/portada/${s.shot}.webp`} alt={s.alt} width={1280} height={720} loading="lazy" decoding="async" />
              </article>
            ))}
          </div>
        </section>

        <section className="cq-landing-section" id="probar" aria-labelledby="titulo-probar">
          <h2 id="titulo-probar">Pruébalo sin registrarte</h2>
          {taller
            ? <><p className="cq-muted">Entras a una cuenta de ejemplo con datos ficticios. Nada de lo que hagas afecta a nadie.</p>
              <TryDemo onTry={tryDemo} loading={auth.isLoading} /></>
            : <p className="cq-muted">Entra con tu cuenta de Google: el jugador juega al tiro y el club se crea en un paso. Si prefieres verlo primero con datos de ejemplo, déjanos tu correo y te mostramos una demo.</p>}
        </section>

        <section className="cq-landing-section" aria-labelledby="titulo-entrar">
          <h2 id="titulo-entrar">Entra con tu cuenta</h2>
          <div className="cq-role-cards">
            {ROLES.map((role) => <RoleCard key={role.key} role={role} onEnter={() => enter(role.to)} loading={auth.isLoading} taller={taller} />)}
          </div>
          {!isCognito() && !taller && (
            <p className="cq-landing-alt">
              <Button variant="secondary" onClick={() => void auth.signinRedirect()} disabled={auth.isLoading}>Entrar con mi correo</Button>
            </p>
          )}
          <p className="cq-muted cq-landing-note">
            {taller
              ? 'Modo taller: entras solo con tu nombre y apellido, sin contraseña. Si ya tienes club, cambias de modo cuando quieras.'
              : 'ChessQuery no guarda contraseñas: tu identidad la verifica Google. Si ya tienes club, cambias de modo cuando quieras.'}
          </p>
        </section>

        <section className="cq-landing-section cq-interest" id="interes" aria-labelledby="titulo-interes">
          <div>
            <h2 id="titulo-interes">¿Quieres ChessQuery en tu club o colegio?</h2>
            <p className="cq-muted">Estamos sumando clubes y colegios para la primera temporada. Es gratis mientras probamos juntos.</p>
          </div>
          <InterestForm />
        </section>
      </main>
      <footer className="cq-landing-footer">
        <span>ChessQuery · hecho en Chile · cuidamos los datos según la Ley 21.719</span>
        <span><Link to="/ranking">Ranking</Link> · <Link to="/torneos">Torneos</Link> · <Link to="/analisis">Análisis</Link></span>
      </footer>
    </div>
  );
};
