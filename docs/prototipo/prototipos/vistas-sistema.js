/* Flujo 08 (avisos y cuenta) y flujo 09 (sistema: 404, error, sin conexión, sin permiso, sesión y hoja de estados). */
(function () {
  'use strict';
  const CQ = window.CQ, S = CQ.S, D = CQ.D, ui = CQ.ui, A = CQ.acts, esc = CQ.esc;
  const TIPOS = [['game.challenge', 'Te desafían a una partida'], ['tournament.round.generated', 'Se publica el pareo de tu ronda'], ['game.finished', 'Termina una partida tuya'],
    ['elo.updated', 'Cambia tu ELO'], ['tournament.finished', 'Termina un torneo donde jugaste'], ['friend.request.created', 'Alguien quiere ser tu amigo']];

  // ================================================================ 08 · Avisos y cuenta
  CQ.view({ id: 'v8-1', n: '8.1', flujo: 8, t: 'Avisos en vivo', ruta: 'transversal (campana o pestaña)', acceso: 'auth', shell: 'app', estado: 'nueva', render(ctx) {
    if (ctx.dir === 'a' && !S.ui.bellAuto) { S.ui.bellAuto = true; setTimeout(() => { S.bell = true; CQ.render(); }, 60); }
    return `${ui.pageH('Así llegan los avisos', ctx.dir === 'a' ? 'Dirección A: campana con contador y panel desplegable; toast abajo a la derecha con acción.' : 'Dirección B: pestaña «Avisos» con contador; toast arriba, cerca del pulgar y de la barra de estado.')}
      <div class="grid two">${ui.card('Prueba un evento', `<p class="small muted">Cada aviso nace de un evento real del catálogo (<span class="mono">docs/events.md</span>). Respeta tus preferencias.</p>
        <div class="stack" style="margin-top:10px">${D.EVENTOS_DEMO.filter((e) => !e.rol || e.rol === S.rol).map((e) => `<button class="btn" style="justify-content:flex-start" data-act="dispararAviso" data-arg="${D.EVENTOS_DEMO.indexOf(e)}"><span aria-hidden="true">${e.icono}</span> <span class="mono small">${e.tipo}</span></button>`).join('')}</div>`)}
      ${ui.card('Reglas del patrón', `<ul class="small muted" style="margin:0;padding-left:18px;display:grid;gap:6px"><li>Un aviso dice qué pasó y ofrece la siguiente acción («Ver mi mesa», «Aceptar»).</li><li>El toast dura 6 s, se pausa con el foco y se anuncia con <span class="mono">role=status</span>.</li><li>Durante una partida en vivo no se muestran toasts, solo el contador.</li><li>Todo aviso queda en el centro de avisos, aunque se haya cerrado el toast.</li></ul>`)}</div>`;
  } });

  CQ.view({ id: 'v8-2', n: '8.2', flujo: 8, t: 'Centro de avisos', ruta: '/app/avisos', acceso: 'auth', shell: 'app', estado: 'nueva', render() {
    const fil = S.ui.avFil || 'todos';
    const items = CQ.lista(S.avisos).filter((a) => fil === 'todos' || !a.leido);
    const hoy = items.filter((a) => /ahora|min|hace/.test(a.cuando)), antes = items.filter((a) => !hoy.includes(a));
    const grupo = (t, arr) => (arr.length ? `<div class="stack" style="gap:6px"><span class="eyebrow">${t}</span><div class="card" style="padding:6px 10px"><div class="list">${arr.map((a) => CQ.avisoItem(a)).join('')}</div></div></div>` : '');
    return `${ui.pageH('Avisos', `${CQ.noLeidos()} sin leer`, `${CQ.noLeidos() ? ui.btn('Marcar todo como leído', 'leerTodo', { sz: 'sm' }) : ''}${ui.btn('Preferencias', 'go:v8-3', { sz: 'sm', v: 'ghost' })}`)}
      ${ui.chips('avFil', [['todos', 'Todos'], ['noleidos', 'Sin leer']], fil)}
      ${items.length ? grupo('Hoy', hoy) + grupo('Antes', antes) : ui.empty('◉', fil === 'todos' ? 'No tienes avisos' : 'Leíste todo', 'Aquí llegan desafíos, pareos de tus torneos y cambios de ELO.', ui.btn('Elegir qué me avisan', 'go:v8-3'))}`;
  } });

  CQ.view({ id: 'v8-3', n: '8.3', flujo: 8, t: 'Preferencias de avisos', ruta: '/app/ajustes/avisos', acceso: 'auth', shell: 'app', estado: 'nueva', tabB: 'avisos', render() {
    return `${ui.pageH('Qué te avisamos', 'Elige por dónde te llega cada aviso. El correo es el que usas para entrar.', '', 'Volver')}
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Aviso</th><th class="r">En la app</th><th class="r">Correo</th></tr></thead><tbody>${TIPOS.map(([k, l]) => {
        const p = S.prefs[k] || [true, false];
        return `<tr><td>${l}<div class="src">${k}</div></td><td class="r">${ui.toggle('pref:' + k + '|0', p[0], l + ' en la app')}</td><td class="r">${ui.toggle('pref:' + k + '|1', p[1], l + ' por correo')}</td></tr>`;
      }).join('')}</tbody></table></div>
      ${ui.card('', `<div class="li"><div class="grow"><strong>No interrumpir mis partidas</strong><div class="small muted">Durante una partida en vivo solo sube el contador.</div></div>${ui.toggle('ui:noInt=' + (S.ui.noInt === '0' ? '1' : '0'), S.ui.noInt !== '0', 'No interrumpir mis partidas')}</div>`)}`;
  } });
  A.pref = (arg) => { const [k, i] = arg.split('|'); const p = S.prefs[k] || (S.prefs[k] = [true, false]); p[+i] = !p[+i]; CQ.toast('Preferencia guardada', 'ok', { ms: 1800 }); CQ.render(); };

  CQ.view({ id: 'v8-4', n: '8.4', flujo: 8, t: 'Ajustes', ruta: '/app/ajustes', acceso: 'auth', shell: 'app', estado: 'nueva', tabB: 'inicio', render() {
    const a = S.ajustes;
    const fila = (t, s, key, opts) => `<div class="li" style="flex-wrap:wrap"><div class="grow" style="min-width:200px"><strong>${t}</strong><div class="small muted">${s}</div></div><div class="segc" role="group" aria-label="${t}">${opts.map(([v, l]) => `<button aria-pressed="${a[key] === v}" data-act="ajuste" data-arg="${key}|${v}">${l}</button>`).join('')}</div></div>`;
    return `${ui.pageH('Ajustes', 'Se guardan en este dispositivo.')}
      ${ui.card('Apariencia', `<div class="list">${fila('Tema', 'Sistema sigue la configuración de tu teléfono.', 'tema', [['sistema', 'Sistema'], ['oscuro', 'Oscuro'], ['claro', 'Claro']])}
        ${fila('Tamaño de letra', 'Más grande en toda la app.', 'letra', [['normal', 'Normal'], ['grande', 'Grande']])}
        ${fila('Movimiento', 'Quita animaciones y transiciones.', 'movimiento', [['normal', 'Normal'], ['reducido', 'Reducido']])}
        ${fila('Colores del tablero', 'Alto contraste ayuda en pantallas con reflejo.', 'tablero', [['clasico', 'Clásico'], ['contraste', 'Alto contraste']])}</div>`)}
      <div class="grid two">${ui.card('Vista previa', CQ.board('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', { last: ['b8', 'c6'], label: 'Vista previa del tablero' }))}
      ${ui.card('Idioma y región', `<div class="list small"><div class="li"><span class="grow muted">Idioma</span><span>Español (Chile)</span></div><div class="li"><span class="grow muted">Notación</span><span>Inglesa (K Q R B N) en partidas; las planillas aceptan española</span></div></div>`)}</div>`;
  } });
  A.ajuste = (arg) => { const [k, v] = arg.split('|'); S.ajustes[k] = v; CQ.render(); };

  CQ.view({ id: 'v8-5', n: '8.5', flujo: 8, t: 'Mi cuenta y privacidad', ruta: '/app/cuenta', acceso: 'auth', shell: 'app', estado: 'backend', tabB: 'inicio', render() {
    const exp = S.ui.export;
    const json = JSON.stringify({ perfil: { nombres: 'Tomás', apellidos: 'Rivas Lagos', region: 'Metropolitana', club: 'Club Alfil de Ñuñoa' }, ratings: { rapido: 1290, relampago: 1235 }, cuentas: { lichess: 'tomas_rivas' }, partidas: 42, torneos: 3, consentimientoParental: S.consentimiento }, null, 2);
    return `${ui.pageH('Mi cuenta y privacidad', 'Lo que guardamos, quién lo ve y tus derechos (Ley 21.719).')}
      ${ui.alert('info', '⛉', '<span class="small"><strong>ChessQuery no guarda contraseñas.</strong> Entras con Google; para cambiar tu clave o tu correo, hazlo en tu cuenta de Google.</span>')}
      <div class="grid two">${ui.card('Lo que guardamos', `<div class="list small">${[['Nombre y apellidos', 'tú y tu club'], ['Año de nacimiento', 'solo para la categoría'], ['Correo', 'solo tú'], ['RUT', 'solo tú; nunca a terceros'], ['Partidas, torneos y ratings', 'público']].map(([a, b]) => `<div class="li"><span class="grow">${a}</span><span class="muted">${b}</span></div>`).join('')}</div>`)}
        ${ui.card('Quién ve qué', `<p class="small muted">Los demás ven tu nombre${CQ.P('p1').menor ? ' con el apellido abreviado (eres menor de edad)' : ''}, tu club, región, categoría y ratings. Nunca tu RUT, correo, fecha de nacimiento ni género.</p><div style="margin-top:10px">${ui.btn('Ver mi perfil como lo ven', 'go:v2-7:p1', { sz: 'sm' })}</div>`)}</div>
      ${ui.card('Consentimiento parental', S.consentimiento === 'otorgado' ? ui.alert('ok', '✓', '<span class="small">Tu apoderado autorizó tu cuenta el 14 nov.</span>') : S.consentimiento === 'enviado' ? ui.alert('warn', '…', '<span class="small">Enviamos la solicitud a tu apoderado. Hasta que la acepte, tu perfil queda visible solo para tu club.</span>', ui.btn('Simular que acepta', 'consOk', { sz: 'sm' }))
        : `<p class="small muted">Tienes menos de 14 años: para que tu perfil sea público necesitamos la autorización de tu apoderado.</p><form class="row" style="margin-top:10px" data-submit="consEnviar">${ui.input('consMail', { ph: 'correo del apoderado', type: 'email', aria: 'Correo del apoderado' })}${ui.btn('Enviar solicitud', null, { type: 'submit', v: 'pri' })}</form>`)}
      ${ui.card('Descargar mis datos', exp === 'listo' ? `<p class="small muted">Este es el archivo que se descarga en la app (JSON):</p><pre class="mono small" style="overflow:auto;max-height:220px;background:var(--surface);padding:12px;border-radius:8px;margin:10px 0 0">${esc(json)}</pre>`
        : exp === 'cargando' ? `<div role="status">${ui.progress(60, 100)}<p class="small muted" style="margin-top:6px">Preparando tu archivo…</p></div>` : `<p class="small muted">Un archivo JSON con todo lo que guardamos de ti.</p><div style="margin-top:10px">${ui.btn('Descargar mis datos', 'exportar')}</div>`)}
      ${ui.card('Eliminar mi cuenta', `<p class="small muted">Borramos tus datos personales. Tus partidas quedan anónimas para no romper los torneos, y tus identificadores pasan a una lista de supresión: no te volveremos a importar desde la Federación ni FIDE.</p><div style="margin-top:10px">${ui.btn('Eliminar mi cuenta', 'eliminar', { v: 'danger' })}</div>`, { cls: '' })}`;
  } });
  A.consEnviar = () => { if (!/@/.test(S.f.consMail || '')) { CQ.toast('Escribe el correo de tu apoderado', 'err'); return; } S.consentimiento = 'enviado'; CQ.toast('Solicitud enviada a tu apoderado'); CQ.render(); };
  A.consOk = () => { S.consentimiento = 'otorgado'; CQ.toast('Tu apoderado autorizó tu cuenta'); CQ.render(); };
  A.exportar = () => { S.ui.export = 'cargando'; CQ.render(); setTimeout(() => { S.ui.export = 'listo'; CQ.toast('Tu archivo está listo'); CQ.render(); }, 1400); };
  A.eliminar = () => CQ.open({ title: 'Eliminar mi cuenta', body: () => `<p>Esto no se puede deshacer. Escribe <strong>ELIMINAR</strong> para confirmar.</p>${ui.input('elim', { aria: 'Escribe ELIMINAR' }).replace('<input', '<input data-live')}`,
    foot: () => ui.btn('Cancelar', 'close', { v: 'ghost' }) + ui.btn('Eliminar para siempre', 'eliminarOk', { v: 'danger', disabled: (S.f.elim || '').trim() !== 'ELIMINAR' }) });
  A.eliminarOk = () => { S.overlay = null; S.f.elim = ''; S.rol = 'publico'; S.hist = []; CQ.go('v1-1', {}, { replace: true }); CQ.toast('Eliminamos tu cuenta y tus datos personales'); };

  // ================================================================ 09 · Sistema
  CQ.view({ id: 'v9-1', n: '9.1', flujo: 9, t: 'Página no encontrada', ruta: '* (404)', acceso: 'pub', shell: 'pub', estado: 'nueva', render() {
    return `<div class="empty" style="padding-block:60px"><div class="glyph" aria-hidden="true" style="font-size:64px">♘</div><h1 tabindex="-1" style="font-size:1.8em">Esta jugada no existe</h1>
      <p>La dirección que abriste no lleva a ninguna página. Puede que el link esté incompleto o que el torneo ya no sea público.</p>
      <div class="row" style="justify-content:center">${ui.btn('Ir al inicio', 'go:' + CQ.defaultView(), { v: 'pri' })}${ui.btn('Ver torneos', 'go:v6-3')}</div></div>`;
  } });
  CQ.view({ id: 'v9-2', n: '9.2', flujo: 9, t: 'Error del servidor', ruta: 'cualquier vista (estado)', acceso: 'pub', shell: 'pub', estado: 'nueva', render: () => CQ.errorBody() });
  CQ.view({ id: 'v9-3', n: '9.3', flujo: 9, t: 'Sin conexión', ruta: 'transversal (estado)', acceso: 'pub', shell: 'pub', estado: 'nueva', render() {
    return `${ui.pageH('Sin conexión', 'Lo que ve la persona cuando se cae la red del club o del colegio.')}
      <div class="grid two">${ui.card('En cualquier página', `<div class="banner warn" style="border-radius:8px"><span aria-hidden="true">⚠</span><span class="grow"><strong>Sin conexión.</strong> Mostramos lo último que cargó.</span></div><p class="small muted" style="margin-top:10px">Las acciones quedan en espera y se reintentan solas. Elige «Sin conexión» en Estado (barra de demo) para verlo en cualquier vista.</p>`)}
        ${ui.card('En vivo (partida, sala, pantalla)', `${ui.alert('warn', '⚠', '<strong>Reconectando…</strong> <span class="small">El reloj sigue en el servidor; al volver se recupera el estado exacto.</span>')}<div class="row" style="margin-top:10px">${ui.btn('Ver en la partida', 'go:v3-8')}${ui.btn('Ver en la pantalla', 'verPantallaOff', { v: 'ghost' })}</div>`)}</div>`;
  } });
  A.verPantallaOff = () => { S.estado = 'offline'; CQ.go('v6-5', { id: 't1' }); };
  CQ.view({ id: 'v9-4', n: '9.4', flujo: 9, t: 'Sin permiso', ruta: '/club/** sin club', acceso: 'pub', shell: 'app', estado: 'nueva', render() {
    return `<div class="empty" style="padding-block:48px"><div class="glyph" aria-hidden="true" style="font-size:56px">♖</div><h1 tabindex="-1" style="font-size:1.6em">Esta sección es para organizadores</h1>
      <p>Para organizar torneos y salas necesitas un club. Crearlo es gratis y te hace organizador.</p>
      <div class="row" style="justify-content:center">${ui.btn('Crear mi club', 'go:v4-1', { v: 'pri' })}${ui.btn('Volver al inicio', 'go:v1-6')}</div></div>`;
  } });
  CQ.view({ id: 'v9-5', n: '9.5', flujo: 9, t: 'Sesión expirada y cerrar sesión', ruta: 'transversal', acceso: 'auth', shell: 'app', estado: 'existe', render() {
    return `${ui.pageH('Sesión', 'La sesión se renueva sola. Si no se puede, avisamos y conservamos la página.')}
      <div class="grid two">${ui.card('Sesión expirada', `<p class="small muted">Banner arriba con «Entrar de nuevo»; al volver quedas en la misma página. Antes de expirar avisamos con 2 minutos.</p><div class="row" style="margin-top:10px">${ui.btn('Simular expiración', 'setEstado:expirada')}${ui.btn('Aviso previo', 'avisoPrevio', { v: 'ghost' })}</div>`)}
        ${ui.card('Cerrar sesión', `<p class="small muted">Se confirma con un diálogo propio (no el del navegador) y, al salir, un toast «Cerraste sesión».</p><div style="margin-top:10px">${ui.btn('Cerrar sesión', 'logout', { v: 'danger' })}</div>`)}</div>`;
  } });
  A.avisoPrevio = () => CQ.toast('Tu sesión vence en 2 minutos', 'info', { sub: 'Seguimos conectados si sigues usando la app', go: 'v9-5', goLabel: 'Seguir conectado' });

  CQ.view({ id: 'v9-6', n: '9.6', flujo: 9, t: 'Hoja de estados y componentes', ruta: 'referencia', acceso: 'pub', shell: 'pub', estado: 'nueva', render() {
    return `${ui.pageH('Hoja de estados', 'Las piezas comunes en cada estado. Sirve de referencia al agente de diseño.')}
      <div class="grid two">${ui.card('Vacío con siguiente acción', ui.empty('♞', 'No estás jugando', 'Desafía a alguien o crea un desafío abierto.', ui.btn('Desafiar', null, { v: 'pri' })))}
        ${ui.card('Cargando', `<div class="stack" aria-busy="true">${ui.skel(18, '50%')}${ui.skel(12)}${ui.skel(12, '80%')}${ui.skel(80)}</div>`)}
        ${ui.card('Error con reintento', ui.err('No pudimos cargar la clasificación', 'Reintenta en unos segundos.', 'ui:x=1'))}
        ${ui.card('Alertas', `<div class="stack">${ui.alert('ok', '✓', 'Resultado guardado')}${ui.alert('warn', '⚠', '2 jugadas por revisar')}${ui.alert('info', 'ℹ', 'Inscripción por aprobar')}</div>`)}
        ${ui.card('Insignias', `<div class="row">${ui.badge('En vivo', 'ok live', true)}${ui.badge('Provisorio')}${ui.badge('Invitado', 'info')}${ui.badge('Por revisar', 'warn')}${ui.badge('Error', 'bad')}${ui.badge('FM', 'warn')}</div>`)}
        ${ui.card('Botones', `<div class="row">${ui.btn('Principal', null, { v: 'pri' })}${ui.btn('Secundario')}${ui.btn('Fantasma', null, { v: 'ghost' })}${ui.btn('Peligro', null, { v: 'danger' })}${ui.btn('Desactivado', null, { disabled: true })}</div>`)}
        ${ui.card('Capas', `<div class="row">${ui.btn('Toast de éxito', 'demoToast:ok')}${ui.btn('Toast de error', 'demoToast:err')}${ui.btn('Diálogo / hoja', 'demoDlg')}</div><p class="small dim" style="margin-top:8px">En A el diálogo es modal centrado; en B es hoja inferior (móvil) o panel lateral (web).</p>`)}
        ${ui.card('Datos', `<div class="grid two">${ui.stat('1290', 'ELO rápido', `<span class="small delta up">+14 este mes</span>`)}<div>${CQ.chart.spark(D.HISTORIAL.rapido)}</div></div><div style="margin-top:10px">${ui.progress(5, 8)}</div>`)}</div>`;
  } });
  A.demoToast = (k) => CQ.toast(k === 'err' ? 'No se pudo guardar el resultado' : 'Resultado guardado', k, { sub: k === 'err' ? 'Revisa tu conexión y vuelve a intentar' : 'Mesa 3 · 1-0' });
  A.demoDlg = () => CQ.open({ title: 'Ejemplo de diálogo', body: '<p>Contenido del diálogo. Escape lo cierra y el foco vuelve al botón.</p>', foot: ui.btn('Cancelar', 'close', { v: 'ghost' }) + ui.btn('Aceptar', 'close', { v: 'pri' }) });
})();
