/* Flujos 04 (club y roster), 05 (torneo del organizador, con planilla OCR) y 6.1–6.2 (torneos del jugador). */
(function () {
  'use strict';
  const CQ = window.CQ, S = CQ.S, D = CQ.D, ui = CQ.ui, A = CQ.acts, esc = CQ.esc, T = CQ.T;
  const RES = [['1-0', '1–0', 'Ganan blancas'], ['½-½', '½', 'Tablas'], ['0-1', '0–1', 'Ganan negras']];
  S.roster = D.JUGADORES.filter((p) => p.club === 'c1').map((p) => ({ id: p.id, etiquetas: D.ROSTER_ETIQUETAS[p.id] || [], estado: 'cuenta' }))
    .concat(D.PROVISORIOS.map((x) => ({ id: x.id, prov: x, etiquetas: x.etiquetas, estado: x.invitado ? 'invitado' : 'provisorio' })));
  const nombreR = (r) => (r.prov ? (r.prov.menor ? `${r.prov.nombres} ${r.prov.apellidos[0]}.` : `${r.prov.nombres} ${r.prov.apellidos.split(' ')[0]}`) : CQ.nombre(r.id));
  const rosterTotal = () => S.roster.length + 20;

  // Navegación secundaria del club en la dirección B (hub con segmentos)
  CQ.clubNavB = (cur) => (S.dir === 'b' ? `<div class="segc" role="navigation" aria-label="Secciones del club">${[['v4-2', 'Resumen'], ['v4-4', 'Roster'], ['v5-1', 'Torneos'], ['v7-1', 'Salas'], ['v4-6', 'Plan']].map(([id, l]) => `<button data-go="${id}" aria-pressed="${cur === id}">${l}</button>`).join('')}</div>` : '');

  // ================================================================ 04 · Club y roster
  CQ.view({ id: 'v4-1', n: '4.1', flujo: 4, t: 'Crear mi club', ruta: '/club (sin club)', acceso: 'auth', shell: 'app', modo: 'club', estado: 'existe', navA: 'v4-1', tabB: 'inicio', render() {
    return `${ui.pageH('Crea tu club', 'Al crearlo pasas a ser organizador: roster, torneos y salas de juego. Es gratis hasta 50 jugadores.', '', 'Volver')}
      <form class="card stack" style="max-width:640px" data-submit="crearClub">
        ${ui.field('Nombre del club o colegio', ui.input('clubNom', { ph: 'Club Alfil de Ñuñoa' }))}
        <div class="grid two">${ui.field('Región', ui.select('clubReg', CQ.REGIONES.map((r) => [r, r]), { value: 'Metropolitana' }))}${ui.field('Comuna', ui.input('clubCom', { ph: 'Ñuñoa' }))}</div>
        <div class="field"><span>Tipo</span>${ui.chips('clubTipo', [['club', 'Club'], ['colegio', 'Colegio'], ['asoc', 'Asociación regional']], S.ui.clubTipo || 'club')}</div>
        ${ui.alert('info', '★', '<span class="small">Plan FREE: hasta 50 jugadores en el roster y 3 torneos activos. Puedes pasar a PRO cuando lo necesites.</span>')}
        <div class="row">${ui.btn('Crear club', null, { v: 'pri', type: 'submit' })}</div></form>`;
  } });
  A.crearClub = () => {
    if (!(S.f.clubNom || '').trim()) { CQ.toast('Ponle un nombre al club', 'err'); return; }
    S.rol = 'organizador'; CQ.store.set('rol', 'organizador'); CQ.go('v4-2'); CQ.toast('Club creado · ahora eres organizador', 'ok', { sub: 'Empieza cargando tu roster por CSV' });
  };

  CQ.view({ id: 'v4-2', n: '4.2', flujo: 4, t: 'Panel del club', ruta: '/club', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', render(ctx) {
    const t1 = T.t1, t2 = T.t2; const pend = t2.insc.filter((i) => i.e === 'PENDIENTE').length; const vacio = CQ.vacio();
    const hoy = vacio ? [] : [
      { ic: '♜', t: `${t1.nombre}: ronda ${T.rondaActual(t1).n}`, s: `${T.cargados(t1)} de ${T.rondaActual(t1).mesas.length} resultados cargados`, a: ['Cargar resultados', 'go:v5-6:t1', 'pri'], prog: [T.cargados(t1), T.rondaActual(t1).mesas.length] },
      { ic: '✎', t: `${pend} inscripciones por aprobar`, s: `${t2.nombre} · ${CQ.fmtFecha(t2.fecha)}`, a: ['Revisar', 'go:v5-2:t2', ''] },
      { ic: '▦', t: 'Sala abierta: Taller 7°B', s: '9 alumnos · 4 tableros jugando', a: ['Abrir sala', 'go:v7-2:s1', ''] },
    ];
    return `${CQ.clubNavB('v4-2')}${ui.pageH('Club Alfil de Ñuñoa', `Plan ${S.plan} · Metropolitana`, ctx.dir === 'a' ? ui.btn('Nuevo torneo', 'go:v5-1', { v: 'pri' }) + ui.btn('Cargar CSV', 'go:v4-3') : '')}
      <div class="grid three">${[[`${vacio ? 0 : rosterTotal()} / ${S.plan === 'PRO' ? '∞' : 50}`, 'jugadores en el roster', rosterTotal() / 50 > 0.6 && S.plan !== 'PRO' ? ui.progress(rosterTotal(), 50, 'warn') : ''], [`${vacio ? 0 : 2} / ${S.plan === 'PRO' ? '∞' : 3}`, 'torneos activos', ''], [vacio ? '0' : '2', 'salas de juego', ''], [vacio ? '0' : '2', 'perfiles provisorios por reclamar', '']]
        .map(([v, l, x]) => `<div class="card">${ui.stat(v, l, x)}</div>`).join('')}</div>
      <div class="split"><div class="stack">${ui.card('Hoy', hoy.length ? `<div class="list">${hoy.map((h) => `<div class="li"><span class="av" aria-hidden="true">${h.ic}</span><div class="grow"><div class="t">${h.t}</div><div class="small muted">${h.s}</div>${h.prog ? `<div style="margin-top:6px;max-width:260px">${ui.progress(h.prog[0], h.prog[1])}</div>` : ''}</div>${ui.btn(h.a[0], h.a[1], { v: h.a[2], sz: 'sm' })}</div>`).join('')}</div>` : ui.empty('♖', 'Tu club está listo', 'Empieza por el roster: carga a tus jugadores con un CSV.', ui.btn('Cargar CSV', 'go:v4-3', { v: 'pri' })))}</div>
      <div class="stack">${ui.card('Acciones rápidas', `<div class="grid two" style="gap:8px">${[['☰', 'Cargar roster por CSV', 'go:v4-3'], ['✉', 'Invitar a reclamar perfil', 'go:v4-4'], ['♜', 'Nuevo torneo', 'go:v5-1'], ['▦', 'Nueva sala', 'go:v7-1']].map(([g, l, a]) => `<button class="rolecard" style="padding:12px" ${ui.attr(a)}><span aria-hidden="true">${g}</span><span class="small">${l}</span></button>`).join('')}</div>`)}</div></div>`;
  } });

  CQ.view({ id: 'v4-3', n: '4.3', flujo: 4, t: 'Carga por CSV', ruta: '/club (sección)', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', navA: 'v4-4', render() {
    const prev = S.ui.csv === 'ok';
    const rows = D.CSV_EJEMPLO; const ok = rows.filter((r) => r.estado === 'ok').length;
    return `${CQ.clubNavB('v4-4')}${ui.pageH('Cargar roster por CSV', 'Una fila por jugador: nombres, apellidos, año de nacimiento e id FIDE o federativo (opcional).', '', 'Volver')}
      ${!prev ? `<div class="grid two">${ui.card('Elige el archivo', `<div class="stack"><label class="btn pri" style="width:fit-content" for="f-csv">Elegir archivo CSV</label><input id="f-csv" type="file" accept=".csv" class="sr" data-file="csvArchivo">
          <p class="small muted">o ${ui.btn('usa un archivo de ejemplo', 'csvArchivo', { v: 'ghost', sz: 'sm' })}</p><p class="hint">Revisamos cada fila antes de importar; nada se guarda hasta que confirmes.</p></div>`)}
        ${ui.card('Plantilla', `<p class="small muted">Columnas: <span class="mono" style="overflow-wrap:anywhere">nombres;apellidos;anio_nacimiento;id_fide;id_federacion;etiquetas</span></p><div style="margin-top:10px">${ui.btn('Descargar plantilla', 'plantilla', { sz: 'sm' })}</div>`)}</div>`
      : `${ui.alert(rows.length - ok ? 'warn' : 'ok', '☰', `<strong>${ok} filas se importan</strong> · 1 duplicada · 2 con errores. Las filas con error no se importan; corrígelas en el archivo y vuelve a cargarlo.`)}
        <div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Fila</th><th>Nombre</th><th>Año</th><th>Id FIDE</th><th>Revisión</th></tr></thead><tbody>${rows.map((r) => `<tr><td class="num dim">${r.fila}</td><td>${esc(r.nombre)}</td><td class="num">${r.anio}</td><td class="mono small">${r.fide || '—'}</td><td>${r.estado === 'ok' ? ui.badge('Lista', 'ok') : r.estado === 'dup' ? ui.badge('Duplicada', 'warn') : ui.badge('Error', 'bad')}${r.motivo ? `<div class="small muted">${r.motivo}</div>` : ''}</td></tr>`).join('')}</tbody></table></div>
        <div class="row">${ui.field('Inscribir también en', ui.select('csvTorneo', [['', 'Ningún torneo'], ['t2', T.t2.nombre]], { value: '' }))}</div>
        <div class="row">${ui.btn(`Importar ${ok} jugadores`, 'csvImportar', { v: 'pri' })}${ui.btn('Elegir otro archivo', 'ui:csv=', { v: 'ghost' })}</div>`}`;
  } });
  A.csvArchivo = () => { S.ui.csv = 'ok'; CQ.render(); };
  A.plantilla = () => CQ.toast('En la app se descarga plantilla-roster.csv', 'info');
  A.csvImportar = () => {
    D.CSV_EJEMPLO.filter((r) => r.estado === 'ok').forEach((r, i) => { const [n, ...ap] = r.nombre.split(' '); S.roster.push({ id: 'csv' + i, prov: { nombres: n, apellidos: ap.join(' '), menor: r.anio > 2008 }, etiquetas: [], estado: 'provisorio' }); });
    S.ui.csv = ''; CQ.go('v4-4'); CQ.toast('5 jugadores importados como provisorios', 'ok', { sub: S.f.csvTorneo ? 'También quedaron inscritos en ' + T.t2.nombre : 'Invítalos a reclamar su perfil' });
  };

  CQ.view({ id: 'v4-4', n: '4.4', flujo: 4, t: 'Roster e invitación', ruta: '/club (sección)', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', render() {
    const fil = S.ui.rosFil || 'todos'; const q = (S.f.rosQ || '').toLowerCase();
    const rows = CQ.lista(S.roster).filter((r) => (fil === 'todos' || (fil === 'prov' ? r.estado !== 'cuenta' : r.etiquetas.includes(fil))) && (!q || nombreR(r).toLowerCase().includes(q)));
    const est = { cuenta: ui.badge('Con cuenta', 'ok'), provisorio: ui.badge('Provisorio', ''), invitado: ui.badge('Invitado', 'info') };
    return `${CQ.clubNavB('v4-4')}${ui.pageH('Roster', `${rosterTotal()} jugadores · los provisorios no tienen cuenta todavía`, ui.btn('Cargar CSV', 'go:v4-3') + ui.btn('Agregar jugador', 'agregarRoster', { v: 'pri' }))}
      <div class="row">${ui.input('rosQ', { ph: 'Buscar en el roster', aria: 'Buscar en el roster' }).replace('<input', '<input data-live style="max-width:320px"')}</div>
      ${ui.chips('rosFil', [['todos', 'Todos'], ['prov', 'Sin cuenta'], ['Taller', 'Taller'], ['Sub-14', 'Sub-14'], ['Sub-10', 'Sub-10']], fil)}
      ${rows.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Jugador</th><th>Etiquetas</th><th>Estado</th><th class="r">Acciones</th></tr></thead><tbody>${rows.map((r) => `<tr><td><strong>${esc(nombreR(r))}</strong></td>
        <td>${r.etiquetas.map((e) => ui.badge(e)).join(' ') || '<span class="dim small">—</span>'}</td><td>${est[r.estado]}</td>
        <td class="r"><div class="row" style="justify-content:flex-end;gap:4px">${ui.btn('Etiquetas', 'etiquetas:' + r.id, { sz: 'sm', v: 'ghost' })}${r.estado !== 'cuenta' ? ui.btn('Invitar', 'invitar:' + r.id, { sz: 'sm' }) : ''}${ui.btn('Quitar', 'quitarRoster:' + r.id, { sz: 'sm', v: 'ghost' })}</div></td></tr>`).join('')}</tbody></table></div>`
      : ui.empty('☰', 'Nadie con ese filtro', 'Carga tu roster con un CSV o agrega jugadores uno a uno.', ui.btn('Cargar CSV', 'go:v4-3', { v: 'pri' }))}`;
  } });
  const findR = (id) => S.roster.find((r) => r.id === id);
  A.etiquetas = (id) => {
    const r = findR(id); const all = ['Sub-10', 'Sub-12', 'Sub-14', 'Adulto', 'Taller', 'Monitor'];
    CQ.open({ title: 'Etiquetas de ' + nombreR(r), body: () => `<p class="small muted">Sirven para filtrar el roster e inscribir grupos completos.</p><div class="chips">${all.map((e) => `<button class="chip" aria-pressed="${r.etiquetas.includes(e)}" data-act="tagToggle" data-arg="${id}|${e}">${e}</button>`).join('')}</div>`,
      foot: ui.btn('Listo', 'tagsListo', { v: 'pri' }) });
  };
  A.tagToggle = (arg) => { const [id, e] = arg.split('|'); const r = findR(id); r.etiquetas = r.etiquetas.includes(e) ? r.etiquetas.filter((x) => x !== e) : [...r.etiquetas, e]; CQ.render(); };
  A.tagsListo = () => { CQ.close(); CQ.toast('Etiquetas guardadas'); };
  A.invitar = (id) => {
    const r = findR(id);
    CQ.open({ title: 'Invitar a reclamar su perfil', body: `<p class="muted small">Comparte este link o QR con ${esc(nombreR(r))} (o su apoderado). Al entrar con su cuenta, el perfil del club pasa a ser suyo.</p>
      <div class="row" style="align-items:flex-start">${ui.qr('reclamar-' + id)}<div class="stack" style="flex:1;min-width:200px">${ui.field('Link de invitación', `<input class="input mono" readonly value="chessquery.cl/app/reclamar/r8f2${id}" aria-label="Link de invitación">`)}<p class="hint">Vence el 30 nov · uso único</p></div></div>`,
      foot: ui.btn('Copiar link', 'invCopiar:' + id, { v: 'pri' }) });
  };
  A.invCopiar = (id) => { findR(id).estado = 'invitado'; CQ.close(); CQ.toast('Link copiado · el perfil quedó como invitado'); };
  A.quitarRoster = (id) => CQ.confirm({ title: '¿Quitar del roster?', text: `${esc(nombreR(findR(id)))} deja de aparecer en tu club. Sus partidas y torneos jugados se conservan.`, ok: 'Quitar', danger: true, onOk: () => { S.roster = S.roster.filter((r) => r.id !== id); CQ.toast('Jugador quitado del roster'); } });
  A.agregarRoster = () => CQ.open({ title: 'Agregar jugador', body: `${ui.field('Nombres', ui.input('rNom'))}${ui.field('Apellidos', ui.input('rApe'))}${ui.field('Año de nacimiento', ui.input('rAnio', { type: 'number', ph: '2013' }), 'Solo para la categoría; no se publica')}`,
    foot: ui.btn('Cancelar', 'close', { v: 'ghost' }) + ui.btn('Agregar', 'rosterAdd', { v: 'pri' }) });
  A.rosterAdd = () => { if (!S.f.rNom) { CQ.toast('Falta el nombre', 'err'); return; } S.roster.unshift({ id: 'm' + Date.now(), prov: { nombres: S.f.rNom, apellidos: S.f.rApe || '', menor: +S.f.rAnio > 2008 }, etiquetas: [], estado: 'provisorio' }); CQ.close(); CQ.toast('Jugador agregado como provisorio'); };

  CQ.view({ id: 'v4-6', n: '4.6', flujo: 4, t: 'Plan del club', ruta: '/club/plan', acceso: 'org', shell: 'app', modo: 'club', estado: 'nueva', render() {
    const pro = S.plan === 'PRO';
    const plan = (n, precio, items, actual) => `<div class="card stack" style="${actual ? 'border-color:var(--accent)' : ''}"><div class="row between"><h3>${n}</h3>${actual ? ui.badge('Tu plan', 'ok') : ''}</div><div style="font:600 1.6em var(--f-head)">${precio}</div><ul class="small muted" style="margin:0;padding-left:18px;display:grid;gap:4px">${items.map((i) => `<li>${i}</li>`).join('')}</ul></div>`;
    return `${CQ.clubNavB('v4-6')}${ui.pageH('Plan del club', 'Lo que usas y lo que incluye cada plan.')}
      ${ui.card('Uso este mes', `<div class="grid two"><div class="stack">${ui.stat(`${rosterTotal()} / ${pro ? '∞' : 50}`, 'jugadores en el roster')}${pro ? '' : ui.progress(rosterTotal(), 50, rosterTotal() > 40 ? 'warn' : '')}</div><div class="stack">${ui.stat(`2 / ${pro ? '∞' : 3}`, 'torneos activos')}${pro ? '' : ui.progress(2, 3)}</div></div>`)}
      <div class="grid two">${plan('FREE', '$0', ['Hasta 50 jugadores en el roster', 'Hasta 3 torneos activos', 'Salas de juego y pizarra', 'Pantalla del monitor'], !pro)}
        ${plan('PRO', '$9.990 / mes', ['Roster y torneos sin límite', 'Planillas leídas con IA', 'Reporte para la Federación y TRF', 'Varios organizadores por club'], pro)}</div>
      <div class="row">${pro ? ui.badge('PRO activo hasta el 14 dic', 'ok') : ui.btn('Pasar a PRO', 'checkout', { v: 'pri', sz: 'lg' })}</div>`;
  } });
  A.checkout = () => CQ.open({ title: 'Pasar a PRO', body: () => `<p class="muted small">Pago mensual simulado. No se cobra nada en el prototipo.</p><div class="field"><span>Medio de pago</span>${ui.chips('pago', [['webpay', 'Webpay'], ['flow', 'Flow']], S.ui.pago || 'webpay')}</div><div class="row between"><span>Total</span><strong>$9.990</strong></div>`,
    foot: ui.btn('Cancelar', 'close', { v: 'ghost' }) + ui.btn('Pagar $9.990', 'pagar', { v: 'pri' }) });
  A.pagar = () => { S.plan = 'PRO'; S.overlay = null; CQ.notify(D.EVENTOS_DEMO.find((e) => e.tipo === 'subscription.changed')); };

  // ================================================================ 05 · Torneo: organizador
  CQ.view({ id: 'v5-1', n: '5.1', flujo: 5, t: 'Torneos del club', ruta: '/club/torneos', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', render() {
    const nuevo = S.ui.nuevoT === '1';
    return `${CQ.clubNavB('v5-1')}${ui.pageH('Torneos del club', 'Crea, inscribe, acredita y juega.', nuevo ? '' : ui.btn('Nuevo torneo', 'ui:nuevoT=1', { v: 'pri' }))}
      ${nuevo ? ui.card('Nuevo torneo', `<form class="stack" data-submit="crearTorneo"><div class="grid two">${ui.field('Nombre', ui.input('tNom', { ph: 'Rápido Escolar de Diciembre' }))}${ui.field('Fecha', ui.input('tFecha', { type: 'date', value: '2026-12-06' }))}${ui.field('Sede', ui.input('tSede', { ph: 'Colegio Los Aromos' }))}${ui.field('Cupo', ui.input('tCupo', { type: 'number', value: '24' }))}</div>
          <div class="field"><span>Sistema</span>${ui.chips('tSis', [['suizo', 'Suizo'], ['rr', 'Todos contra todos']], S.ui.tSis || 'suizo')}</div>
          <div class="field"><span>Ritmo</span>${ui.chips('tRit', [['10+5', '10+5', 'Rápido'], ['15+5', '15+5', 'Rápido'], ['3+2', '3+2', 'Relámpago'], ['60+30', '60+30', 'Clásico']], S.ui.tRit || '10+5')}</div>
          ${ui.field('Rondas', ui.select('tRondas', [3, 4, 5, 6, 7, 8, 9].map((n) => [n, n + ' rondas']), { value: 5 }))}
          <div class="li"><span class="grow">Aprobar cada inscripción</span>${ui.toggle('ui:tAprob=' + (S.ui.tAprob === '0' ? '1' : '0'), S.ui.tAprob !== '0', 'Aprobar cada inscripción')}</div>
          <div class="li"><span class="grow">Válido para ELO ChessQuery</span>${ui.toggle('ui:tElo=' + (S.ui.tElo === '0' ? '1' : '0'), S.ui.tElo !== '0', 'Válido para ELO')}</div>
          <div class="row">${ui.btn('Crear y abrir inscripciones', null, { v: 'pri', type: 'submit' })}${ui.btn('Cancelar', 'ui:nuevoT=0', { v: 'ghost' })}</div></form>`) : ''}
      <div class="grid two">${CQ.lista(T.lista).map((t) => `<div class="card stack"><div class="row between"><strong>${t.nombre}</strong>${t.estado === 'EN_JUEGO' ? ui.badge('En juego · ronda ' + T.rondaActual(t).n, 'ok live', true) : t.estado === 'CERRADO' ? ui.badge('Cerrado') : ui.badge('Inscripciones', 'info')}</div>
        <div class="small muted">${CQ.fmtFecha(t.fecha)} · ${t.sede} · ${t.control} · ${t.rondas} rondas</div>
        <div class="row">${t.estado === 'INSCRIPCION' ? ui.btn('Inscripciones', 'go:v5-2:' + t.id, { v: 'pri', sz: 'sm' }) + ui.btn('Acreditar', 'go:v5-5:' + t.id, { sz: 'sm' }) : ui.btn('Abrir torneo', 'go:v5-6:' + t.id, { v: 'pri', sz: 'sm' })}${ui.btn('Editar', 'go:v5-3:' + t.id, { sz: 'sm', v: 'ghost' })}</div></div>`).join('') || ui.empty('♜', 'Todavía no hay torneos', 'Crea el primero; las inscripciones se abren al publicarlo.', ui.btn('Nuevo torneo', 'ui:nuevoT=1', { v: 'pri' }))}
        <div class="card stack"><div class="row between"><strong>Relámpago de Invierno</strong>${ui.badge('Cerrado')}</div><div class="small muted">22 jul · 22 jugadores · TRF enviado a la Federación</div></div></div>`;
  } });
  A.crearTorneo = () => { S.ui.nuevoT = '0'; CQ.go('v5-2', { id: 't2' }); CQ.toast('Torneo creado · inscripciones abiertas', 'ok', { sub: 'Comparte el QR de inscripción' }); };

  const tabsInsc = (t) => [['PENDIENTE', 'Por aprobar'], ['ESPERA', 'Lista de espera'], ['CONFIRMADA', 'Confirmadas'], ['RETIRADA', 'Retiradas']].map(([k, l]) => [k, `${l} (${t.insc.filter((i) => i.e === k).length})`]);
  CQ.view({ id: 'v5-2', n: '5.2', flujo: 5, t: 'Inscripciones', ruta: '/club/torneos/:id', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', navA: 'v5-1', render() {
    const t = T.t2; const tab = S.ui.inTab || 'PENDIENTE'; const conf = t.insc.filter((i) => i.e === 'CONFIRMADA').length;
    const rows = CQ.lista(t.insc.filter((i) => i.e === tab));
    const acts = (i) => ({ PENDIENTE: ui.btn('Aprobar', 'insc:' + i.p + '|CONFIRMADA', { sz: 'sm', v: 'pri' }) + ui.btn('Rechazar', 'insc:' + i.p + '|RECHAZADA', { sz: 'sm', v: 'ghost' }), ESPERA: ui.btn('Pasar a confirmadas', 'insc:' + i.p + '|CONFIRMADA', { sz: 'sm' }), CONFIRMADA: ui.btn('Retirar', 'retirar:' + i.p, { sz: 'sm', v: 'ghost' }), RETIRADA: '' }[tab]);
    return `${CQ.clubNavB('v5-1')}${ui.pageH(t.nombre, `${CQ.fmtFecha(t.fecha)} · ${t.sede} · ${t.control} · ${t.rondas} rondas`, ui.btn('Credenciales', 'go:v5-4:t2') + ui.btn('Acreditar', 'go:v5-5:t2', { v: 'pri' }), 'Torneos')}
      <div class="split"><div class="stack">${ui.tabs('inTab', tabsInsc(t), tab)}
        ${rows.length ? `<div class="card" style="padding:4px 16px"><div class="list">${rows.map((i) => `<div class="li">${ui.av(i.p)}<div class="grow"><div class="t">${esc(CQ.nombre(i.p))}</div><div class="small muted">${CQ.P(i.p).categoria} · rápido ${CQ.P(i.p).ratings.rapido}</div></div><div class="row" style="gap:4px">${acts(i)}</div></div>`).join('')}</div></div>` : ui.empty('✎', 'Nada aquí', tab === 'PENDIENTE' ? 'No hay inscripciones por aprobar.' : 'Sin jugadores en esta lista.')}</div>
      <div class="stack">${ui.card('Cupo', `${ui.stat(`${conf} / ${t.cupo}`, 'confirmadas')}<div style="margin-top:8px">${ui.progress(conf, t.cupo, conf >= t.cupo ? 'warn' : '')}</div><p class="small dim" style="margin-top:8px">Con el cupo lleno, las nuevas van a la lista de espera.</p>`)}
        ${ui.card('Reglas de inscripción', `<div class="list small">${[['Aprobación', 'cada inscripción'], ['Categorías', t.categorias], ['Cierre', '5 dic, 20:00']].map(([a, b]) => `<div class="li"><span class="grow muted">${a}</span><span>${b}</span></div>`).join('')}</div><div style="margin-top:8px">${ui.btn('Editar torneo', 'go:v5-3:t2', { sz: 'sm', v: 'ghost' })}</div>`)}
        ${ui.card('Inscribir desde el roster', `<div class="row">${ui.select('inscR', [['p9', CQ.nombre('p9')], ['p25', 'Camila Fuentes'], ['p14', CQ.nombre('p14')]], { aria: 'Jugador del roster' })}${ui.btn('Inscribir', 'inscRoster', { sz: 'sm' })}</div>`)}
        ${ui.card('Compartir inscripción', `<div class="row">${ui.qr('insc-t2')}<p class="small muted" style="max-width:22ch">Imprímelo o proyéctalo en el colegio.</p></div>`)}</div></div>`;
  } });
  A.insc = (arg) => { const [p, e] = arg.split('|'); const i = T.t2.insc.find((x) => x.p === p); if (e === 'RECHAZADA') T.t2.insc = T.t2.insc.filter((x) => x !== i); else i.e = e; CQ.toast(e === 'RECHAZADA' ? 'Inscripción rechazada · se le avisó' : `${CQ.nombre(p)} confirmado · se le avisó`); CQ.render(); };
  A.retirar = (p) => CQ.confirm({ title: '¿Retirar del torneo?', text: `${esc(CQ.nombre(p))} sale de las confirmadas y el primero de la lista de espera toma su cupo.`, ok: 'Retirar', danger: true, onOk: () => { T.t2.insc.find((x) => x.p === p).e = 'RETIRADA'; const w = T.t2.insc.find((x) => x.e === 'ESPERA'); if (w) w.e = 'CONFIRMADA'; CQ.toast('Jugador retirado' + (w ? ' · ' + CQ.nombre(w.p) + ' pasó a confirmadas' : '')); } });
  A.inscRoster = () => { const p = S.f.inscR || 'p9'; if (!T.t2.insc.some((i) => i.p === p) && CQ.P(p)) T.t2.insc.push({ p, e: 'CONFIRMADA', presente: false, codigo: 'CQ-' + (5000 + T.t2.insc.length) }); CQ.toast('Inscrito desde el roster'); CQ.render(); };

  CQ.view({ id: 'v5-3', n: '5.3', flujo: 5, t: 'Editar torneo', ruta: '/club/torneos/:id/editar', acceso: 'org', shell: 'app', modo: 'club', estado: 'backend', navA: 'v5-1', render(ctx) {
    const t = T.byId(ctx.p.id || 't2');
    return `${CQ.clubNavB('v5-1')}${ui.pageH('Editar torneo', t.nombre, '', 'Volver')}
      ${t.estado !== 'INSCRIPCION' ? ui.alert('warn', '⚠', '<span class="small">El torneo ya empezó: solo puedes cambiar el nombre y la sede. Ritmo y rondas quedan fijos.</span>') : ui.alert('info', 'ℹ', `<span class="small">Hay ${t.insc.filter((i) => i.e === 'CONFIRMADA').length} inscritos: si cambias la fecha o el ritmo, les avisamos.</span>`)}
      <form class="card stack" style="max-width:720px" data-submit="guardarTorneo"><div class="grid two">${ui.field('Nombre', ui.input('eNom', { value: t.nombre }))}${ui.field('Sede', ui.input('eSede', { value: t.sede }))}${ui.field('Fecha', ui.input('eFecha', { type: 'date', value: t.fecha }))}${ui.field('Cupo', ui.input('eCupo', { type: 'number', value: t.cupo || 16 }))}</div>
        <div class="field"><span>Ritmo</span>${ui.chips('eRit', [['10+5', '10+5'], ['15+5', '15+5'], ['3+2', '3+2']], S.ui.eRit || t.control)}</div>
        <div class="row">${ui.btn('Guardar cambios', null, { v: 'pri', type: 'submit' })}${ui.btn('Cancelar', 'back', { v: 'ghost' })}</div></form>`;
  } });
  A.guardarTorneo = () => { CQ.back(); CQ.toast('Cambios guardados · avisamos a los inscritos'); };

  CQ.view({ id: 'v5-4', n: '5.4', flujo: 5, t: 'Credenciales', ruta: '/club/torneos/:id/credenciales', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', navA: 'v5-1', render() {
    const t = T.t2; const conf = CQ.lista(t.insc.filter((i) => i.e === 'CONFIRMADA'));
    return `${CQ.clubNavB('v5-1')}${ui.pageH('Credenciales', `${t.nombre} · una por jugador confirmado, con su QR de acreditación`, ui.btn('Imprimir', 'imprimir', { v: 'pri' }), 'Volver')}
      ${conf.length ? `<div class="creds">${conf.map((i) => `<div class="cred">${ui.qr(i.codigo)}<div><strong>${esc(CQ.nombre(i.p))}</strong><div class="small muted">${CQ.P(i.p).categoria}</div><div class="mono small">${i.codigo}</div></div></div>`).join('')}</div>` : ui.empty('▣', 'Sin confirmados', 'Las credenciales aparecen cuando apruebas inscripciones.')}`;
  } });
  A.imprimir = () => CQ.toast('En la app se abre la impresión (sin menús ni botones)', 'info');

  CQ.view({ id: 'v5-5', n: '5.5', flujo: 5, t: 'Acreditación', ruta: '/club/torneos/:id/acreditacion', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', navA: 'v5-1', render() {
    const t = T.t2; const conf = t.insc.filter((i) => i.e === 'CONFIRMADA'); const pres = conf.filter((i) => i.presente).length;
    return `${CQ.clubNavB('v5-1')}${ui.pageH('Acreditación', `${t.nombre} · escanea la credencial o el QR del celular`, '', 'Volver')}
      <div class="split"><div class="stack"><div class="camera" role="img" aria-label="Vista de la cámara (simulada)"><div class="reticle"></div><div class="scanline"></div></div>
        <div class="row">${ui.btn('Simular lectura de QR', 'leerQr', { v: 'pri' })}<form class="row" data-submit="codigoManual">${ui.input('codigo', { ph: 'CQ-4821', aria: 'Código manual' })}${ui.btn('Marcar', null, { type: 'submit' })}</form></div>
        <p class="hint">Si la cámara no funciona, escribe el código impreso en la credencial.</p></div>
      <div class="stack">${ui.card('Presentes', `${ui.stat(`${pres} / ${conf.length}`, 'acreditados')}<div style="margin-top:8px">${ui.progress(pres, conf.length)}</div>`)}
        ${ui.card('Lista', `<div class="list">${CQ.lista(conf).map((i) => `<div class="li"><span class="grow">${esc(CQ.nombre(i.p))}<div class="mono small dim">${i.codigo}</div></span>${ui.toggle('presente:' + i.p, i.presente, 'Presente: ' + CQ.nombre(i.p))}</div>`).join('')}</div>`)}
        ${ui.btn(`Comenzar con ${pres} presentes`, 'comenzar', { v: 'pri', disabled: pres < 2 })}</div></div>`;
  } });
  A.leerQr = () => { const i = T.t2.insc.find((x) => x.e === 'CONFIRMADA' && !x.presente); if (!i) { CQ.toast('Todos los confirmados ya están presentes', 'info'); return; } i.presente = true; CQ.toast(`Presente: ${CQ.nombre(i.p)}`, 'ok', { sub: i.codigo }); CQ.render(); };
  A.codigoManual = () => { const i = T.t2.insc.find((x) => x.codigo.toLowerCase() === (S.f.codigo || '').trim().toLowerCase()); if (!i) { CQ.toast('Ese código no está en este torneo', 'err'); return; } i.presente = true; S.f.codigo = ''; CQ.toast(`Presente: ${CQ.nombre(i.p)}`); CQ.render(); };
  A.presente = (p) => { const i = T.t2.insc.find((x) => x.p === p); i.presente = !i.presente; CQ.render(); };
  A.comenzar = () => { CQ.toast('En el prototipo, el torneo en juego es el Abierto de Primavera', 'info'); CQ.go('v5-6', { id: 't1' }); };

  // ---------------------------------------------------------------- 5.6 Torneo en juego
  function cargar(t, m, res) {
    m.res = res; t.fresh = { r: T.rondaActual(t).n, b: m.mesa };
    CQ.toast(`Mesa ${m.mesa}: ${res} guardado`, 'ok', { ms: 2500 });
    if (T.rondaCompleta(t)) setTimeout(() => CQ.toast(T.rondaActual(t).n < t.rondas ? `Ronda ${T.rondaActual(t).n} completa · ya puedes generar la siguiente` : 'Última ronda completa · puedes cerrar el torneo', 'info'), 600);
  }
  A.resMesa = (arg) => { const [b, res] = arg.split('|'); const t = T.t1; const m = T.rondaActual(t).mesas.find((x) => x.mesa === +b); cargar(t, m, res);
    if (S.dir === 'b') { const next = T.ordenMesas(T.rondaActual(t)).find((x) => !x.res); if (next) S.ui.mesaB = String(next.mesa); }
    CQ.render(); };
  A.resSelect = (val, el) => { if (!val) return; A.resMesa(el.dataset.mesa + '|' + val); };
  A.generarRonda = () => {
    const t = T.t1; T.parear(t); t.fresh = null; S.ui.mesaB = '1'; S.ui.orgTab = 'rondas'; S.ui.orgRonda = null;
    CQ.toast(`Pareo de la ronda ${T.rondaActual(t).n} publicado`, 'ok', { sub: `Se avisó a ${t.jugadores.length} jugadores (tournament.round.generated)` }); CQ.render();
  };
  A.simularFaltan = () => { const t = T.t1; T.rondaActual(t).mesas.filter((m) => !m.res).forEach(T.simular); CQ.toast('Resultados simulados'); CQ.render(); };
  A.cerrarTorneo = () => CQ.confirm({ title: '¿Cerrar el torneo?', text: 'Se calcula el ELO de todos, se publica el podio y ya no se pueden cambiar resultados.', ok: 'Cerrar torneo', onOk: () => {
    T.t1.estado = 'CERRADO'; CQ.toast('Torneo cerrado · ELO calculado para 16 jugadores'); setTimeout(() => CQ.notify(D.EVENTOS_DEMO.find((e) => e.tipo === 'tournament.finished')), 800); } });
  A.trf = () => CQ.toast('En la app se descarga el TRF (formato FIDE) para la Federación', 'info');
  A.irPlanilla = (b) => { const t = T.t1; S.planilla = null; CQ.go('v5-7', { id: t.id, r: T.rondaActual(t).n, b: +b }); };

  function mesasA(t, ronda) {
    return `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th class="r">Mesa</th><th>Blancas</th><th>Negras</th><th>Resultado</th><th class="r">Planilla</th></tr></thead><tbody>${T.ordenMesas(ronda).map((m) => `<tr class="${t.fresh && t.fresh.b === m.mesa ? 'fresh' : ''}">
      <td class="r num">${m.mesa}</td><td>${esc(CQ.nombre(m.w))}</td><td>${esc(CQ.nombre(m.b))}</td>
      <td><select class="input" style="min-height:40px;max-width:150px" data-act-change="resSelect" data-mesa="${m.mesa}" aria-label="Resultado mesa ${m.mesa}" ${t.estado === 'CERRADO' ? 'disabled' : ''}><option value="">Sin resultado</option>${RES.map(([v, l]) => `<option value="${v}" ${m.res === v ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
      <td class="r">${m.planilla === 'publicada' ? ui.badge('Publicada', 'ok') : ui.btn('Planilla', 'irPlanilla:' + m.mesa, { sz: 'sm', v: 'ghost' })}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function mesasB(t, ronda) {
    const ord = T.ordenMesas(ronda); const cur = +(S.ui.mesaB || (ord.find((m) => !m.res) || ord[0]).mesa); const m = ord.find((x) => x.mesa === cur) || ord[0];
    const i = ord.indexOf(m);
    return `<div class="chips" role="group" aria-label="Mesas">${ord.map((x) => `<button class="chip" style="min-width:52px" aria-pressed="${x.mesa === m.mesa}" data-act="ui" data-arg="mesaB=${x.mesa}">${x.mesa}${x.res ? ' ✓' : ''}</button>`).join('')}</div>
      <div class="mesa"><div class="row between"><span class="eyebrow">Mesa ${m.mesa} de ${ord.length}</span>${m.res ? ui.badge('Cargado', 'ok') : ui.badge('Jugando', 'info')}</div>
        <div class="vs"><div class="p"><div class="small dim">Blancas</div><strong>${esc(CQ.nombre(m.w))}</strong></div><span class="dim" aria-hidden="true">vs</span><div class="p r"><div class="small dim">Negras</div><strong>${esc(CQ.nombre(m.b))}</strong></div></div>
        <div class="res3" role="group" aria-label="Resultado de la mesa ${m.mesa}">${RES.map(([v, l, a]) => `<button class="btn" aria-pressed="${m.res === v}" aria-label="${a}" data-act="resMesa" data-arg="${m.mesa}|${v}" ${t.estado === 'CERRADO' ? 'disabled' : ''}>${l}</button>`).join('')}</div>
        <div class="row between">${ui.btn('← Anterior', 'ui:mesaB=' + (ord[Math.max(0, i - 1)].mesa), { v: 'ghost', sz: 'sm', disabled: i === 0 })}${m.planilla === 'publicada' ? ui.badge('Planilla publicada', 'ok') : ui.btn('✎ Planilla', 'irPlanilla:' + m.mesa, { sz: 'sm' })}${ui.btn('Siguiente →', 'ui:mesaB=' + (ord[Math.min(ord.length - 1, i + 1)].mesa), { v: 'ghost', sz: 'sm', disabled: i === ord.length - 1 })}</div></div>
      <p class="hint">Al cargar un resultado pasa sola a la siguiente mesa sin resultado.</p>`;
  }
  CQ.view({ id: 'v5-6', n: '5.6', flujo: 5, t: 'Torneo en juego', ruta: '/club/torneos/:id', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', navA: 'v5-1', render(ctx) {
    const t = T.t1; const ronda = T.rondaActual(t); const comp = T.rondaCompleta(t); const ult = ronda.n >= t.rondas;
    const tab = S.ui.orgTab || 'rondas'; const cerr = t.estado === 'CERRADO';
    const barra = `<div class="card" style="padding:12px 16px"><div class="row between"><div style="flex:1;min-width:200px"><div class="row between small"><strong>Ronda ${ronda.n} de ${t.rondas}</strong><span class="muted num">${T.cargados(t)} de ${ronda.mesas.length} resultados</span></div><div style="margin-top:6px">${ui.progress(T.cargados(t), ronda.mesas.length)}</div></div>
      <div class="row">${cerr ? ui.badge('Torneo cerrado', 'ok') : comp ? (ult ? ui.btn('Cerrar torneo', 'cerrarTorneo', { v: 'pri' }) : ui.btn(`Generar ronda ${ronda.n + 1}`, 'generarRonda', { v: 'pri' })) : ui.btn('Simular los que faltan', 'simularFaltan', { sz: 'sm', v: 'ghost' })}</div></div></div>`;
    const podio = cerr ? ui.card('Podio', `<div class="grid three">${T.clasificacion(t).slice(0, 3).map((r, k) => `<div class="stack" style="align-items:center;text-align:center"><span style="font:700 2em var(--f-head);color:${k === 0 ? 'var(--gold)' : 'var(--muted)'}">${k + 1}</span><strong>${esc(CQ.nombre(r.p))}</strong><span class="small muted">${String(r.pts).replace('.', ',')} pts</span></div>`).join('')}</div>`) : '';
    const acciones = ui.btn('Pantalla', 'go:v6-5:t1', { sz: 'sm' }) + ui.btn('Exportar TRF', 'trf', { sz: 'sm', v: 'ghost' });
    if (ctx.dir === 'b') return `${CQ.clubNavB('v5-1')}${ui.pageH(t.nombre, `${t.sede} · ${t.control}`, acciones, 'Torneos')}${barra}${podio}
      ${ui.seg('orgTab', [['rondas', 'Modo mesa'], ['tabla', 'Clasificación']], tab)}${tab === 'rondas' ? (cerr ? '' : mesasB(t, ronda)) : CQ.tablaClasif(t)}`;
    return `${ui.pageH(t.nombre, `${t.sede} · ${t.sistema} ${t.rondas} rondas · ${t.control} · ${t.valida}`, acciones, 'Torneos')}${barra}${podio}
      ${ui.tabs('orgTab', [['rondas', 'Rondas'], ['tabla', 'Clasificación'], ['inscritos', `Inscritos (${t.jugadores.length})`]], tab)}
      ${tab === 'rondas' ? `${ui.seg('orgRonda', t.rondasData.map((x) => [String(x.n), 'Ronda ' + x.n]), String(S.ui.orgRonda && +S.ui.orgRonda <= t.rondasData.length ? S.ui.orgRonda : ronda.n))}${mesasA(t, t.rondasData[(+(S.ui.orgRonda || ronda.n) || ronda.n) - 1] || ronda)}`
        : tab === 'tabla' ? CQ.tablaClasif(t) : `<div class="card" style="padding:4px 16px"><div class="list">${t.jugadores.map((p) => `<div class="li">${ui.av(p)}<span class="grow">${esc(CQ.nombre(p))}</span><span class="small muted num">${CQ.P(p).ratings.rapido}</span>${ui.badge('Presente', 'ok')}</div>`).join('')}</div></div>`}`;
  } });

  // ---------------------------------------------------------------- 5.7–5.9 Planilla de mesa (OCR)
  const OPERA = D.PARTIDAS_PGN.opera.split(' ');
  const LEIDO = { 1: 'e5', 2: 'Cf3', 5: 'Ag4', 12: 'D?3', 18: 'Cx65', 22: '0-0-0' };
  const CAND = { 12: ['Qb3', 'Qd3', 'Qe2'], 18: ['Nxb5', 'Nd5', 'Na4'] };
  function nuevaPlanilla() {
    return { estado: 'inicio', sel: 12, movs: OPERA.map((san, i) => ({ san, leido: LEIDO[i] || san, estado: CAND[i] ? 'dudosa' : LEIDO[i] && LEIDO[i] !== san ? 'corr' : 'ok' })) };
  }
  const plan = () => S.planilla || (S.planilla = nuevaPlanilla());
  function planillaView(ctx) {
    const t = T.t1; const r = ctx.p.r || T.rondaActual(t).n; const b = ctx.p.b || 2; const m = T.mesa(t, r, b) || T.rondaActual(t).mesas[1];
    const P = plan();
    const head = ui.pageH(`Planilla · mesa ${m.mesa}`, `Ronda ${r} · ${esc(CQ.nombre(m.w))} – ${esc(CQ.nombre(m.b))}`, '', 'Volver al torneo');
    const pasos = ['Foto o PGN', 'Revisión', 'Publicada'];
    const idx = { inicio: 0, leyendo: 0, revision: 1, publicada: 2 }[P.estado];
    const stepper = `<ol class="row small" style="list-style:none;padding:0;margin:0;gap:14px" aria-label="Pasos">${pasos.map((p, i) => `<li style="${i === idx ? 'color:var(--text);font-weight:600' : 'color:var(--dim)'}">${i < idx ? '✓' : i + 1 + '.'} ${p}</li>`).join('')}</ol>`;
    if (P.estado === 'inicio') return `${CQ.clubNavB('v5-1')}${head}${stepper}<div class="grid two">
      ${ui.card('Foto de la planilla', `<div class="stack"><label class="btn pri" style="width:fit-content" for="f-foto">📷 Tomar o elegir foto</label><input id="f-foto" type="file" accept="image/*" capture="environment" class="sr" data-file="plFoto">
        ${ui.btn('Usar una foto de ejemplo', 'plFoto', { v: 'ghost', sz: 'sm' })}
        ${ui.alert('info', 'ℹ', '<span class="small">La foto se envía a un modelo de visión (Claude, de Anthropic) para leer las jugadas y <strong>no se guarda</strong>. Después validamos cada jugada con las reglas.</span>')}</div>`)}
      ${ui.card('O pega el PGN', `<div class="stack">${'<textarea class="input" id="f-pgn" data-model="pgn" placeholder="1. e4 e5 2. Nf3 d6 …" aria-label="PGN"></textarea>'}${ui.btn('Validar PGN', 'plPgn', { sz: 'sm' })}</div>`)}</div>`;
    if (P.estado === 'leyendo') return `${CQ.clubNavB('v5-1')}${head}${stepper}<div class="card stack" role="status" style="max-width:560px"><strong>${S.ui.plPaso === '2' ? 'Validando las jugadas con las reglas…' : 'Leyendo la planilla…'}</strong>${ui.progress(S.ui.plPaso === '2' ? 80 : 35, 100)}<p class="small muted">Suele tardar unos segundos.</p></div>`;
    if (P.estado === 'publicada') return `${CQ.clubNavB('v5-1')}${head}${stepper}${ui.alert('ok', '✓', `<strong>Partida publicada.</strong> <span class="small">Ya se ve en la vista pública del torneo y puede salir como destacada en la pantalla.</span>`, ui.btn('Ver como público', `goPartidaAnotada:t1|${r}|${m.mesa}`, { sz: 'sm' }))}
      ${CQ.visor('planilla', D.PARTIDAS_PGN.opera, { start: 'end', side: ui.btn('Borrar y volver a cargar', 'plBorrar', { v: 'danger', sz: 'sm' }) })}`;
    // revisión
    const dud = P.movs.filter((x) => x.estado === 'dudosa').length;
    const sel = P.sel; const fens = CQ.fensFromSan(OPERA.slice(0, sel).join(' ') || 'e4');
    const fen = sel === 0 ? undefined : fens.fens[fens.fens.length - 1];
    const mv = P.movs[sel];
    const lista = P.movs.map((x, i) => (i % 2 === 0 ? `<span class="n">${i / 2 + 1}.</span>` : '') + `<button class="mv-${x.estado === 'dudosa' ? 'flag' : x.estado === 'corr' || x.estado === 'fija' ? 'fix' : 'ok'}" data-act="plSel" data-arg="${i}" ${i === sel ? 'aria-current="true"' : ''} aria-label="Jugada ${Math.floor(i / 2) + 1} ${i % 2 ? 'negras' : 'blancas'}: ${x.estado === 'dudosa' ? 'por revisar, leído ' + x.leido : x.san}">${x.estado === 'dudosa' ? '⚠ ' + esc(x.leido) : esc(x.san)}</button>`).join('');
    const panel = mv.estado === 'dudosa' ? `<div class="card stack" style="border-color:var(--gold)"><strong>Jugada ${Math.floor(sel / 2) + 1} de las ${sel % 2 ? 'negras' : 'blancas'}: leímos «${esc(mv.leido)}»</strong>
        <p class="small muted">Estas son las jugadas legales que más se le parecen. Elige la que está en la planilla.</p>
        <div class="row">${CAND[sel].map((c, k) => ui.btn(`${c}${k === 0 ? ' · más probable' : ''}`, `plElegir:${sel}|${c}`, { v: k === 0 ? 'pri' : '' })).join('')}</div>
        <form class="row" data-submit="plEscribir" data-arg="${sel}">${ui.input('plOtra', { ph: 'Otra jugada (ej. Qb3)', aria: 'Escribir otra jugada' })}${ui.btn('Usar', null, { type: 'submit', sz: 'sm' })}</form></div>`
      : `<div class="card small">${mv.estado === 'corr' ? `<strong>Corregida sola:</strong> en la planilla dice «${esc(mv.leido)}» (notación en español o cero en vez de O); la normalizamos a <strong>${esc(mv.san)}</strong>.` : mv.estado === 'fija' ? `<strong>Revisada por ti:</strong> ${esc(mv.san)}` : `<strong>${esc(mv.san)}</strong> · leída sin dudas y legal.`}</div>`;
    return `${CQ.clubNavB('v5-1')}${head}${stepper}
      ${ui.alert(dud ? 'warn' : 'ok', dud ? '⚠' : '✓', dud ? `<strong>${dud} jugadas por revisar.</strong> <span class="small">Las demás se leyeron y son legales.</span>` : '<strong>Todo revisado.</strong> <span class="small">Ya puedes publicar la partida.</span>', ui.btn('Publicar partida', 'plPublicar', { v: 'pri', disabled: !!dud }))}
      <div class="split"><div class="stack">${CQ.board(fen, { label: 'Posición antes de la jugada seleccionada', size: '' })}
        <div class="row small"><span class="mv-flag">⚠ por revisar</span><span class="mv-fix">● corregida</span><span>● leída</span></div></div>
      <div class="stack">${panel}${ui.card('Jugadas leídas', `<div class="moves" style="max-height:220px">${lista}</div>`)}
        <details class="card"><summary class="small muted" style="cursor:pointer">Ver la foto</summary><div class="scoresheet" style="margin-top:12px" aria-label="Foto de la planilla (ilustración)"><b>Planilla · mesa ${m.mesa}</b><br>${OPERA.slice(0, 14).map((s, i) => (i % 2 === 0 ? `${i / 2 + 1}. ` : '') + (LEIDO[i] || s)).join(' ')} …</div></details></div></div>`;
  }
  CQ.view({ id: 'v5-7', n: '5.7', flujo: 5, t: 'Planilla de mesa: foto o PGN', ruta: '/club/torneos/:id/rondas/:r/mesas/:b', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', navA: 'v5-1', render: planillaView });
  CQ.view({ id: 'v5-8', n: '5.8', flujo: 5, t: 'Planilla: revisión de jugadas dudosas', ruta: '/club/torneos/:id/rondas/:r/mesas/:b (estado)', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', navA: 'v5-1', render: planillaView });
  CQ.view({ id: 'v5-9', n: '5.9', flujo: 5, t: 'Planilla publicada', ruta: '/club/torneos/:id/rondas/:r/mesas/:b (estado)', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', navA: 'v5-1', render: planillaView });
  // Al saltar desde el índice de vistas, cada estado de la planilla arranca donde corresponde.
  CQ.alSaltar = Object.assign(CQ.alSaltar || {}, {
    'v5-7': () => { S.planilla = nuevaPlanilla(); },
    'v5-8': () => { S.planilla = nuevaPlanilla(); S.planilla.estado = 'revision'; },
    'v5-9': () => { S.planilla = nuevaPlanilla(); S.planilla.estado = 'publicada'; },
  });
  A.plFoto = () => {
    const P = plan(); P.estado = 'leyendo'; S.ui.plPaso = '1'; CQ.render();
    setTimeout(() => { S.ui.plPaso = '2'; CQ.render(); }, 1300);
    setTimeout(() => { P.estado = 'revision'; CQ.render(); }, 2600);
  };
  A.plPgn = () => { if (!(S.f.pgn || '').trim()) { CQ.toast('Pega el PGN de la partida', 'err'); return; } A.plFoto(); };
  A.plSel = (i) => { plan().sel = +i; CQ.render(); };
  A.plElegir = (arg) => {
    const [i, c] = arg.split('|'); const P = plan(); const mv = P.movs[+i];
    if (c !== mv.san) { CQ.toast(`Con ${c}, la jugada ${Math.floor(+i / 2) + 2} deja de ser legal. Revisa la planilla.`, 'err'); return; }
    mv.estado = 'fija'; const next = P.movs.findIndex((x) => x.estado === 'dudosa'); if (next >= 0) P.sel = next; CQ.toast('Jugada confirmada'); CQ.render();
  };
  A.plEscribir = (i) => { A.plElegir(i + '|' + (S.f.plOtra || '').trim()); };
  A.plPublicar = () => { const P = plan(); P.estado = 'publicada'; const m = T.mesa(T.t1, T.rondaActual(T.t1).n, S.params.b || 2); if (m) m.planilla = 'publicada'; CQ.toast('Partida publicada · visible en el torneo y en la pantalla'); CQ.render(); };
  A.plBorrar = () => CQ.confirm({ title: '¿Borrar la partida publicada?', text: 'Desaparece de la vista pública y puedes volver a cargar la planilla.', ok: 'Borrar', danger: true, onOk: () => { S.planilla = nuevaPlanilla(); } });

  // ================================================================ 6.1–6.2 Torneos del jugador
  CQ.view({ id: 'v6-1', n: '6.1', flujo: 6, t: 'Mis torneos', ruta: '/app/torneos', acceso: 'auth', shell: 'app', estado: 'existe', render() {
    const m = T.miMesa(T.t1, 'p1'); const vacio = CQ.vacio();
    return `${ui.pageH('Torneos', 'Donde estás inscrito y lo que viene.', ui.btn('Calendario de la Federación', 'go:v6-3', { v: 'ghost' }))}
      ${ui.card('Mis torneos', vacio ? ui.empty('♜', 'No estás inscrito en ningún torneo', 'Busca uno cerca y te inscribes en dos toques.', ui.btn('Ver torneos', 'go:v6-3', { v: 'pri' })) : `<div class="list">
        <div class="li"><span class="av" aria-hidden="true">♜</span><div class="grow"><div class="t">${T.t1.nombre}</div><div class="small muted">${T.t1.estado === 'CERRADO' ? 'Terminado' : `Ronda ${T.rondaActual(T.t1).n} · ${m ? `mesa ${m.mesa} con ${m.w === 'p1' ? 'blancas' : 'negras'}` : ''}`} · ${String(T.puntos(T.t1, 'p1')).replace('.', ',')} pts</div></div>${ui.btn('Mi mesa', 'go:v6-2:t1', { sz: 'sm', v: 'pri' })}</div>
        <div class="li"><span class="av" aria-hidden="true">✎</span><div class="grow"><div class="t">${T.t2.nombre}</div><div class="small muted">${CQ.fmtFecha(T.t2.fecha)} · inscripción confirmada</div></div>${ui.btn('Mi inscripción', 'go:v6-2:t2', { sz: 'sm' })}</div></div>`)}
      ${ui.card('Cerca de ti', CQ.lista(D.FEDERACION.slice(0, 3)).map((f) => `<div class="li"><div class="grow"><div class="t">${f.titulo}</div><div class="small muted">${CQ.fmtFecha(f.inicio)} · ${f.ciudad} · ${f.ritmo} ${f.control}</div></div>${ui.badge('Federación', 'info')}</div>`).join('') || ui.empty('♜', 'Nada cerca', 'Prueba con otra región en el calendario.'))}`;
  } });
  CQ.view({ id: 'v6-2', n: '6.2', flujo: 6, t: 'Mi inscripción y mi mesa', ruta: '/app/torneos/:id', acceso: 'auth', shell: 'app', estado: 'existe', render(ctx) {
    const t = T.byId(ctx.p.id || 't1');
    if (t.id === 't2') {
      const i = t.insc.find((x) => x.p === 'p1');
      return `${ui.pageH(t.nombre, `${CQ.fmtFecha(t.fecha)} · ${t.sede} · ${t.control}`, '', 'Torneos')}
        <div class="grid two">${ui.card('Tu inscripción', i && i.e === 'CONFIRMADA' ? `${ui.alert('ok', '✓', '<strong>Confirmada.</strong> <span class="small">Muestra este QR al llegar para acreditarte.</span>')}<div class="row" style="margin-top:12px">${ui.qr(i.codigo)}<div><div class="mono">${i.codigo}</div><p class="small muted">Llega 30 min antes · ${t.sede}</p></div></div><div style="margin-top:10px">${ui.btn('Retirarme', 'retirarme', { v: 'ghost', sz: 'sm' })}</div>`
          : i && i.e === 'PENDIENTE' ? ui.alert('warn', '…', '<strong>Por aprobar.</strong> <span class="small">La organización revisa cada inscripción; te avisamos.</span>') : `<p class="muted small">Cupo de ${t.cupo}. La organización aprueba cada inscripción.</p><div style="margin-top:10px">${ui.btn('Inscribirme', 'inscribirme', { v: 'pri' })}</div>`)}
        ${ui.card('Reglas', `<div class="list small">${[['Sistema', `${t.sistema} ${t.rondas} rondas`], ['Ritmo', t.control], ['Categorías', t.categorias], ['Válido para', 'ELO ChessQuery rápido']].map(([a, b]) => `<div class="li"><span class="grow muted">${a}</span><span>${b}</span></div>`).join('')}</div>`)}</div>`;
    }
    const m = T.miMesa(t, 'p1'); const r = T.rondaActual(t);
    return `${ui.pageH(t.nombre, `${t.sede} · ronda ${r.n} de ${t.rondas}`, ui.badge('En vivo', 'ok live', true), 'Torneos')}
      <div class="split"><div class="stack">${m ? `<div class="mesa"><div class="row between"><span class="eyebrow">Ronda ${r.n} · tu mesa</span>${m.res ? ui.badge('Resultado: ' + m.res, 'ok') : ui.badge('Por jugar', 'info')}</div>
        <div style="font:700 3em var(--f-head);line-height:1" class="num">Mesa ${m.mesa}</div>
        <div class="vs"><div class="p"><div class="small dim">Blancas</div><strong>${esc(CQ.nombre(m.w))}</strong></div><span class="dim" aria-hidden="true">vs</span><div class="p r"><div class="small dim">Negras</div><strong>${esc(CQ.nombre(m.b))}</strong></div></div>
        <p class="small muted">Juegas con <strong>${m.w === 'p1' ? 'blancas' : 'negras'}</strong>. El resultado lo carga la organización.</p></div>` : ''}
        ${ui.card('Tus partidas en este torneo', `<div class="list">${t.rondasData.map((ro) => { const x = ro.mesas.find((y) => y.w === 'p1' || y.b === 'p1'); if (!x) return ''; const riv = x.w === 'p1' ? x.b : x.w; return `<div class="li"><span class="grow small">Ronda ${ro.n} · vs ${esc(CQ.nombre(riv))} (${x.w === 'p1' ? 'B' : 'N'})</span><strong class="num">${x.res || '—'}</strong></div>`; }).join('')}</div>`)}</div>
      <div class="stack">${ui.card('Clasificación', CQ.tablaClasif(t, { max: 8 }), { extra: ui.btn('Ver todo', 'go:v6-4:t1', { sz: 'sm', v: 'ghost' }) })}</div></div>`;
  } });
  A.inscribirme = () => { T.t2.insc.push({ p: 'p1', e: 'PENDIENTE', presente: false, codigo: 'CQ-9001' }); CQ.toast('Inscripción enviada · te avisamos cuando la aprueben'); CQ.render(); };
  A.retirarme = () => CQ.confirm({ title: '¿Retirarte del torneo?', text: 'Liberas tu cupo para la lista de espera.', ok: 'Retirarme', danger: true, onOk: () => { T.t2.insc = T.t2.insc.filter((x) => x.p !== 'p1'); CQ.toast('Te retiraste del torneo'); } });
})();
