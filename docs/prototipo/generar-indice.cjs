/* Genera docs/prototipo/indice-vistas.html y su PDF a partir del registro de vistas del prototipo
   (docs/prototipo/prototipos). Así el índice y el prototipo no se desalinean.
   Uso: node docs/prototipo/generar-indice.cjs  (usa playwright-core del node_modules de la raíz). */
const path = require('path');
const fs = require('fs');
const { chromium } = require(path.join(__dirname, '../../node_modules/playwright-core'));

const PROTOTIPO = 'https://claude.ai/artifact/NnZaJJCfXE3TvVfW92WWqU';
// Las 38 vistas que ya estaban en el índice de octubre de 2026
const EN_V1 = new Set(['v1-1', 'v1-2', 'v1-5', 'v1-6', 'v1-7', 'v2-1', 'v2-2', 'v2-3', 'v2-4', 'v2-5', 'v2-6', 'v3-1', 'v3-2', 'v3-3', 'v3-4', 'v3-5', 'v3-6', 'v3-7',
  'v4-1', 'v4-2', 'v4-3', 'v4-4', 'v4-5', 'v5-1', 'v5-2', 'v5-4', 'v5-5', 'v5-6', 'v6-1', 'v6-2', 'v6-3', 'v6-4', 'v6-5', 'v7-1', 'v7-2', 'v7-4', 'v7-6', 'v7-7']);
const FLUJOS = {
  1: ['Acceso y bienvenida', 'IdP · users', 'users'], 2: ['Perfil, jugadores y ranking', 'users', 'users'], 3: ['Partidas 1 vs 1', 'game', 'game'],
  4: ['Club y roster', 'users', 'users'], 5: ['Torneo: organizador', 'tournament · OCR', 'tour'], 6: ['Torneo: jugador y público', 'tournament · ETL', 'tour'],
  7: ['Salas y aula', 'game', 'game'], 8: ['Avisos y cuenta', 'users · notifications', 'users'], 9: ['Sistema', 'transversal', 'sys'],
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function html(views) {
  const marca = (v) => (v.estado === 'backend' ? '<i class="st b">backend listo</i>' : v.estado === 'nueva' ? '<i class="st n">nueva</i>' : !EN_V1.has(v.id) ? '<i class="st d">sin documentar</i>' : '');
  const cuenta = { doc: views.filter((v) => EN_V1.has(v.id)).length, sinDoc: views.filter((v) => v.estado === 'existe' && !EN_V1.has(v.id)).length,
    backend: views.filter((v) => v.estado === 'backend').length, nueva: views.filter((v) => v.estado === 'nueva').length };
  const cards = Object.entries(FLUJOS).map(([f, [t, svc, cls]]) => {
    const vs = views.filter((v) => v.flujo === +f).sort((a, b) => +a.n.split('.')[1] - +b.n.split('.')[1]);
    return `<section class="card"><header><span class="num">${String(f).padStart(2, '0')}</span><span class="svc ${cls}">${svc}</span></header><h2>${t}</h2><ul>${vs.map((v) =>
      `<li><a href="${PROTOTIPO}#a-${v.id}">${v.n} ${esc(v.t)}</a> <code>${esc(v.ruta)}</code> ${marca(v)}</li>`).join('')}</ul></section>`;
  }).join('');
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ChessQuery Índice de vistas</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
<style>
:root { --bg: #fff; --fg: #1d1d1b; --mute: #55554f; --line: #dcdcd6; --users: #2152c4; --game: #1f7a4f; --tour: #b4570f; --etl: #7a3fb0; --sys: #55554f; --soft: #f3f3f0; }
* { box-sizing: border-box; } body { margin: 0; background: var(--bg); color: var(--fg); font: 13px/1.45 "IBM Plex Sans", system-ui, sans-serif; }
.wrap { width: 1200px; margin: 0 auto; padding: 48px 48px 40px; }
.top { display: grid; grid-template-columns: 1fr 470px; gap: 32px; align-items: start; margin-bottom: 28px; }
.eyebrow { font: 500 11px "IBM Plex Mono", monospace; letter-spacing: .1em; text-transform: uppercase; color: var(--mute); }
h1 { font-size: 38px; margin: 10px 0 10px; letter-spacing: -.01em; }
.lead { color: var(--mute); font-size: 14px; max-width: 64ch; margin: 0; }
.box { border: 1px solid var(--line); border-radius: 8px; padding: 14px 16px; display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; font-size: 11.5px; }
.box .eyebrow { grid-column: 1 / -1; }
.users { color: var(--users); } .game { color: var(--game); } .tour { color: var(--tour); } .etl { color: var(--etl); } .sys { color: var(--sys); }
.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.card { border: 1px solid var(--line); border-radius: 8px; padding: 16px 18px; }
.card header { display: flex; justify-content: space-between; font: 500 11px "IBM Plex Mono", monospace; color: var(--mute); }
.card .svc { font: 600 11px "IBM Plex Sans", sans-serif; }
.card h2 { font-size: 17px; margin: 8px 0 10px; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
li { font-size: 12.5px; }
a { color: var(--users); text-decoration: underline; text-underline-offset: 2px; }
code { font: 11px "IBM Plex Mono", monospace; color: var(--mute); }
.st { font: 600 9.5px "IBM Plex Sans", sans-serif; font-style: normal; padding: 1px 6px; border-radius: 9px; white-space: nowrap; }
.st.d { background: #e8eefb; color: var(--users); } .st.b { background: #fdf0e3; color: var(--tour); } .st.n { background: #e6f4ec; color: var(--game); }
.card.dark { background: var(--soft); border-color: #b9b9b2; }
.card.dark p { margin: 0 0 8px; font-size: 12px; } .card.dark strong { display: block; font-size: 12px; }
.foot { margin-top: 22px; color: var(--mute); font-size: 11.5px; display: flex; justify-content: space-between; gap: 20px; }
@page { margin: 0; }
</style></head><body><div class="wrap">
<div class="top"><div><div class="eyebrow">ChessQuery v3 · Documentación de vistas · v2 · noviembre 2026</div><h1>Índice de vistas</h1>
<p class="lead">Las vistas de la web (apps/web) en 9 flujos, con su ruta y el servicio que la atiende. Cada enlace abre esa vista en el prototipo navegable (dirección A; cambia a B en la barra del prototipo). Respecto de octubre: ${cuenta.doc} vistas documentadas, ${cuenta.sinDoc} que ya existían sin documentar, ${cuenta.backend} con el backend listo y sin pantalla, y ${cuenta.nueva} nuevas.</p></div>
<div class="box"><span class="eyebrow">Servicios</span><span><b class="users">users</b> :8081 · perfil, club, amigos, ranking, privacidad</span><span><b class="tour">tournament</b> :8082 · torneos, pantalla, planillas</span>
<span><b class="game">game</b> :8083 · partidas, desafíos, salas y pizarra</span><span><b class="etl">ETL</b> · Lambdas FIDE, Federación, Lichess, Chess.com</span>
<span><b>IdP</b> · Cognito con Google; taller: IdP simulado</span><span><b class="tour">OCR</b> · planillas con Claude (ADR-0003)</span>
<span><b>SNS + SQS</b> · eventos chess-events</span><span><b class="users">notifications</b> · consumidor nuevo para los avisos</span></div></div>
<div class="grid">${cards}
<section class="card dark"><div class="eyebrow">Rutas y roles</div><h2>Quién ve qué</h2>
<p><strong>Público, sin sesión</strong>/ · /ranking · /jugadores/:id · /torneos · /torneos/:id · /torneos/:id/pantalla · /torneos/:id/partidas/:r/:b</p>
<p><strong>Jugador</strong>/app/** (menú lateral en A, pestañas en B)</p>
<p><strong>Organizador</strong>/club/** · crear el club te hace organizador; sin club, /club muestra 9.4</p>
<p><strong>Taller</strong>Solo nombre y apellido, en la red local; ve salas, partidas y avisos</p>
<p><strong>Identidad</strong>Siempre del token del IdP, nunca del body ni de la URL. Menores con el apellido abreviado en toda vista de terceros.</p></section>
<section class="card dark"><div class="eyebrow">Leyenda</div><h2>Estado de cada vista</h2>
<p>Sin marca: existe en la web y ya estaba en el índice de octubre.</p>
<p><i class="st d">sin documentar</i> existe en la web, faltaba en el índice.</p>
<p><i class="st b">backend listo</i> la API existe (users, tournament) y la web no la muestra.</p>
<p><i class="st n">nueva</i> no existe; la propone el prototipo.</p>
<p>«(estado)» en la ruta: no es una página aparte, es un estado de la misma ruta.</p></section>
<section class="card dark"><div class="eyebrow">Fuera de alcance</div><h2>No incluido</h2>
<p>Panel de administración (ingestas FIDE/Federación y lista de supresión): no hay rol de administrador en v3.</p>
<p>Pago real del plan PRO: el prototipo lo simula; requiere decidir pasarela y el evento subscription.changed.</p></section>
</div>
<div class="foot"><span>Generado desde el registro del prototipo · docs/prototipo/generar-indice.cjs</span><span>Prototipo: ${PROTOTIPO} (privado; se comparte desde su menú)</span></div>
</div></body></html>`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + path.join(__dirname, 'prototipos/index.html'));
  await page.waitForFunction(() => window.CQ && window.CQ.views.length > 0);
  const views = await page.evaluate(() => window.CQ.views.map(({ id, n, flujo, t, ruta, estado }) => ({ id, n, flujo, t, ruta, estado })));
  const salida = path.join(__dirname, 'indice-vistas.html');
  fs.writeFileSync(salida, html(views));
  const doc = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  await doc.goto('file://' + salida);
  await doc.waitForTimeout(400);
  const alto = await doc.evaluate(() => document.querySelector('.wrap').scrollHeight);
  await doc.pdf({ path: path.join(__dirname, 'indice-vistas.pdf'), width: '1200px', height: `${alto + 2}px`, printBackground: true });
  console.log(`${views.length} vistas · ${salida} y el PDF`);
  await browser.close();
})();
