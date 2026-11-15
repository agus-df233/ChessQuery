/* Arranque: estado inicial de la demo, panel con todas las vistas, guion de comparación A/B y primer render. */
(function () {
  'use strict';
  const CQ = window.CQ, S = CQ.S, ui = CQ.ui, A = CQ.acts, esc = CQ.esc, T = CQ.T;

  // Partida en curso contra Sofía (ya con unas jugadas) y un desafío recibido de Matías.
  CQ.nuevaPartida('p2', '10+5', 'w');
  if (S.game.chess) ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6'].forEach((m) => { const r = S.game.chess.move(m); S.game.sans.push(r.san); S.game.last = [r.from, r.to]; });
  S.game.clocks = { w: 512000, b: 547000 };
  S.game.pendienteIn = true;
  const mm = T.miMesa(T.t1, 'p1');
  const n2 = S.avisos.find((a) => a.id === 'n2');
  if (mm && n2) n2.texto = `${T.t1.nombre} · juegas en la mesa ${mm.mesa} con ${mm.w === 'p1' ? 'blancas' : 'negras'}`;

  const FLUJOS = { 1: 'Acceso y bienvenida', 2: 'Perfil, jugadores y ranking', 3: 'Partidas 1 vs 1', 4: 'Club y roster', 5: 'Torneo: organizador', 6: 'Torneo: jugador y público', 7: 'Salas y aula', 8: 'Avisos y cuenta', 9: 'Sistema' };
  const ESTADO = { existe: ['existe', ''], backend: ['backend listo', 'warn'], nueva: ['nueva', 'info'] };
  CQ.FLUJOS = FLUJOS;

  A.panelVistas = () => CQ.open({ kind: 'side', title: `Vistas del prototipo (${CQ.views.length})`, body: () => `<div class="vlist">${Object.entries(FLUJOS).map(([f, nombre]) => {
    const vs = CQ.views.filter((v) => v.flujo === +f).sort((a, b) => parseFloat(a.n.split('.')[1]) - parseFloat(b.n.split('.')[1]));
    return `<div><h4><span>${String(f).padStart(2, '0')} · ${nombre}</span></h4><ul>${vs.map((v) => `<li><button data-act="saltar" data-arg="${v.id}" ${S.view === v.id ? 'aria-current="true"' : ''}><span class="vn">${v.n}</span><span>${esc(v.t)} ${v.estado !== 'existe' ? ui.badge(ESTADO[v.estado][0], ESTADO[v.estado][1]) : ''}</span><span class="vr">${esc(v.ruta)}</span></button></li>`).join('')}</ul></div>`;
  }).join('')}<p class="small dim">«backend listo»: la API existe y la web no la muestra · «nueva»: vista que no existe todavía.</p></div>` });

  A.saltar = (id) => {
    const v = CQ.byId[id]; if (!v) return;
    if (v.acceso === 'org' && S.rol !== 'organizador') S.rol = 'organizador';
    else if (v.acceso === 'auth' && S.rol === 'publico') S.rol = 'jugador';
    if (id === 'v1-5') S.ui.wz = '1';
    if (CQ.alSaltar && CQ.alSaltar[id]) CQ.alSaltar[id]();
    CQ.store.set('rol', S.rol); S.overlay = null;
    CQ.go(id, id === 'v1-4' ? { next: 'v1-6' } : {});
  };

  const RECORRIDOS = [
    ['Jugador nuevo', 'Entra con Google, completa la bienvenida, desafía y ve subir su ELO.', ['v1-1', 'v1-2', 'v1-5', 'v1-6', 'v2-2', 'v3-2', 'v3-4', 'v3-5']],
    ['Organizadora prepara el torneo', 'Roster por CSV, invitación, torneo nuevo, inscripciones, credenciales y acreditación.', ['v4-2', 'v4-3', 'v4-4', 'v5-1', 'v5-2', 'v5-4', 'v5-5']],
    ['Torneo en juego', 'Cargar resultados mesa a mesa, generar la ronda, ver la pantalla y lo que ve el apoderado.', ['v5-6', 'v6-5', 'v6-4', 'v6-2']],
    ['Planilla con OCR', 'Foto de la planilla, jugadas dudosas, publicación y vista pública.', ['v5-6', 'v5-7', 'v5-8', 'v5-9', 'v6-6']],
    ['Clase en el colegio', 'Sala con código, tableros en vivo, pizarra en el proyector y el alumno en la antesala.', ['v7-1', 'v7-2', 'v7-3', 'v7-5', 'v1-3', 'v7-6', 'v7-7']],
    ['Avisos, cuenta y sistema', 'Eventos que llegan, centro de avisos, preferencias, privacidad, 404 y sin conexión.', ['v8-1', 'v8-2', 'v8-3', 'v8-4', 'v8-5', 'v9-1', 'v9-3']],
  ];
  const CRITERIOS = ['Encuentro lo que tengo que hacer hoy sin buscar', 'Las tareas frecuentes toman pocos toques (desafiar, cargar un resultado, entrar a una sala)', 'Se usa bien con una mano, de pie, en el celular', 'Me entero cuando algo cambia (avisos, en vivo, reconexión)', 'Quien organiza no se pierde entre jugar y administrar el club'];
  const chk = CQ.store.get('check', {});
  A.panelGuion = () => CQ.open({ kind: 'side', title: 'Guion de comparación', body: () => `<div class="stack lg">
    <p class="small muted">Recorre cada guion en la dirección A y en la B (cámbiala en la barra de arriba), en Web y en Móvil. Marca lo que se cumple; queda guardado en este navegador.</p>
    ${RECORRIDOS.map(([t, d, pasos], i) => `<div class="stack" style="gap:6px"><strong>${i + 1}. ${t}</strong><span class="small muted">${d}</span><div class="row" style="gap:6px">${pasos.map((id) => `<button class="chip" style="min-height:32px;padding:2px 10px" data-act="saltar" data-arg="${id}">${CQ.byId[id].n}</button>`).join('<span aria-hidden="true" class="dim">→</span>')}</div></div>`).join('')}
    <div class="divider"></div><strong>Checklist</strong>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Criterio</th><th class="r">A</th><th class="r">B</th></tr></thead><tbody>${CRITERIOS.map((c, i) => `<tr><td class="small">${c}</td>${['a', 'b'].map((d) => `<td class="r"><input type="checkbox" aria-label="${esc(c)} en ${d.toUpperCase()}" data-act="chk" data-arg="${d}${i}" ${chk[d + i] ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--accent)"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <strong>Preferida por flujo</strong>
    <div class="stack" style="gap:6px">${Object.entries(FLUJOS).map(([f, n]) => `<div class="row between"><span class="small">${String(f).padStart(2, '0')} · ${n}</span><div class="segc">${['A', 'B', '='].map((x) => `<button aria-pressed="${chk['f' + f] === x}" data-act="chkFlujo" data-arg="${f}|${x}">${x === '=' ? 'Igual' : x}</button>`).join('')}</div></div>`).join('')}</div>
    ${ui.btn('Copiar resumen', 'copiarResumen', { v: 'pri' })}<textarea class="input" id="f-resumen" readonly aria-label="Resumen" style="min-height:90px">${esc(resumen())}</textarea></div>` });
  function resumen() {
    const pts = (d) => CRITERIOS.filter((_, i) => chk[d + i]).length;
    return `Prototipo ChessQuery · A ${pts('a')}/${CRITERIOS.length} · B ${pts('b')}/${CRITERIOS.length}\n` + Object.entries(FLUJOS).map(([f, n]) => `${f}. ${n}: ${chk['f' + f] || '—'}`).join('\n');
  }
  A.chk = (k, el) => { chk[k] = el.checked; CQ.store.set('check', chk); const r = document.getElementById('f-resumen'); if (r) r.value = resumen(); };
  A.chkFlujo = (arg) => { const [f, x] = arg.split('|'); chk['f' + f] = x; CQ.store.set('check', chk); CQ.render(); };
  A.copiarResumen = () => { const t = resumen(); try { navigator.clipboard.writeText(t).then(() => CQ.toast('Resumen copiado'), () => { document.getElementById('f-resumen').select(); CQ.toast('Selecciona y copia el resumen', 'info'); }); } catch (e) { document.getElementById('f-resumen').select(); } };

  // Ruta inicial desde el hash: #a-v3-4, #b-v5-6 o #v2-6
  function desdeHash() {
    const h = (location.hash || '').replace('#', '');
    const m = h.match(/^(?:([ab])-)?(v\d-\d+)$/);
    if (m) { if (m[1]) S.dir = m[1]; const v = CQ.byId[m[2]]; if (v) { if (v.acceso === 'org' && S.rol !== 'organizador') S.rol = 'organizador'; else if (v.acceso === 'auth' && S.rol === 'publico') S.rol = 'jugador'; if (CQ.alSaltar && CQ.alSaltar[m[2]]) CQ.alSaltar[m[2]](); return m[2]; } }
    return CQ.defaultView();
  }
  window.addEventListener('hashchange', () => { const id = desdeHash(); if (id !== S.view) CQ.go(id, {}, { replace: true }); });
  if (S.rol === 'taller' && !S.tallerNombre) S.tallerNombre = 'Martina Pérez';
  CQ.go(desdeHash(), {}, { replace: true });
})();
