// Capturas reales del MVP para el deck (WebP en capturas/), con los datos de ejemplo de `make demo-seed`.
// Uso (con `make dev` y `make demo-seed` corriendo):  node docs/demo/deck/capturas.cjs
// TORNEO y SALA: los ids de «Liga Demo» y «Clase 4°B» que imprime `make demo-seed` (por omisión 199 y 66).
// Crea una partida en vivo Tomás vs Valentina y la juega en pantalla para el recorrido del jugador (slide 6).
// Solo usa cuentas y datos ficticios.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const B = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
const OUT = path.join(__dirname, 'capturas');
const RAIZ = path.resolve(__dirname, '../../..');
const T = process.env.TORNEO ?? '199', SALA = process.env.SALA ?? '66';
const token = (quien) => execSync(`make -s token QUIEN=${quien}`, { cwd: RAIZ }).toString().trim();

async function api(tok, method, url, body) {
  const r = await fetch(B + url, { method, headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method} ${url}: ${r.status}`);
  return r.json();
}

/** Partida en vivo con una apertura italiana, para que el tablero tenga piezas movidas. */
async function partidaEnVivo() {
  const tomas = token('jugador'), valentina = token('jugadora');
  const rival = (await api(valentina, 'GET', '/api/users/me')).profile.id;
  const g = await api(tomas, 'POST', '/api/games', { opponentId: rival, minutes: 10, incrementSeconds: 5, color: 'WHITE', rated: true });
  await api(valentina, 'POST', `/api/games/${g.id}/accept`);
  const jugadas = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d4', 'e5d4'];
  for (const [i, uci] of jugadas.entries()) await api(i % 2 ? valentina : tomas, 'POST', `/api/games/${g.id}/moves`, { uci });
  return g.id;
}

const webp = (conv, png) => conv.evaluate(async (b64) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
  return c.toDataURL('image/webp', 0.84);
}, png.toString('base64'));

(async () => {
  const juego = await partidaEnVivo();
  const b = await chromium.launch({ executablePath: process.env.EXE || undefined });
  const conv = await (await b.newContext()).newPage();
  const guardar = async (nombre, page) => {
    const uri = await webp(conv, await page.screenshot());
    fs.writeFileSync(path.join(OUT, `${nombre}.webp`), Buffer.from(uri.split(',')[1], 'base64'));
    console.log('✓', nombre);
  };
  // Organizadora (escritorio 1280×720): las cajas del cursor en deck.fuente.html están medidas con este tamaño.
  const o = await (await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.25 })).newPage();
  await o.goto(B + '/'); await o.getByRole('button', { name: 'Probar como organizadora' }).click();
  await o.getByText('Club Demo Andino').first().waitFor({ timeout: 30000 });
  for (const [n, u] of [['o-torneo', `/club/torneos/${T}`], ['o-monitor', `/torneos/${T}/pantalla`], ['o-partida', `/torneos/${T}/partidas/1/1`],
    ['o-sala', `/club/salas/${SALA}`], ['o-pizarra', `/club/salas/${SALA}/pizarra?modo=proyector`]]) {
    await o.goto(B + u); await o.waitForTimeout(2500); await guardar(n, o);
  }
  // Jugador (celular 390×844): recorrido que el deck reproduce solo (slide 6). Cada paso = captura + dónde se tocó
  // (medido en la pantalla anterior, en % del alto y ancho) + globo. Se guarda en capturas/recorrido-jugador.json.
  const cel = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const recorrido = [];
  const punto = async (loc) => {
    const r = await loc.boundingBox();
    return [+(100 * (r.x + r.width / 2) / 390).toFixed(1), +(100 * (r.y + r.height / 2) / 844).toFixed(1)];
  };
  /** Toca `loc` (si hay), espera a que la app responda y guarda la captura como paso del recorrido. */
  const paso = async (page, nombre, step, cap, { loc, despues, wait = 2600 } = {}) => {
    const tap = loc ? await punto(loc) : null;
    if (loc) await loc.click();
    if (despues) await despues();
    await page.waitForTimeout(700);
    await guardar(nombre, page);
    recorrido.push({ shot: nombre, step, tap, cap, wait });
  };
  const j = await (await b.newContext(cel)).newPage();
  await j.goto(B + '/'); await j.getByRole('button', { name: 'Entrar como jugador' }).click();
  // La página de ingreso limpia los campos al terminar de cargar: se escribe después, no antes
  await j.waitForLoadState('networkidle');
  await j.getByLabel('Nombre').fill('Tomás'); await j.getByLabel('Apellido').fill('Conectado');
  await j.getByRole('button', { name: 'Entrar' }).click(); await j.getByText(/Hola, Tomás/).waitFor({ timeout: 30000 });
  await j.waitForTimeout(1500);
  await paso(j, 'j-inicio', 1, 'Su ficha, la Federación y sus cuentas, en el celular.');
  const pestaña = (nombre) => j.getByRole('navigation', { name: 'Accesos rápidos' }).getByRole('button', { name: nombre });
  const casilla = (sq) => j.getByRole('button', { name: new RegExp(`^${sq},`) });
  const turno = () => j.getByText('Tu turno').waitFor({ timeout: 20000 });
  // La pestaña lleva a la lista; para la captura se abre directo la partida en vivo con Valentina
  await paso(j, 'j-partida-1', 2, 'Partida en vivo con Valentina: rápida 10+5, con reloj.',
    { loc: pestaña(/Partidas/), despues: async () => { await j.goto(`${B}/app/partidas/${juego}`); await turno(); } });
  await paso(j, 'j-partida-2', 2, 'Toca su peón…', { loc: casilla('c3'), wait: 1600 });
  await paso(j, 'j-partida-3', 2, '…y la casilla: la jugada se ve al instante y corre el reloj de Valentina.', { loc: casilla('d4'), wait: 3000 });
  const valentina = token('jugadora');
  await paso(j, 'j-partida-4', 2, 'Valentina responde desde su celular: ¡jaque! Llega en menos de 0,1 s.',
    { despues: async () => { await api(valentina, 'POST', `/api/games/${juego}/moves`, { uci: 'c5b4' }); await turno(); }, wait: 3000 });
  await paso(j, 'j-partida-5', 2, 'Tomás se defiende con el alfil…', { loc: casilla('c1'), wait: 1600 });
  await paso(j, 'j-partida-6', 2, '…y la partida sigue, jugada a jugada, en tiempo real.', { loc: casilla('d2'), wait: 2800 });
  await paso(j, 'j-ratings', 3, 'Todos sus ratings juntos: ChessQuery, Lichess y Chess.com, por ritmo.', {
    loc: pestaña(/Inicio/),
    despues: async () => {
      await j.getByRole('button', { name: 'Actualizar ratings' }).click(); await j.waitForTimeout(3000);
      await j.getByText('Mis ratings').scrollIntoViewIfNeeded(); await j.evaluate(() => window.scrollBy(0, 120));
    },
    wait: 3200,
  });
  // Apoderado: vista pública del torneo, sin cuenta
  const a = await (await b.newContext(cel)).newPage();
  await a.goto(`${B}/torneos/${T}`); await a.waitForTimeout(1500); await a.getByPlaceholder('Nombre').fill('Agustín'); await a.waitForTimeout(1200);
  await a.getByRole('button', { name: /Seguir a Agustín/ }).click(); await a.waitForTimeout(2000);
  await guardar('j-apoderado', a);
  recorrido.push({ shot: 'j-apoderado', step: 4, tap: null, cap: 'El apoderado sigue a su hijo en el torneo: mesa, rival y resultado, sin cuenta.', wait: 3400 });
  fs.writeFileSync(path.join(OUT, 'recorrido-jugador.json'), JSON.stringify(recorrido, null, 1) + '\n');
  console.log('✓ recorrido-jugador.json:', recorrido.length, 'pasos');
  await b.close();
  console.log('Listo. Arma el deck con: python3 docs/demo/deck/armar.py');
})().catch((e) => { console.error(e); process.exit(1); });
