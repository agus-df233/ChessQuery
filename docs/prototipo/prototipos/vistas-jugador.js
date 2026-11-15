/* Flujos 01 (bienvenida, inicio, ficha), 02 (perfil, jugadores, amigos, ranking), 03 (partidas 1 vs 1) y 4.5 (reclamar perfil). */
(function () {
  'use strict';
  const CQ = window.CQ, S = CQ.S, D = CQ.D, ui = CQ.ui, A = CQ.acts, esc = CQ.esc, T = CQ.T;
  const RITMOS = [['bala', 'Bala', '< 3 min'], ['relampago', 'Relámpago', '3 a 7 min'], ['rapido', 'Rápido', '8 a 24 min'], ['clasico', 'Clásico', '25 min o más']];
  const CONTROLES = [['1+0', 'Bala', '1+0'], ['3+2', 'Relámpago', '3+2'], ['5+3', 'Relámpago', '5+3'], ['10+5', 'Rápido', '10+5'], ['15+10', 'Rápido', '15+10'], ['30+20', 'Clásico', '30+20']];
  const me = () => CQ.P(CQ.me());

  // ================================================================ 1.5 Bienvenida en 3 pasos
  CQ.view({ id: 'v1-5', n: '1.5', flujo: 1, t: 'Bienvenida', ruta: '/app (primer acceso)', acceso: 'auth', shell: 'app', estado: 'existe', render() {
    const paso = +(S.ui.wz || 1);
    const pasos = ['Tu ritmo', 'Tus cuentas', 'Tu región', 'Listo'];
    const head = `<div class="stack"><span class="eyebrow">Paso ${Math.min(paso, 3)} de 3</span>${ui.progress(Math.min(paso, 4) - 1, 3)}
      <div class="row small dim">${pasos.map((p, i) => `<span style="${i + 1 === paso ? 'color:var(--text);font-weight:600' : ''}">${i + 1}. ${p}</span>`).join('<span aria-hidden="true">·</span>')}</div></div>`;
    let b;
    if (paso === 1) b = `<h1 tabindex="-1">¿A qué ritmo te gusta jugar?</h1><p class="muted">Tu ELO en ChessQuery es distinto para cada ritmo. Elige el que más juegas; puedes cambiarlo después.</p>${ui.chips('wzRitmo', RITMOS, S.ui.wzRitmo || 'rapido')}`;
    if (paso === 2) b = `<h1 tabindex="-1">Junta tus ratings</h1><p class="muted">Opcional. Traemos tus ratings públicos; no pedimos contraseñas de otros sitios.</p>
      <div class="grid two">${ui.field('Usuario de Lichess', ui.input('lichess', { ph: 'tomas_rivas' }), '2 a 30 letras, números, _ o -')}${ui.field('Usuario de Chess.com', ui.input('chesscom', { ph: 'TomasR13' }))}</div>
      ${ui.field('Id de la Federación (opcional)', ui.input('fedId', { ph: '123456' }), 'Con tu consentimiento consultamos solo tu ficha.')}`;
    if (paso === 3) b = `<h1 tabindex="-1">¿Dónde juegas?</h1><p class="muted">Para mostrarte torneos y rankings de tu región.</p>${ui.field('Región', ui.select('region', CQ.REGIONES.map((r) => [r, r]), { value: 'Metropolitana' }))}`;
    if (paso === 4) b = `<h1 tabindex="-1">¡Listo, ${esc(me().nombres)}!</h1><p class="muted">Esto es lo que puedes hacer ahora:</p>
      <div class="grid three">${[['♞', 'Juega tu primera partida', 'Desafía a alguien del club', 'go:v2-2'], ['⚔', 'Crea un desafío abierto', 'Comparte un link o un QR', 'crearAbierto'], ['♜', 'Busca un torneo', 'Hay 2 cerca de ti', 'go:v6-1']].map(([g, t, s, a]) => `<button class="rolecard" ${ui.attr(a)}><span class="glyph" aria-hidden="true">${g}</span><strong>${t}</strong><span class="small muted">${s}</span></button>`).join('')}</div>`;
    return `<div class="stack lg" style="max-width:720px">${head}${b}
      <div class="row between">${paso > 1 && paso < 4 ? ui.btn('Atrás', 'ui:wz=' + (paso - 1), { v: 'ghost' }) : '<span></span>'}
        <div class="row">${paso < 3 ? ui.btn('Saltar', 'ui:wz=' + (paso + 1), { v: 'ghost' }) : ''}${paso < 4 ? ui.btn(paso === 3 ? 'Terminar' : 'Siguiente', paso === 3 ? 'wzFin' : 'ui:wz=' + (paso + 1), { v: 'pri' }) : ui.btn('Ir a mi inicio', 'wzSalir', { v: 'pri' })}</div></div></div>`;
  } });
  A.wzFin = () => { S.ui.wz = 4; S.bienvenida = true; if (S.f.lichess || S.f.chesscom) setTimeout(() => CQ.notify(D.EVENTOS_DEMO.find((e) => e.tipo === 'rating.updated')), 2500); CQ.render(); };
  A.wzSalir = () => { S.bienvenida = true; CQ.go('v1-6'); };

  // ================================================================ 1.6 Inicio
  function ratingsCard() {
    const p = me();
    return `<div class="grid three" style="gap:10px">${RITMOS.map(([k, l]) => `<div class="card" style="padding:12px 14px"><div class="row between"><span class="small muted">${l}</span>${CQ.chart.spark(D.HISTORIAL[k])}</div>
      <div class="row between" style="margin-top:4px"><strong class="num" style="font:600 1.5em var(--f-head)">${p.ratings[k]}</strong>${(() => { const d = D.HISTORIAL[k][11] - D.HISTORIAL[k][10]; return `<span class="small delta ${d >= 0 ? 'up' : 'down'} num">${d >= 0 ? '+' : '−'}${Math.abs(d)}</span>`; })()}</div></div>`).join('')}</div>
      <p class="src">Fuente: ELO ChessQuery por ritmo, al día · ${S.fichaVinculada ? 'Nacional ' + p.ratings.nacional + ' (Federación · oct-2026)' : 'sin ficha federativa vinculada'}</p>`;
  }
  function progresoCard() {
    const k = S.ui.progRitmo || 'rapido';
    return ui.card('Tu progreso · 12 meses', `${ui.seg('progRitmo', RITMOS.map(([a, b]) => [a, b]), k)}<div style="margin-top:12px">${CQ.chart.line(D.HISTORIAL[k], D.MESES, { label: 'ELO ' + k })}</div>`);
  }
  function eresTu() {
    if (!S.eresTu || S.rol !== 'jugador') return '';
    return ui.alert('info', '?', `<strong>¿Eres tú?</strong> <span class="small">Encontramos una ficha de la Federación a nombre de <strong>Tomás Rivas Lagos</strong> (Club Alfil de Ñuñoa) sin dueño. Nunca la unimos sola: confírmalo con tu id.</span>`,
      `<div class="row">${ui.btn('Es mía', 'go:v1-7', { sz: 'sm', v: 'pri' })}${ui.btn('No soy yo', 'noSoyYo', { sz: 'sm', v: 'ghost' })}</div>`);
  }
  A.noSoyYo = () => { S.eresTu = false; CQ.toast('Listo, no te la volveremos a sugerir'); CQ.render(); };
  function pendientes() {
    const g = S.game; const out = [];
    if (g && g.estado === 'EN_CURSO') out.push({ hot: true, ic: '♞', t: CQ.turno() === g.yo ? 'Te toca mover' : 'Partida en curso', s: `Contra ${CQ.nombre(g.rival)} · ${g.control} · ${CQ.fmtClock(g.clocks[g.yo])} en tu reloj`, a: [['Continuar', 'go:v3-4', 'pri']] });
    if (g && g.pendienteIn) out.push({ ic: '⚔', t: 'Matías Espinoza te desafió', s: 'Relámpago 5+3 · por rating · vence en 20 min', a: [['Aceptar', 'aceptarDesafio', 'pri'], ['Rechazar', 'rechazarDesafio', 'ghost']] });
    const m = T.miMesa(T.t1, 'p1');
    if (m && !m.res && S.rol === 'jugador') out.push({ ic: '♜', t: `Ronda ${T.rondaActual(T.t1).n}: mesa ${m.mesa} con ${m.w === 'p1' ? 'blancas' : 'negras'}`, s: `${T.t1.nombre} · contra ${CQ.nombre(m.w === 'p1' ? m.b : m.w)}`, a: [['Ver mi mesa', 'go:v6-2:t1', '']] });
    return out;
  }
  CQ.view({ id: 'v1-6', n: '1.6', flujo: 1, t: 'Inicio', ruta: '/app', acceso: 'auth', shell: 'app', estado: 'existe', fab: true, render(ctx) {
    const p = me(); const vacio = CQ.vacio();
    if (S.rol === 'taller') return `${ui.pageH(`Hola, ${esc((S.tallerNombre || 'Martina Pérez').split(' ')[0])}`, 'Estás en el taller. Entra a la sala con el código que está en la pizarra.')}
      <div class="grid two">${ui.card('Entrar a una sala', `<form class="row" data-submit="entrarSala">${ui.input('codigo', { ph: 'K7P2QX', aria: 'Código de la sala' })}${ui.btn('Entrar', null, { v: 'pri', type: 'submit' })}</form>`)}${ui.card('Mis partidas', ui.empty('♞', 'Todavía no juegas', 'Cuando el profesor te asigne un tablero, tu partida aparece aquí.'))}</div>`;
    const pend = vacio ? [] : pendientes();
    if (ctx.dir === 'b') {
      const feed = [...pend];
      if (!vacio) {
        if (S.eresTu && S.rol === 'jugador') feed.push({ ic: '?', t: '¿Esta ficha de la Federación es tuya?', s: 'Tomás Rivas Lagos · Club Alfil de Ñuñoa · nacional 1305', a: [['Es mía', 'go:v1-7', ''], ['No soy yo', 'noSoyYo', 'ghost']] });
        feed.push({ ic: '♜', t: 'Inscripciones abiertas cerca de ti', s: `${T.t2.nombre} · ${CQ.fmtFecha(T.t2.fecha)} · ${T.t2.control}`, a: [['Ver torneo', 'go:v6-2:t2', '']] });
      } else {
        feed.push({ hot: true, ic: '♞', t: 'Juega tu primera partida', s: 'Desafía a alguien del club o crea un desafío abierto.', a: [['Desafiar', 'go:v2-2', 'pri'], ['Desafío abierto', 'crearAbierto', '']] });
        feed.push({ ic: '◎', t: 'Vincula tu ficha federativa', s: 'Si tienes id de la Federación, traemos tu rating nacional.', a: [['Vincular', 'go:v1-7', '']] });
      }
      return `<div class="stack"><div><span class="eyebrow">Hoy</span><h1 tabindex="-1" style="font-size:1.5em;margin-top:4px">Hola, ${esc(p.nombres)}</h1></div>
        <div class="feed">${feed.map((f) => `<article class="feed-item ${f.hot ? 'hot' : ''}"><span class="fi-ic" aria-hidden="true">${f.ic}</span><div class="grow"><strong>${f.t}</strong><span class="small muted">${f.s}</span>
          <div class="acts">${f.a.map(([l, a, v]) => ui.btn(l, a, { v, sz: 'sm' })).join('')}</div></div></article>`).join('')}</div>
        <div class="row between"><h2 style="font-size:1.1em">Tu ELO por ritmo</h2>${ui.btn('Ver progreso', 'go:v2-1', { v: 'ghost', sz: 'sm' })}</div>
        ${vacio ? ui.empty('↗', 'Aún sin ELO', 'Tu ELO aparece después de tu primera partida por rating.') : ratingsCard()}</div>`;
    }
    return `${ui.pageH(`Hola, ${esc(p.nombres)}`, 'Lo que está pasando con tu ajedrez hoy.', ui.btn('Desafiar', 'go:v2-2', { v: 'pri' }) + ui.btn('Desafío abierto', 'crearAbierto'))}
      ${vacio ? '' : eresTu()}
      <div class="split"><div class="stack">
        ${ui.card('Te toca', pend.length ? `<div class="list">${pend.map((f) => `<div class="li"><span class="av" aria-hidden="true">${f.ic}</span><div class="grow"><div class="t">${f.t}</div><div class="small muted">${f.s}</div></div><div class="row">${f.a.map(([l, a, v]) => ui.btn(l, a, { v, sz: 'sm' })).join('')}</div></div>`).join('')}</div>` : ui.empty('♞', 'Nada pendiente', 'Juega tu primera partida: desafía a alguien del club.', ui.btn('Buscar rival', 'go:v2-2', { v: 'pri' })))}
        ${ui.card('Tu ELO por ritmo', vacio ? ui.empty('↗', 'Aún sin ELO', 'Aparece después de tu primera partida por rating.') : ratingsCard(), { extra: ui.btn('Mi perfil', 'go:v2-1', { v: 'ghost', sz: 'sm' }) })}
        ${vacio ? '' : progresoCard()}</div>
      <div class="stack">
        ${ui.card('Ficha federativa', S.fichaVinculada ? `<div class="list">${ui.ratingRow('nacional', p.ratings.nacional)}</div>` : `<p class="small muted">Vincula tu id de la Federación para ver tu rating nacional junto a los demás.</p><div style="margin-top:10px">${ui.btn('Vincular mi ficha', 'go:v1-7')}</div>`)}
        ${ui.card('Próximos torneos', CQ.lista([T.t2, ...D.FEDERACION.slice(0, 2)]).map((t) => `<div class="li"><div class="grow"><div class="t">${t.nombre || t.titulo}</div><div class="small muted">${CQ.fmtFecha(t.fecha || t.inicio)} · ${t.ciudad || t.sede} · ${t.control}</div></div>${t.id === 't2' ? ui.btn('Inscribirme', 'go:v6-2:t2', { sz: 'sm' }) : ui.badge('Federación', 'info')}</div>`).join('') || ui.empty('♜', 'Sin torneos cerca', 'Revisa el calendario de la Federación.', ui.btn('Ver calendario', 'go:v6-3')))}
        ${ui.card('Amigos en línea', CQ.lista(S.amigos).map((id) => `<div class="li">${ui.av(id)}<div class="grow"><div class="t">${esc(CQ.nombre(id))}</div><div class="small ${CQ.P(id).online ? 'delta up' : 'dim'}">${CQ.P(id).online ? '● en línea' : 'desconectado'}</div></div>${ui.btn('Desafiar', 'go:v3-2:' + id, { sz: 'sm' })}</div>`).join('') || ui.empty('♙', 'Sin amigos todavía', 'Agrega a tus compañeros de club.', ui.btn('Buscar jugadores', 'go:v2-2')))}
      </div></div>`;
  } });

  // ================================================================ 1.7 Ficha federativa y «¿Eres tú?»
  CQ.view({ id: 'v1-7', n: '1.7', flujo: 1, t: 'Ficha federativa', ruta: '/app (tarjeta)', acceso: 'auth', shell: 'app', estado: 'existe', render() {
    const p = me(); const st = S.ui.fichaEstado || (S.fichaVinculada ? 'ok' : 'form');
    const ficha = st === 'form' ? `<form class="stack" data-submit="vincularFicha">${ui.field('Id federativo', ui.input('fedId', { ph: '123456' }))}
        <label class="check"><input type="checkbox" data-model="fedOk" ${S.f.fedOk ? 'checked' : ''}><span class="small">Autorizo a ChessQuery a consultar <strong>solo mi ficha</strong> en la Federación con este id.</span></label>
        ${ui.btn('Traer mi ficha', null, { v: 'pri', type: 'submit' })}</form>`
      : st === 'cargando' ? `<div class="stack" role="status">${ui.progress(55, 100)}<p class="small muted">Trayendo tu ficha de la Federación… Te avisamos cuando llegue.</p></div>`
      : `<div class="list">${ui.ratingRow('nacional', p.ratings.nacional)}${ui.ratingRow('fideRap', p.ratings.fideRap || 1310)}</div>${ui.alert('ok', '✓', '<span class="small">Ficha vinculada. Se actualiza cuando la Federación publica una lista nueva.</span>')}`;
    return `${ui.pageH('Tu ficha federativa', 'Tu rating oficial junto a tu ELO de ChessQuery. Solo consultamos tu ficha, con tu permiso.', '', 'Volver')}
      <div class="grid two">${ui.card('Vincular con la Federación', ficha)}
      ${ui.card('¿Eres tú?', S.eresTu ? `<p class="small muted">Hay una ficha sin dueño con tu nombre. Para unirla a tu cuenta confirma tu id FIDE o federativo; si no coincide, no se une.</p>
        <div class="li"><span class="av" aria-hidden="true">TR</span><div class="grow"><div class="t">Tomás Rivas Lagos</div><div class="small muted">Club Alfil de Ñuñoa · nacional 1305 · 14 partidas de torneo</div></div></div>
        <form class="row" data-submit="reclamarFicha">${ui.input('claimId', { ph: 'Id FIDE o federativo', aria: 'Id para confirmar' })}${ui.btn('Confirmar y unir', null, { v: 'pri', type: 'submit' })}</form>` : ui.empty('✓', 'Sin sugerencias', 'No hay fichas sin dueño con tu nombre.'))}</div>`;
  } });
  A.vincularFicha = () => {
    if (!S.f.fedId || !S.f.fedOk) { CQ.toast('Escribe tu id y marca la autorización', 'err'); return; }
    S.ui.fichaEstado = 'cargando'; CQ.render();
    setTimeout(() => { S.ui.fichaEstado = 'ok'; S.fichaVinculada = true; CQ.notify({ tipo: 'rating.updated', icono: '◎', titulo: 'Llegó tu ficha de la Federación', texto: 'Nacional 1305 · lista oct-2026', ir: 'v1-7' }); }, 2200);
  };
  A.reclamarFicha = () => {
    if ((S.f.claimId || '').length < 4) { CQ.toast('Ese id no coincide con la ficha. Revisa el número.', 'err'); return; }
    S.eresTu = false; S.fichaVinculada = true; S.ui.fichaEstado = 'ok'; CQ.toast('Ficha unida a tu cuenta · tu historial de torneos ya aparece'); CQ.render();
  };

  // ================================================================ 02 · Perfil y comunidad
  CQ.view({ id: 'v2-1', n: '2.1', flujo: 2, t: 'Mi perfil', ruta: '/app/perfil', acceso: 'auth', shell: 'app', estado: 'existe', tabB: 'inicio', render() {
    const p = me(); const sync = S.ui.sync === 'on';
    return `${ui.pageH('Mi perfil', 'Lo que ven los demás y las cuentas que juntas en ChessQuery.', ui.btn('Ver como me ven', 'go:v2-7:' + p.id, { v: 'ghost' }))}
      <div class="split"><div class="stack">
        ${ui.card('Datos', `<div class="grid two">${ui.field('Nombre', `<input class="input" value="${esc(p.nombres + ' ' + p.apellidos)}" disabled aria-describedby="h-nom">`, 'Viene de tu cuenta de Google')}
          ${ui.field('Región', ui.select('pRegion', CQ.REGIONES.map((r) => [r, r]), { value: p.region }))}${ui.field('Club', ui.select('pClub', D.CLUBES.map((c) => [c.id, c.nombre]), { value: p.club }))}</div>
          <div class="field" style="margin-top:12px"><span>Ritmo preferido</span>${ui.chips('wzRitmo', RITMOS, S.ui.wzRitmo || 'rapido')}</div>
          <div class="row" style="margin-top:14px">${ui.btn('Guardar cambios', 'guardarPerfil', { v: 'pri' })}</div>`)}
        ${ui.card('Cuentas vinculadas', `<div class="grid two">${ui.field('Lichess', ui.input('lichess', { value: 'tomas_rivas' }), '2 a 30 caracteres: letras, números, _ o -')}${ui.field('Chess.com', ui.input('chesscom', { ph: 'Sin vincular' }))}</div>
          <div class="row" style="margin-top:12px">${ui.btn(sync ? 'Sincronizando…' : '⟳ Sincronizar ratings', 'sincronizar', { disabled: sync })}<span class="small dim">Última vez: hoy 09:12 · también se actualiza una vez al día</span></div>`)}
      </div><div class="stack">${ui.card('Mis ratings', CQ.perfilRatings(p))}${ui.card('Ficha federativa', S.fichaVinculada ? ui.badge('Vinculada', 'ok') : ui.btn('Vincular mi ficha', 'go:v1-7'))}</div></div>`;
  } });
  A.guardarPerfil = () => CQ.toast('Perfil guardado');
  A.sincronizar = () => {
    if (S.f.lichess && !/^[\w-]{2,30}$/.test(S.f.lichess)) { CQ.toast('El usuario de Lichess solo admite letras, números, _ o - (2 a 30)', 'err'); return; }
    S.ui.sync = 'on'; CQ.render();
    setTimeout(() => { S.ui.sync = ''; CQ.notify(D.EVENTOS_DEMO.find((e) => e.tipo === 'rating.updated')); }, 2400);
  };

  CQ.view({ id: 'v2-2', n: '2.2', flujo: 2, t: 'Jugadores', ruta: '/app/jugadores', acceso: 'auth', shell: 'app', estado: 'existe', render(ctx) {
    const q = (S.f.q ?? ctx.p.q ?? '').toLowerCase(); const fil = S.ui.jFil || 'todos';
    let rows = D.JUGADORES.filter((p) => p.id !== CQ.me()).filter((p) => !q || CQ.nombre(p).toLowerCase().includes(q));
    if (fil === 'amigos') rows = rows.filter((p) => S.amigos.includes(p.id)); if (fil === 'club') rows = rows.filter((p) => p.club === 'c1');
    rows = CQ.lista(rows);
    return `${ui.pageH('Jugadores', 'Busca por nombre. Los menores aparecen con el apellido abreviado.')}
      <div class="row">${ui.input('q', { ph: 'Nombre del jugador', aria: 'Buscar jugadores' }).replace('<input', '<input data-live style="max-width:420px"')}</div>
      ${ui.chips('jFil', [['todos', 'Todos'], ['amigos', 'Amigos'], ['club', 'Mi club']], fil)}
      ${rows.length ? `<div class="card" style="padding:4px 16px"><div class="list">${rows.map((p) => `<div class="li">${ui.av(p.id)}<div class="grow"><button class="back" style="color:var(--text);font-weight:500" data-go="v2-3:${p.id}">${p.titulo ? ui.badge(p.titulo, 'warn') + ' ' : ''}${esc(CQ.nombre(p))}</button><div class="small muted">${esc(CQ.club(p.club).nombre)} · rápido ${p.ratings.rapido} ${p.online ? '· <span class="delta up">● en línea</span>' : ''}</div></div>
        ${ui.btn('Desafiar', 'desafiar:' + p.id, { sz: 'sm' })}</div>`).join('')}</div></div>` : ui.empty('⌕', q ? `Nadie se llama «${esc(q)}»` : 'Sin jugadores', 'Revisa cómo lo escribiste o invítalo con un desafío abierto.', ui.btn('Crear desafío abierto', 'crearAbierto'))}`;
  } });

  function perfilJugador(ctx, conDesafio) {
    const p = CQ.P(ctx.p.id || 'p2'); const amigo = S.amigos.includes(p.id);
    const desafio = conDesafio && ctx.dir === 'a' ? CQ.desafioForm(p.id) : '';
    return `${ui.pageH(esc(CQ.nombre(p)), `${p.titulo ? p.titulo + ' · ' : ''}${esc(CQ.club(p.club).nombre)} · ${p.region} · ${p.categoria}`,
        `${amigo ? ui.badge('Amigos', 'ok') : ui.btn('Agregar a amigos', 'agregarAmigo:' + p.id)}${ui.btn('Desafiar', 'desafiar:' + p.id, { v: 'pri' })}`, 'Volver')}
      ${desafio ? ui.card('Desafiar a ' + esc(CQ.nombre(p, { corto: true })), desafio, { cls: '', id: 'desafio' }) : ''}
      <div class="split"><div class="stack">${ui.card('Ratings', CQ.perfilRatings(p))}</div>
      <div class="stack">${ui.card('Entre ustedes', `<div class="grid three">${ui.stat('2', 'ganaste')}${ui.stat('1', 'tablas')}${ui.stat('1', 'perdiste')}</div><div class="list" style="margin-top:8px">${D.PARTIDAS.filter((g) => g.estado === 'TERMINADA').slice(0, 2).map((g) => `<div class="li"><span class="grow small">${g.ritmo} ${g.control} · ${g.fecha}</span><strong class="num">${g.resultado}</strong></div>`).join('')}</div>`)}</div></div>`;
  }
  CQ.view({ id: 'v2-3', n: '2.3', flujo: 2, t: 'Perfil de jugador', ruta: '/app/jugadores/:id', acceso: 'auth', shell: 'app', estado: 'existe', render: (ctx) => perfilJugador(ctx, false) });
  A.agregarAmigo = (id) => { S.solicitudes.push({ de: id, dir: 'out' }); CQ.toast(`Le enviaste una solicitud a ${CQ.nombre(id)}`); CQ.render(); };

  CQ.view({ id: 'v2-4', n: '2.4', flujo: 2, t: 'Amigos', ruta: '/app/amigos', acceso: 'auth', shell: 'app', estado: 'existe', tabB: 'inicio', render() {
    const tab = S.ui.amTab || 'amigos'; const inn = S.solicitudes.filter((s) => s.dir === 'in'), out = S.solicitudes.filter((s) => s.dir === 'out');
    return `${ui.pageH('Amigos', 'Desafía rápido a quienes conoces.', ui.btn('Buscar jugadores', 'go:v2-2'))}
      ${ui.tabs('amTab', [['amigos', `Amigos (${S.amigos.length})`], ['sol', `Solicitudes${inn.length ? ` (${inn.length})` : ''}`]], tab)}
      ${tab === 'amigos' ? (CQ.lista(S.amigos).length ? `<div class="card" style="padding:4px 16px"><div class="list">${CQ.lista(S.amigos).map((id) => `<div class="li">${ui.av(id)}<div class="grow"><div class="t">${esc(CQ.nombre(id))}</div><div class="small muted">rápido ${CQ.P(id).ratings.rapido}</div></div>${ui.btn('Desafiar', 'desafiar:' + id, { sz: 'sm' })}</div>`).join('')}</div></div>` : ui.empty('♙', 'Todavía no tienes amigos', 'Busca a tus compañeros de club y envíales una solicitud.', ui.btn('Buscar jugadores', 'go:v2-2', { v: 'pri' })))
      : `<div class="grid two">${ui.card('Recibidas', CQ.lista(inn).map((s) => `<div class="li">${ui.av(s.de)}<span class="grow">${esc(CQ.nombre(s.de))}</span>${ui.btn('Aceptar', 'solAceptar:' + s.de, { sz: 'sm', v: 'pri' })}${ui.btn('Rechazar', 'solRechazar:' + s.de, { sz: 'sm', v: 'ghost' })}</div>`).join('') || '<p class="small dim">Sin solicitudes nuevas.</p>')}
          ${ui.card('Enviadas', CQ.lista(out).map((s) => `<div class="li">${ui.av(s.de)}<span class="grow">${esc(CQ.nombre(s.de))}</span>${ui.badge('Esperando', 'warn')}</div>`).join('') || '<p class="small dim">No has enviado solicitudes.</p>')}</div>`}`;
  } });
  A.solAceptar = (id) => { S.solicitudes = S.solicitudes.filter((s) => s.de !== id); S.amigos.push(id); CQ.toast(`Ahora eres amigo de ${CQ.nombre(id)}`); CQ.render(); };
  A.solRechazar = (id) => { S.solicitudes = S.solicitudes.filter((s) => s.de !== id); CQ.toast('Solicitud rechazada'); CQ.render(); };

  CQ.view({ id: 'v2-5', n: '2.5', flujo: 2, t: 'Ranking nacional', ruta: '/app/ranking', acceso: 'auth', shell: 'app', estado: 'existe', render(ctx) {
    return `${ui.pageH('Ranking', 'El mismo ranking público, con tu posición marcada.')}${CQ.rankingBody(ctx, false)}`;
  } });

  // ================================================================ 03 · Partidas 1 vs 1
  CQ.desafioForm = (rival) => `<div class="stack"><div class="field"><span>Ritmo</span>${ui.chips('dRitmo', CONTROLES.map(([c, l, s]) => [c, s, l]), S.ui.dRitmo || '10+5')}</div>
    <div class="field"><span>Color</span>${ui.chips('dColor', [['azar', 'Al azar'], ['w', 'Blancas'], ['b', 'Negras']], S.ui.dColor || 'azar')}</div>
    <label class="check"><input type="checkbox" checked data-model="dRated"><span class="small">Por rating (cambia tu ELO ${(CONTROLES.find((c) => c[0] === (S.ui.dRitmo || '10+5')) || [])[1]?.toLowerCase()})</span></label>
    <div class="row">${ui.btn('Enviar desafío', 'enviarDesafio:' + rival, { v: 'pri', block: CQ.isMobile() })}</div></div>`;
  A.desafiar = (id) => {
    if (S.dir === 'b') CQ.open({ title: 'Desafiar a ' + CQ.nombre(id, { corto: true }), body: () => CQ.desafioForm(id) });
    else CQ.go('v3-2', { id });
  };
  CQ.view({ id: 'v3-2', n: '3.2', flujo: 3, t: 'Desafiar', ruta: '/app/jugadores/:id', acceso: 'auth', shell: 'app', estado: 'existe', render(ctx) {
    if (ctx.dir === 'b' && !S.overlay && S.ui.dAuto !== ctx.p.id) { S.ui.dAuto = ctx.p.id; setTimeout(() => A.desafiar(ctx.p.id || 'p2'), 50); }
    return perfilJugador(ctx, true);
  } });
  A.enviarDesafio = (id) => {
    const c = S.ui.dRitmo || '10+5'; S.overlay = null;
    S.desafioOut = { rival: id || 'p2', control: c, color: S.ui.dColor || 'azar' };
    CQ.go('v3-3', { modo: 'enviado' });
    CQ.toast(`Desafío enviado a ${CQ.nombre(id || 'p2')} · ${c}`);
    clearTimeout(CQ._acept); CQ._acept = setTimeout(() => {
      if (S.view !== 'v3-3' || !S.desafioOut) return;
      const d = S.desafioOut; S.desafioOut = null;
      CQ.nuevaPartida(d.rival, d.control, d.color === 'b' ? 'b' : 'w');
      CQ.notify({ tipo: 'game.challenge', icono: '⚔', titulo: `${CQ.nombre(d.rival)} aceptó tu desafío`, texto: `${d.control} · la partida empezó`, ir: 'v3-4', accion: 'Jugar' });
      CQ.go('v3-4');
    }, 4000);
  };

  CQ.view({ id: 'v3-3', n: '3.3', flujo: 3, t: 'Desafío pendiente', ruta: '/app/partidas/:id', acceso: 'auth', shell: 'app', estado: 'existe', render(ctx) {
    const modo = ctx.p.modo || S.ui.dpModo || 'recibido';
    const tabs = ui.seg('dpModo', [['recibido', 'Recibido'], ['enviado', 'Enviado']], modo);
    if (modo === 'enviado') {
      const d = S.desafioOut || { rival: 'p2', control: '10+5' };
      return `${ui.pageH('Desafío enviado', '', '', 'Volver')}${tabs}<div class="card stack" style="max-width:560px;align-items:center;text-align:center">
        <div style="font-size:42px" aria-hidden="true">⚔</div><h2>Esperando a ${esc(CQ.nombre(d.rival))}</h2><p class="muted">${d.control} · por rating. Le llegó un aviso; si acepta, entras directo a la partida.</p>
        <div style="width:100%">${ui.progress(40, 100)}</div><p class="small dim">Vence en 20 minutos</p>${ui.btn('Cancelar desafío', 'cancelarDesafio', { v: 'danger' })}</div>`;
    }
    const g = S.game || {};
    return `${ui.pageH('Te desafiaron', '', '', 'Volver')}${tabs}${g.pendienteIn === false ? ui.empty('⚔', 'Sin desafíos pendientes', 'Cuando alguien te desafíe, te llega un aviso.') : `<div class="card stack" style="max-width:560px">
      <div class="row">${ui.av('p7', 'lg')}<div><h2>${esc(CQ.nombre('p7'))}</h2><div class="muted small">rápido ${CQ.P('p7').ratings.rapido} · Club Alfil de Ñuñoa</div></div></div>
      <div class="grid three">${ui.stat('5+3', 'Relámpago')}${ui.stat('Al azar', 'Color')}${ui.stat('Sí', 'Por rating')}</div>
      <p class="small dim">Si ganas: +11 · si pierdes: −7 (estimado)</p>
      <div class="row">${ui.btn('Aceptar y jugar', 'aceptarDesafio', { v: 'pri' })}${ui.btn('Rechazar', 'rechazarDesafio', { v: 'ghost' })}</div></div>`}`;
  } });
  A.cancelarDesafio = () => { S.desafioOut = null; clearTimeout(CQ._acept); CQ.toast('Cancelaste el desafío'); CQ.go('v3-1'); };
  A.aceptarDesafio = () => { if (S.game) S.game.pendienteIn = false; const pi = S.game; CQ.nuevaPartida('p7', '5+3', 'b'); S.game.pendienteIn = false; CQ.toast('Desafío aceptado · juegas con negras'); CQ.go('v3-4'); void pi; };
  A.rechazarDesafio = () => { if (S.game) S.game.pendienteIn = false; CQ.toast('Rechazaste el desafío de Matías'); CQ.render(); };

  CQ.view({ id: 'v3-1', n: '3.1', flujo: 3, t: 'Mis partidas', ruta: '/app/partidas', acceso: 'auth', shell: 'app', estado: 'existe', render(ctx) {
    const g = S.game; const vacio = CQ.vacio();
    const enCurso = !vacio && g && g.estado === 'EN_CURSO';
    const term = CQ.lista(D.PARTIDAS.filter((x) => x.estado === 'TERMINADA'));
    const acciones = ctx.dir === 'b' ? `<div class="grid three">${[['♞', 'Desafiar', 'go:v2-2'], ['⚔', 'Desafío abierto', 'crearAbierto'], ['▦', 'Entrar a una sala', 'go:v7-6']].map(([gl, l, a]) => `<button class="rolecard" style="align-items:center;text-align:center" ${ui.attr(a)}><span class="glyph" aria-hidden="true">${gl}</span><strong>${l}</strong></button>`).join('')}</div>` : '';
    return `${ui.pageH(ctx.dir === 'b' ? 'Jugar' : 'Mis partidas', 'En curso, pendientes y terminadas.', ctx.dir === 'a' ? ui.btn('Desafío abierto', 'crearAbierto') + ui.btn('Desafiar', 'go:v2-2', { v: 'pri' }) : '')}${acciones}
      ${ui.card('En curso', enCurso ? `<div class="li"><span class="av" aria-hidden="true">♞</span><div class="grow"><div class="t">Contra ${esc(CQ.nombre(g.rival))}</div><div class="small muted">${g.control} · ${CQ.turno() === g.yo ? '<strong class="delta up">te toca</strong>' : 'le toca a tu rival'}</div></div>${ui.btn('Continuar', 'go:v3-4', { v: 'pri', sz: 'sm' })}</div>` : ui.empty('♞', 'No estás jugando', 'Desafía a alguien o crea un desafío abierto.', ui.btn('Desafiar', 'go:v2-2', { v: 'pri' })))}
      ${!vacio && g && g.pendienteIn ? ui.card('Pendientes', `<div class="li"><span class="av" aria-hidden="true">⚔</span><div class="grow"><div class="t">Matías Espinoza te desafió</div><div class="small muted">5+3 · por rating</div></div>${ui.btn('Ver', 'go:v3-3', { sz: 'sm' })}</div>`) : ''}
      ${ui.card('Terminadas', term.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Rival</th><th>Ritmo</th><th class="r">Resultado</th><th class="r">ELO</th><th></th></tr></thead><tbody>${term.map((x) => {
        const riv = x.blancas === 'p1' ? x.negras : x.blancas;
        return `<tr><td>${esc(CQ.nombre(riv))}<div class="small dim">${x.fecha} · ${x.fin}</div></td><td class="muted">${x.ritmo} ${x.control}</td><td class="r num"><strong>${x.resultado}</strong></td><td class="r num ${x.delta > 0 ? 'delta up' : ''}">${x.rated ? (x.delta > 0 ? '+' : '') + x.delta : '—'}</td><td class="r">${ui.btn('Visor', 'verPartida:' + x.id, { sz: 'sm', v: 'ghost' })}</td></tr>`;
      }).join('')}</tbody></table></div>` : ui.empty('♟', 'Sin partidas terminadas', 'Tus partidas aparecen aquí con el visor.'))}`;
  } });
  A.verPartida = (id) => CQ.go('v3-5', { id });

  CQ.view({ id: 'v3-4', n: '3.4', flujo: 3, t: 'Partida en vivo', ruta: '/app/partidas/:id', acceso: 'auth', shell: 'app', estado: 'existe', render(ctx) {
    const g = CQ.juegoActual();
    if (ctx.p.reconectar && !g.reconectando && !S.ui.recoDone) { S.ui.recoDone = true; setTimeout(() => A.cortarRed(), 30); }
    if (g.estado === 'TERMINADA') return CQ.byId['v3-5'].render({ ...ctx, p: { id: 'live' } });
    const flip = g.yo === 'b'; const rivSide = g.yo === 'w' ? 'b' : 'w';
    let hints = [], sel = g.sel, check = null;
    if (g.chess && sel) hints = g.chess.moves({ square: sel, verbose: true }).map((m) => m.to);
    if (g.chess && g.chess.in_check()) { const t = g.chess.turn(); const b = g.chess.board(); b.forEach((row, ri) => row.forEach((c, fi) => { if (c && c.type === 'k' && c.color === t) check = 'abcdefgh'[fi] + (8 - ri); })); }
    const moves = g.sans.map((s, i) => (i % 2 === 0 ? `<span class="n">${i / 2 + 1}.</span>` : '') + `<button ${i === g.sans.length - 1 ? 'aria-current="true"' : ''} tabindex="-1">${esc(s)}</button>`).join('');
    const reco = g.reconectando || S.estado === 'offline';
    return `${ctx.m ? '' : ui.pageH(`Partida en vivo`, `${g.control} · por rating · ${g.espectadores} mirando`, ui.badge(reco ? 'Reconectando…' : 'En vivo', reco ? 'warn' : 'ok live', true))}
      ${reco ? ui.alert('warn', '⚠', '<strong>Reconectando…</strong> <span class="small">Tu reloj sigue en el servidor. Al volver recuperamos el estado exacto de la partida.</span>') : ''}
      ${g.tablas === 'recibida' ? ui.alert('info', '½', `<strong>${esc(CQ.nombre(g.rival))} ofrece tablas</strong>`, `<div class="row">${ui.btn('Aceptar', 'aceptarTablas', { sz: 'sm', v: 'pri' })}${ui.btn('Rechazar', 'rechazarTablas', { sz: 'sm' })}</div>`) : ''}
      <div class="split" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)">
        <div class="stack" style="gap:8px">${CQ.reloj(rivSide, g.rival)}
          ${CQ.HAS_CHESS ? CQ.board(g.chess.fen(), { act: 'sq', sel, hints, last: g.last, flip, check, label: 'Tablero de la partida. Elige una pieza y luego la casilla de destino.' }) : ui.err('No cargó el motor de reglas', 'El prototipo necesita chess.js desde cdnjs.')}
          ${CQ.reloj(g.yo, CQ.me())}
          <p class="hint">Toca una pieza y luego la casilla. Los puntos muestran las jugadas legales; el servidor valida cada jugada.</p></div>
        <div class="stack">${ui.card('Jugadas', `<div class="moves" aria-live="polite">${moves || '<span class="dim small" style="grid-column:1/-1">Todavía no hay jugadas.</span>'}</div>`)}
          <div class="row">${ui.btn(g.tablas === 'ofrecida' ? 'Tablas ofrecidas…' : '½ Ofrecer tablas', 'tablas', { disabled: g.tablas === 'ofrecida' })}${ui.btn('⚑ Abandonar', 'abandonar', { v: 'danger' })}</div>
          <details class="card"><summary class="small muted" style="cursor:pointer">Simular en el prototipo</summary><div class="row" style="margin-top:10px">${ui.btn('Rival ofrece tablas', 'tablasRecibidas', { sz: 'sm' })}${ui.btn('Cortar la conexión 3 s', 'cortarRed', { sz: 'sm' })}${ui.btn('Coronación: ir al final', 'irCoronar', { sz: 'sm' })}</div></details></div></div>`;
  } });
  A.irCoronar = () => {
    if (!CQ.HAS_CHESS) return;
    const g = CQ.juegoActual(); g.chess.load('8/1P4k1/8/8/8/8/6K1/8 w - - 0 60'); g.yo = 'w'; g.sel = 'b7'; g.last = null; g.sans = ['…'];
    CQ.toast('Posición de prueba: mueve el peón de b7 a b8', 'info'); CQ.render();
  };

  CQ.view({ id: 'v3-5', n: '3.5', flujo: 3, t: 'Partida terminada y visor', ruta: '/app/partidas/:id', acceso: 'auth', shell: 'app', estado: 'existe', render(ctx) {
    const live = ctx.p.id === 'live' && S.game;
    const x = live ? null : D.PARTIDAS.find((p) => p.id === ctx.p.id) || D.PARTIDAS[2];
    const res = live ? S.game.resultado : x.resultado, fin = live ? S.game.fin : x.fin, delta = live ? S.game.delta : x.delta;
    const riv = live ? S.game.rival : (x.blancas === 'p1' ? x.negras : x.blancas);
    const key = live ? 'live' + S.game.sans.length : x.pgn;
    const san = live ? (S.game.sans.join(' ') || 'e4') : D.PARTIDAS_PGN[x.pgn];
    const gano = /^1-0|0-1/.test(res) && delta > 0;
    const side = `<div class="card stack" style="text-align:center;align-items:center"><span class="eyebrow">${fin}</span><div style="font:700 2.2em var(--f-head)" class="num">${res}</div>
      <strong>${res === '½-½' ? 'Tablas' : gano ? 'Ganaste' : delta < 0 ? 'Perdiste' : 'Partida terminada'}</strong>
      <div class="row" style="justify-content:center">${ui.badge(`ELO rápido ${delta > 0 ? '+' : ''}${delta}`, delta > 0 ? 'ok' : delta < 0 ? 'bad' : '')}<span class="small muted num">ahora ${me().ratings.rapido + (live ? delta : 0)}</span></div>
      <div class="row" style="justify-content:center">${ui.btn('Revancha', live ? 'revancha' : 'go:v3-2:' + riv, { v: 'pri', sz: 'sm' })}${ui.btn('Descargar PGN', 'pgnDescarga', { sz: 'sm' })}</div></div>`;
    return `${ui.pageH(`Contra ${esc(CQ.nombre(riv))}`, live ? `${S.game.control} · recién terminada` : `${x.ritmo} ${x.control} · ${x.fecha}`, '', 'Volver')}${CQ.visor(key, san, { side, start: 'end' })}`;
  } });
  A.pgnDescarga = () => CQ.toast('En la app se descarga el .pgn; en el prototipo usa «Copiar PGN»', 'info');

  CQ.view({ id: 'v3-6', n: '3.6', flujo: 3, t: 'Desafío abierto', ruta: '/app/partidas', acceso: 'auth', shell: 'app', estado: 'existe', render() {
    const d = S.abierto || { control: '10+5', token: 'k2m9qa' };
    return `${ui.pageH('Desafío abierto', 'Juega quien abra el link primero. Ideal para el club o un grupo de WhatsApp.', '', 'Volver')}
      <div class="grid two">${ui.card('Comparte', `<div class="row" style="align-items:flex-start">${ui.qr('desafio-' + d.token)}<div class="stack" style="flex:1;min-width:200px">
          ${ui.field('Link', `<input class="input mono" readonly value="chessquery.cl/app/desafio/${d.token}" id="f-link" aria-label="Link del desafío">`)}
          <div class="row">${ui.btn('Copiar link', 'copiarLink', { v: 'pri', sz: 'sm' })}${ui.btn('Cancelar', 'cancelarAbierto', { v: 'ghost', sz: 'sm' })}</div><p class="small dim">${d.control} · color al azar · vence en 30 min</p></div></div>`)}
        ${ui.card('Esperando rival', `<div class="stack" role="status"><p class="muted small">Te avisamos cuando alguien lo abra y entras directo a la partida.</p>${ui.progress(30, 100)}
          <details><summary class="small muted" style="cursor:pointer">Simular en el prototipo</summary><div style="margin-top:8px">${ui.btn('Alguien abrió el desafío', 'abiertoAceptado', { sz: 'sm' })}</div></details></div>`)}</div>`;
  } });
  A.crearAbierto = () => { S.abierto = { control: S.ui.dRitmo || '10+5', token: 'k2m9qa' }; S.overlay = null; CQ.go('v3-6'); };
  A.copiarLink = () => { try { navigator.clipboard.writeText('https://chessquery.cl/app/desafio/k2m9qa').then(() => CQ.toast('Link copiado'), () => { document.getElementById('f-link').select(); CQ.toast('Selecciona y copia el link', 'info'); }); } catch (e) { CQ.toast('Selecciona y copia el link', 'info'); } };
  A.cancelarAbierto = () => { S.abierto = null; CQ.toast('Desafío abierto cancelado'); CQ.go('v3-1'); };
  A.abiertoAceptado = () => { CQ.nuevaPartida('p22', '10+5', 'w'); CQ.notify({ tipo: 'game.challenge', icono: '⚔', titulo: 'Trinidad O. abrió tu desafío', texto: '10+5 · juegas con blancas', ir: 'v3-4', accion: 'Jugar' }); CQ.go('v3-4'); };

  CQ.view({ id: 'v3-7', n: '3.7', flujo: 3, t: 'Abrir el desafío', ruta: '/app/desafio/:token', acceso: 'auth', shell: 'app', estado: 'existe', render() {
    const st = S.ui.abrirEst || 'abierto';
    if (st !== 'abierto') return `${ui.pageH('Este desafío ya no está disponible', '')}${ui.empty('⚔', st === 'tomado' ? 'Otra persona lo aceptó primero' : 'El desafío venció', 'Pídele a quien lo creó uno nuevo, o crea el tuyo.', ui.btn('Crear desafío abierto', 'crearAbierto', { v: 'pri' }))}${ui.seg('abrirEst', [['abierto', 'Abierto'], ['tomado', 'Ya aceptado'], ['vencido', 'Vencido']], st)}`;
    return `${ui.pageH('Te desafiaron con un link', '')}<div class="card stack" style="max-width:560px">
      <div class="row">${ui.av('p2', 'lg')}<div><h2>${esc(CQ.nombre('p2'))}</h2><div class="small muted">rápido ${CQ.P('p2').ratings.rapido} · Club Alfil de Ñuñoa</div></div></div>
      <div class="grid three">${ui.stat('10+5', 'Rápido')}${ui.stat('Negras', 'Tu color')}${ui.stat('Sí', 'Por rating')}</div>
      <div class="row">${ui.btn('Aceptar y jugar', 'abrirAceptar', { v: 'pri' })}${ui.btn('Ahora no', 'go:v1-6', { v: 'ghost' })}</div></div>
      ${ui.seg('abrirEst', [['abierto', 'Abierto'], ['tomado', 'Ya aceptado'], ['vencido', 'Vencido']], st)}`;
  } });
  A.abrirAceptar = () => { CQ.nuevaPartida('p2', '10+5', 'b'); CQ.go('v3-4'); };

  CQ.view({ id: 'v3-8', n: '3.8', flujo: 3, t: 'Partida: reconectando', ruta: '/app/partidas/:id (estado)', acceso: 'auth', shell: 'app', estado: 'nueva', render(ctx) {
    return CQ.byId['v3-4'].render({ ...ctx, p: { reconectar: true } });
  } });

  // ================================================================ 4.5 Reclamar perfil (lado del jugador)
  CQ.view({ id: 'v4-5', n: '4.5', flujo: 4, t: 'Reclamar perfil', ruta: '/app/reclamar/:token', acceso: 'auth', shell: 'app', estado: 'existe', tabB: 'inicio', render() {
    if (S.ui.reclamado) return `${ui.pageH('Perfil reclamado', '')}${ui.alert('ok', '✓', 'Tus partidas y torneos del Club Alfil ya están en tu cuenta. El club ve que el perfil dejó de ser provisorio.')}<div>${ui.btn('Ir a mi inicio', 'go:v1-6', { v: 'pri' })}</div>`;
    return `${ui.pageH('Club Alfil de Ñuñoa te invitó', 'Camila Fuentes te cargó en el roster del club. Reclama ese perfil para juntarlo con tu cuenta.')}
      <div class="grid two">${ui.card('Perfil del club', `<div class="li">${ui.av('p1', 'lg')}<div class="grow"><div class="t">Tomás Rivas Lagos</div><div class="small muted">Etiquetas: Sub-14 · Taller</div></div></div>
        <div class="list">${['Abierto de Primavera 2026 · en juego', 'Relámpago de Invierno · 4.º de 22', '3 partidas en sala'].map((t) => `<div class="li small">${t}</div>`).join('')}</div>`)}
      ${ui.card('¿Es tuyo?', `<p class="small muted">Al reclamarlo, el historial pasa a tu cuenta. El club conserva tu nombre en el roster; no ve tu correo.</p>
        <div class="row" style="margin-top:12px">${ui.btn('Sí, es mío', 'reclamar', { v: 'pri' })}${ui.btn('No soy yo', 'go:v1-6', { v: 'ghost' })}</div><p class="hint" style="margin-top:8px">La invitación vence el 30 nov.</p>`)}</div>`;
  } });
  A.reclamar = () => { S.ui.reclamado = true; CQ.toast('Perfil reclamado · tu historial ya está en tu cuenta'); CQ.render(); };
})();
