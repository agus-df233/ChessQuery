/* Flujo 01 (acceso), vistas públicas del flujo 02 y del flujo 06: ranking, perfil público, torneos, pantalla y partida anotada. */
(function () {
  'use strict';
  const CQ = window.CQ, S = CQ.S, D = CQ.D, ui = CQ.ui, A = CQ.acts, esc = CQ.esc, T = CQ.T;
  const REGIONES = ['Arica y Parinacota', 'Tarapacá', 'Antofagasta', 'Atacama', 'Coquimbo', 'Valparaíso', 'Metropolitana', "O'Higgins", 'Maule', 'Ñuble', 'Biobío', 'La Araucanía', 'Los Ríos', 'Los Lagos', 'Aysén', 'Magallanes'];
  CQ.REGIONES = REGIONES;

  // ================================================================ 01 · Acceso
  CQ.view({ id: 'v1-1', n: '1.1', flujo: 1, t: 'Portada', ruta: '/', acceso: 'pub', shell: 'pub', estado: 'existe', render() {
    return `<section class="hero">
      <div class="stack lg"><span class="eyebrow">Ajedrez competitivo de Chile</span>
        <h1>Tu ficha, tus partidas y tus torneos, en un solo lugar.</h1>
        <p class="lead">ChessQuery junta el rating de la Federación, FIDE, Lichess y Chess.com con las partidas en línea y los torneos de tu club. Para jugadores sin federar y para quienes organizan.</p>
        <div class="row">${ui.btn('<span aria-hidden="true">G</span> Entrar con Google', 'go:v1-2', { v: 'pri', sz: 'lg' })}${ui.btn('Ver el ranking de Chile', 'go:v2-6', { sz: 'lg' })}</div>
        <p class="hint">ChessQuery no guarda contraseñas: entras con tu cuenta de Google.</p></div>
      <div class="stack">
        <button class="rolecard" data-act="entrarComo" data-arg="jugador"><span class="glyph" aria-hidden="true">♞</span><strong>Juego ajedrez</strong><span class="muted small">Desafía a tus amigos, sigue tu ELO por ritmo y encuentra torneos cerca.</span></button>
        <button class="rolecard" data-act="entrarComo" data-arg="organizador"><span class="glyph" aria-hidden="true">♜</span><strong>Organizo un club o un colegio</strong><span class="muted small">Roster por CSV, inscripciones, acreditación con QR, rondas y tabla en vivo.</span></button>
      </div></section>
    <section class="card"><div class="card-h"><h3>En vivo ahora</h3>${ui.badge('Ronda 3', 'ok live', true)}</div>
      <div class="row between"><div><strong>${T.t1.nombre}</strong><div class="small muted">${CQ.club(T.t1.club).nombre} · ${T.t1.jugadores.length} jugadores · ${T.t1.control}</div></div>
      <div class="row">${ui.btn('Seguir a un jugador', 'go:v6-4:t1')}${ui.btn('Pantalla del monitor', 'go:v6-5:t1', { v: 'ghost' })}</div></div></section>
    <section class="stack"><div class="row between"><h2 style="font-size:1.25em">El ajedrez chileno en cifras</h2><span class="src">Fuente: lista FIDE al 27-09-2026, federación CHI</span></div>
      <div class="grid three">${[['9.271', 'jugadores chilenos registrados en FIDE'], ['4.192', 'con rating FIDE'], ['1.828', 'activos con rating'], ['2.459', 'tienen 18 años o menos']].map(([v, l]) => `<div class="card">${ui.stat(v, l)}</div>`).join('')}</div>
      <p class="muted small">La mayoría juega en clubes y colegios sin rating oficial. ChessQuery les da uno desde la primera partida.</p></section>`;
  } });
  A.entrarComo = (r) => { S.ui.entrarComo = r; CQ.go('v1-2'); };

  CQ.view({ id: 'v1-2', n: '1.2', flujo: 1, t: 'Inicio de sesión', ruta: 'IdP (Cognito con Google)', acceso: 'pub', shell: 'bare', estado: 'existe', render(ctx) {
    return `<div class="idp-wrap"><div class="idp" role="main">
      <div class="eyebrow">Proveedor de identidad · simulado</div>
      <h1 tabindex="-1" style="font-size:1.4em">Entra a ChessQuery</h1>
      <p class="muted small">Usamos tu cuenta de Google. ChessQuery no ve ni guarda tu contraseña.</p>
      <button class="gbtn" data-act="login" data-arg="google"><span aria-hidden="true" style="font:700 18px var(--f-head);color:var(--blue)">G</span> Continuar con Google</button>
      <button class="gbtn" data-act="login" data-arg="correo"><span aria-hidden="true">✉</span> Entrar con mi correo (Entra, cuenta propia)</button>
      <div class="divider"></div>
      <p class="small muted">¿Estás en un taller sin cuenta de Google? ${ui.btn('Entrar solo con mi nombre', 'go:v1-3', { v: 'ghost', sz: 'sm' })}</p>
      ${ctx.p.volver ? ui.alert('info', 'ℹ', `<span class="small">Después de entrar vuelves a <strong>${esc(CQ.byId[ctx.p.volver].t)}</strong>.</span>`) : ''}
      ${ui.btn('Cancelar y volver', 'go:v1-1', { v: 'ghost', sz: 'sm' })}</div></div>`;
  } });
  A.login = () => {
    const volver = S.params.volver; const como = S.ui.entrarComo;
    S.rol = como === 'organizador' ? 'organizador' : 'jugador'; CQ.store.set('rol', S.rol);
    S.hist = [];
    CQ.go('v1-4', { next: volver || (S.rol === 'organizador' ? 'v4-2' : S.bienvenida ? 'v1-6' : 'v1-5') }, { replace: true });
  };

  CQ.view({ id: 'v1-3', n: '1.3', flujo: 1, t: 'Login del taller', ruta: 'IdP simulado (red local)', acceso: 'pub', shell: 'bare', estado: 'existe', render() {
    return `<div class="idp-wrap"><form class="idp" data-submit="loginTaller">
      <div class="eyebrow">Taller · red local</div>
      <h1 tabindex="-1" style="font-size:1.4em">¿Cómo te llamas?</h1>
      <p class="muted small">Escribe tu nombre y apellido. Si vuelves a entrar con el mismo nombre, recuperas tu cuenta del taller.</p>
      ${ui.field('Nombre', ui.input('tNombre', { ph: 'Martina' }))}${ui.field('Apellido', ui.input('tApellido', { ph: 'Pérez' }))}
      ${ui.btn('Entrar al taller', null, { v: 'pri', sz: 'lg', type: 'submit' })}
      <p class="hint">Solo para el taller: sin correo ni contraseña. Tu profesor ve tu nombre; el resto, tu nombre con el apellido abreviado.</p></form></div>`;
  } });
  A.loginTaller = () => {
    const n = (S.f.tNombre || '').trim(), a = (S.f.tApellido || '').trim();
    if (!n || !a) { CQ.toast('Escribe tu nombre y tu apellido para entrar', 'err'); return; }
    S.tallerNombre = `${n} ${a}`; S.rol = 'taller'; CQ.store.set('rol', 'taller'); S.hist = [];
    CQ.go('v1-4', { next: 'v7-6' }, { replace: true });
  };

  CQ.view({ id: 'v1-4', n: '1.4', flujo: 1, t: 'Conectando con tu cuenta', ruta: '/app (estado)', acceso: 'pub', shell: 'bare', estado: 'existe', render(ctx) {
    clearTimeout(CQ._conn); CQ._conn = setTimeout(() => { if (S.view === 'v1-4') CQ.go(ctx.p.next || CQ.defaultView(), {}, { replace: true }); }, 1300);
    return `<div class="idp-wrap"><div class="idp" style="align-items:center;text-align:center" role="status" aria-live="polite">
      <div style="font-size:42px" aria-hidden="true">♔</div><h1 tabindex="-1" style="font-size:1.2em">Conectando con tu cuenta…</h1>
      <div style="width:100%">${ui.progress(60, 100)}</div><p class="small muted">Validamos tu sesión con el proveedor de identidad.</p></div></div>`;
  } });

  // ================================================================ Ranking (2.5 y 2.6 comparten componente)
  CQ.rankingBody = (ctx, publico) => {
    const tipo = S.ui.rkTipo || 'fideStd';
    const cat = S.f.rkCat || 'todas', reg = S.f.rkReg || 'todas';
    let rows = D.JUGADORES.filter((p) => p.ratings[tipo] != null)
      .filter((p) => cat === 'todas' || p.categoria === cat).filter((p) => reg === 'todas' || p.region === reg)
      .sort((a, b) => b.ratings[tipo] - a.ratings[tipo]);
    rows = CQ.lista(rows);
    const me = CQ.me(); const pos = rows.findIndex((p) => p.id === me);
    const destino = publico ? 'v2-7' : 'v2-3';
    return `${ui.seg('rkTipo', [['nacional', 'Nacional'], ['fideStd', 'FIDE clásico'], ['fideRap', 'FIDE rápido'], ['fideBlz', 'FIDE blitz'], ['rapido', 'ChessQuery rápido']], tipo)}
      <div class="row">${ui.field('Categoría', ui.select('rkCat', [['todas', 'Todas'], ['Sub-10', 'Sub-10'], ['Sub-12', 'Sub-12'], ['Sub-14', 'Sub-14'], ['Todo competidor', 'Todo competidor'], ['Absoluto', 'Absoluto']], { value: 'todas' }))}
        ${ui.field('Región', ui.select('rkReg', [['todas', 'Todas las regiones'], ...REGIONES.map((r) => [r, r])], { value: 'todas' }))}</div>
      ${!publico && pos >= 0 ? ui.alert('ok', '♔', `Estás en el puesto <strong>#${pos + 1}</strong> de ${rows.length} en ${D.RATING_NOMBRE[tipo]}.`) : ''}
      ${rows.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th class="r">#</th><th>Jugador</th><th class="hide-m">Club</th><th>Categoría</th><th class="r">Rating</th></tr></thead><tbody>
        ${rows.map((p, i) => `<tr class="${p.id === me && !publico ? 'me' : ''}"><td class="r num" data-l="#">${i + 1}</td>
          <td><button class="back" style="color:var(--text);font-weight:500" data-go="${destino}:${p.id}">${p.titulo ? ui.badge(p.titulo, 'warn') + ' ' : ''}${esc(CQ.nombre(p))}</button></td>
          <td class="hide-m muted">${esc(CQ.club(p.club).nombre)}</td><td class="muted" data-l="">${p.categoria}</td><td class="r num"><strong>${p.ratings[tipo]}</strong></td></tr>`).join('')}
      </tbody></table></div>` : ui.empty('≡', 'Nadie con ese filtro', 'Prueba con otra categoría o región.', ui.btn('Quitar filtros', 'rkLimpiar'))}
      <p class="src">Fuente: ${D.PERIODOS[tipo]}. Los menores aparecen con el apellido abreviado (Ley 21.719). La categoría se calcula por año de nacimiento; la fecha no se publica.</p>`;
  };
  A.rkLimpiar = () => { S.f.rkCat = 'todas'; S.f.rkReg = 'todas'; CQ.render(); };

  CQ.view({ id: 'v2-6', n: '2.6', flujo: 2, t: 'Ranking de Chile', ruta: '/ranking', acceso: 'pub', shell: 'pub', estado: 'existe', render(ctx) {
    return `${ui.pageH('Ranking de Chile', 'Sin cuenta. Para abrir desde un QR en el club o en un torneo.')}${CQ.rankingBody(ctx, true)}`;
  } });

  // ================================================================ 2.7 Perfil público (backend listo, sin UI)
  CQ.perfilRatings = (p) => `<div class="list">${['nacional', 'fideStd', 'fideRap', 'fideBlz', 'rapido', 'relampago', 'lichess', 'chesscom'].filter((k) => p.ratings[k] != null).map((k) => ui.ratingRow(k, p.ratings[k])).join('')}</div>`;
  CQ.view({ id: 'v2-7', n: '2.7', flujo: 2, t: 'Perfil público', ruta: '/jugadores/:id', acceso: 'pub', shell: 'pub', estado: 'backend', render(ctx) {
    const p = CQ.P(ctx.p.id || 'p2');
    return `${ui.pageH(esc(CQ.nombre(p)), `${p.titulo ? p.titulo + ' · ' : ''}${esc(CQ.club(p.club).nombre)} · ${p.region} · ${p.categoria}`, ui.btn('Seguir en torneos', 'seguir:' + p.id) + (S.rol !== 'publico' ? ui.btn('Desafiar', 'go:v3-2:' + p.id, { v: 'pri' }) : ''), 'Volver')}
      <div class="split"><div class="stack">${ui.card('Ratings', CQ.perfilRatings(p))}
        ${ui.card('Rápido en ChessQuery · 12 meses', CQ.chart.line(D.HISTORIAL.rapido.map((v) => v - 1290 + p.ratings.rapido), D.MESES, { label: 'Rating rápido de ' + CQ.nombre(p) }))}</div>
      <div class="stack">${ui.card('Torneos recientes', `<div class="list">${[[T.t1.nombre, 'en juego'], ['Relámpago de Invierno', '4.º de 22'], ['Escolar Comunal Ñuñoa', '2.º de 30']].map(([n, r]) => `<div class="li"><span class="grow">${n}</span><span class="muted small">${r}</span></div>`).join('')}</div>`)}
        ${ui.alert('info', '⛉', '<span class="small">En perfiles públicos no mostramos RUT, email, fecha de nacimiento ni género. Si es menor de edad, mostramos el apellido abreviado.</span>')}</div></div>`;
  } });
  A.seguir = (id) => {
    if (!S.siguiendo.includes(id)) S.siguiendo.push(id); CQ.store.set('siguiendo', S.siguiendo);
    CQ.toast(`Sigues a ${CQ.nombre(id)} · lo verás en cada torneo público`); CQ.render();
  };
  A.dejarSeguir = (id) => { S.siguiendo = S.siguiendo.filter((x) => x !== id); CQ.store.set('siguiendo', S.siguiendo); CQ.toast('Dejaste de seguir a ' + CQ.nombre(id)); CQ.render(); };

  // ================================================================ 06 · Torneos públicos
  CQ.view({ id: 'v6-3', n: '6.3', flujo: 6, t: 'Torneos', ruta: '/torneos', acceso: 'pub', shell: 'pub', estado: 'existe', render() {
    const tab = S.ui.ptTab || 'club';
    const reg = S.f.fedReg || 'todas', rit = S.ui.fedRit || 'todos';
    const fed = CQ.lista(D.FEDERACION).filter((f) => (reg === 'todas' || f.region === reg) && (rit === 'todos' || f.ritmo === rit));
    return `${ui.pageH('Torneos', 'Torneos de clubes en ChessQuery y el calendario público de la Federación.')}
      ${ui.tabs('ptTab', [['club', 'En ChessQuery'], ['fed', 'Calendario de la Federación']], tab)}
      ${tab === 'club' ? `<div class="grid two">${CQ.lista(T.lista).map((t) => `<div class="card stack"><div class="row between"><strong>${t.nombre}</strong>${t.estado === 'EN_JUEGO' ? ui.badge('En vivo · ronda ' + T.rondaActual(t).n, 'ok live', true) : ui.badge('Inscripción abierta', 'info')}</div>
          <div class="small muted">${CQ.club(t.club).nombre} · ${t.sede} · ${CQ.fmtFecha(t.fecha)} · ${t.sistema} ${t.rondas} rondas · ${t.control}</div>
          <div class="row">${ui.btn(t.estado === 'EN_JUEGO' ? 'Ver en vivo' : 'Ver e inscribirme', 'go:v6-4:' + t.id, { v: 'pri', sz: 'sm' })}${t.estado === 'EN_JUEGO' ? ui.btn('Pantalla', 'go:v6-5:' + t.id, { sz: 'sm', v: 'ghost' }) : ''}</div></div>`).join('') || ui.empty('♜', 'No hay torneos publicados', 'Cuando un club publique uno, aparece aquí.')}</div>`
      : `<div class="row">${ui.field('Región', ui.select('fedReg', [['todas', 'Todas'], ...REGIONES.map((r) => [r, r])], { value: 'todas' }))}</div>
        ${ui.chips('fedRit', [['todos', 'Todos'], ['Rápido', 'Rápido'], ['Clásico', 'Clásico'], ['Blitz', 'Blitz']], rit)}
        ${fed.length ? `<div class="list card">${fed.map((f) => `<div class="li"><div class="av" aria-hidden="true" style="border-radius:10px;font-size:12px">${CQ.fmtFecha(f.inicio).replace(' ', '<br>')}</div>
          <div class="grow"><div class="t">${f.titulo}</div><div class="small muted">${f.ciudad}, ${f.region} · ${f.ritmo} ${f.control} · ${f.rondas} rondas</div></div>
          <div class="row" style="gap:4px">${f.nacional ? ui.badge('ELO nacional', 'ok') : ''}${f.fide ? ui.badge('FIDE', 'info') : ''}</div></div>`).join('')}</div>` : ui.empty('♜', 'Sin torneos con ese filtro', 'Prueba otra región o ritmo.')}
        <p class="src">Fuente: calendario público de la Federación (evento federation.tournament.published), actualizado a diario.</p>`}`;
  } });

  CQ.tablaClasif = (t, o = {}) => {
    const rows = CQ.lista(T.clasificacion(t)); const me = S.rol !== 'publico' ? CQ.me() : null;
    if (!rows.length) return ui.empty('≡', 'Sin resultados todavía', 'La tabla aparece con el primer resultado cargado.');
    return `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th class="r">#</th><th>Jugador</th><th class="r">Pts</th><th class="r hide-m">Buchholz</th><th class="r hide-m">S-B</th></tr></thead><tbody>
      ${rows.slice(0, o.max || 99).map((r, i) => `<tr class="${r.p === me || S.siguiendo.includes(r.p) && o.seguir ? 'me' : ''}"><td class="r num">${i + 1}</td><td>${esc(CQ.nombre(r.p))} <span class="dim small num">${r.elo}</span></td><td class="r num"><strong>${String(r.pts).replace('.', ',')}</strong></td><td class="r num hide-m">${String(r.bh).replace('.', ',')}</td><td class="r num hide-m">${String(r.sb).replace('.', ',')}</td></tr>`).join('')}</tbody></table></div>
      <p class="src">Desempates: Buchholz y Sonneborn-Berger.</p>`;
  };
  CQ.tarjetasMesas = (t, ronda, o = {}) => `<div class="grid two" style="gap:10px">${CQ.lista(T.ordenMesas(ronda)).map((m) => {
    const fresh = t.fresh && t.fresh.r === ronda.n && t.fresh.b === m.mesa;
    const seg = S.siguiendo.includes(m.w) || S.siguiendo.includes(m.b);
    return `<div class="card" style="padding:12px 14px;${fresh ? 'animation:fresh 2.4s;' : ''}${seg && o.seguir ? 'border-color:var(--accent)' : ''}"><div class="row between"><span class="eyebrow">Mesa ${m.mesa}</span>
      ${m.res ? `<strong class="num">${m.res}</strong>` : ui.badge('Jugando', 'info')}</div>
      <div class="small" style="margin-top:6px"><span aria-hidden="true">♔</span> ${esc(CQ.nombre(m.w))}<br><span aria-hidden="true">♚</span> ${esc(CQ.nombre(m.b))}</div>
      ${m.planilla === 'publicada' ? `<div style="margin-top:8px">${ui.btn('Ver partida anotada', `goPartidaAnotada:${t.id}|${ronda.n}|${m.mesa}`, { sz: 'sm', v: 'ghost' })}</div>` : ''}</div>`;
  }).join('') || ui.empty('♜', 'Sin pareo publicado', 'El pareo aparece cuando la organización genera la ronda.')}</div>`;
  A.goPartidaAnotada = (arg) => { const [t, r, b] = arg.split('|'); CQ.go('v6-6', { id: t, r: +r, b: +b }); };

  CQ.view({ id: 'v6-4', n: '6.4', flujo: 6, t: 'Torneo público y seguir a un jugador', ruta: '/torneos/:id', acceso: 'pub', shell: 'pub', estado: 'existe', render(ctx) {
    const t = T.byId(ctx.p.id || 't1');
    if (t.estado === 'INSCRIPCION') return `${ui.pageH(t.nombre, `${CQ.club(t.club).nombre} · ${t.sede} · ${CQ.fmtFecha(t.fecha)} · ${t.control}`, '', 'Volver')}
      <div class="split">${ui.card('Inscripción abierta', `<p class="muted">Cupo de ${t.cupo} · ${t.categorias} · la organización aprueba cada inscripción.</p><div class="row" style="margin-top:12px">${ui.btn('Inscribirme', S.rol === 'publico' ? 'go:v1-2' : 'go:v6-2:t2', { v: 'pri' })}</div>`)}
      ${ui.card('Compartir', `<div class="row">${ui.qr('torneo-' + t.id)}<p class="small muted" style="max-width:24ch">Escanéalo para abrir la inscripción desde el celular.</p></div>`)}</div>`;
    const tab = S.ui.pubTab || 'mesas'; const r = +(S.ui.pubRonda || T.rondaActual(t).n); const ronda = t.rondasData[r - 1];
    const q = (S.f.segQ || '').toLowerCase();
    const res = q.length > 1 ? t.jugadores.filter((p) => CQ.nombre(p).toLowerCase().includes(q)) : [];
    return `${ui.pageH(t.nombre, `${CQ.club(t.club).nombre} · ${t.sede} · ${t.sistema} ${t.rondas} rondas · ${t.control}`, `${t.estado === 'CERRADO' ? ui.badge('Terminado', '') : ui.badge('En vivo', 'ok live', true)}${ui.btn('Pantalla del monitor', 'go:v6-5:' + t.id, { sz: 'sm', v: 'ghost' })}`, 'Volver')}
      <div class="split"><div class="stack">${ui.tabs('pubTab', [['mesas', 'Mesas'], ['tabla', 'Clasificación']], tab)}
        ${tab === 'mesas' ? `${ui.seg('pubRonda', t.rondasData.map((x) => [String(x.n), 'Ronda ' + x.n]), String(r))}${CQ.tarjetasMesas(t, ronda, { seguir: true })}` : CQ.tablaClasif(t, { seguir: true })}</div>
      <div class="stack">${ui.card('Seguir a un jugador', `<p class="small muted">Para apoderados y público: sin cuenta. Lo guardamos solo en este dispositivo.</p>
          <div style="margin-top:10px">${ui.input('segQ', { ph: 'Escribe un nombre', aria: 'Buscar jugador del torneo' }).replace('<input', '<input data-live')}</div>
          ${res.length ? `<div class="list">${res.slice(0, 5).map((p) => `<div class="li"><span class="grow">${esc(CQ.nombre(p))}</span>${S.siguiendo.includes(p) ? ui.badge('Siguiendo', 'ok') : ui.btn('Seguir', 'seguir:' + p, { sz: 'sm' })}</div>`).join('')}</div>` : q.length > 1 ? '<p class="small dim">Nadie con ese nombre en este torneo.</p>' : ''}`)}
        ${ui.card('Siguiendo', CQ.lista(S.siguiendo).filter((p) => t.jugadores.includes(p)).map((p) => {
          const m = T.miMesa(t, p); const pts = T.puntos(t, p);
          return `<div class="li"><div class="grow"><div class="t">${esc(CQ.nombre(p))}</div><div class="small muted">${String(pts).replace('.', ',')} pts · ${m ? `ronda ${T.rondaActual(t).n}, mesa ${m.mesa} con ${m.w === p ? 'blancas' : 'negras'} vs ${esc(CQ.nombre(m.w === p ? m.b : m.w))}${m.res ? ' · ' + m.res : ''}` : ''}</div></div>${ui.btn('Quitar', 'dejarSeguir:' + p, { sz: 'sm', v: 'ghost' })}</div>`;
        }).join('') || ui.empty('♙', 'No sigues a nadie', 'Busca un nombre arriba para ver su mesa y sus resultados.'))}</div></div>`;
  } });

  // ================================================================ 6.5 Pantalla del monitor
  CQ.view({ id: 'v6-5', n: '6.5', flujo: 6, t: 'Pantalla del monitor', ruta: '/torneos/:id/pantalla', acceso: 'pub', shell: 'bare', estado: 'existe', render(ctx) {
    const t = T.byId(ctx.p.id || 't1'); if (t.estado === 'INSCRIPCION') return '<div class="screen"><div class="sc-h"><h1>Torneo sin comenzar</h1></div></div>';
    const paneles = t.estado === 'CERRADO' ? ['podio', 'tabla'] : ['mesas', 'tabla', 'destacada', 'qr'];
    const i = (S.ui.scrPanel || 0) % paneles.length; const p = paneles[i];
    const ronda = T.rondaActual(t); const off = S.estado === 'offline';
    let b = '';
    if (p === 'mesas') b = `<table><thead><tr><th>Mesa</th><th>Blancas</th><th>Res.</th><th>Negras</th></tr></thead><tbody>${T.ordenMesas(ronda).map((m) => `<tr class="${t.fresh && t.fresh.b === m.mesa ? 'fresh' : ''}"><td>${m.mesa}</td><td>${esc(CQ.nombre(m.w))}</td><td><strong>${m.res || '–'}</strong></td><td>${esc(CQ.nombre(m.b))}</td></tr>`).join('')}</tbody></table>`;
    if (p === 'tabla') b = `<table><thead><tr><th>#</th><th>Jugador</th><th>Pts</th><th>Bh</th></tr></thead><tbody>${T.clasificacion(t).slice(0, 10).map((r, k) => `<tr><td>${k + 1}</td><td>${esc(CQ.nombre(r.p))}</td><td><strong>${String(r.pts).replace('.', ',')}</strong></td><td>${String(r.bh).replace('.', ',')}</td></tr>`).join('')}</tbody></table>`;
    if (p === 'destacada') b = `<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:3cqi;align-items:center"><div>${CQ.board(CQ.fensFromSan(D.PARTIDAS_PGN.opera).fens[(S.ui.scrPly || 0) % 34], { size: 'lg', coords: false, label: 'Partida destacada' })}</div><div style="font-size:clamp(14px,2.4cqi,36px)"><div style="color:var(--s-dim)">Partida destacada · mesa 1</div><strong>${esc(CQ.nombre(ronda.mesas[0].w))}</strong><br>vs ${esc(CQ.nombre(ronda.mesas[0].b))}<p style="color:var(--s-dim);margin-top:1em;font-size:.7em">Transcrita de la planilla y revisada por la organización</p></div></div>`;
    if (p === 'qr') b = `<div style="display:flex;gap:4cqi;align-items:center;justify-content:center;height:100%;flex-wrap:wrap">${ui.qr('seguir-' + t.id).replace('132px;height:132px', '')}<div style="font-size:clamp(16px,3cqi,46px);max-width:18ch"><strong>Sigue a tu jugador desde el celular</strong><p style="color:var(--s-dim);font-size:.6em;margin-top:.5em">Sin cuenta. Escanea y escribe su nombre.</p></div></div>`;
    if (p === 'podio') { const c = T.clasificacion(t); b = `<div class="podium">${[[1, 'p2'], [0, 'p1'], [2, 'p3']].map(([k, cls]) => `<div class="pl ${cls}"><span class="nm">${esc(CQ.nombre(c[k].p))}</span><span style="color:var(--s-dim)">${String(c[k].pts).replace('.', ',')} pts</span><div class="blk">${k + 1}</div></div>`).join('')}</div>`; }
    return `<div class="screen ${S.ui.scrModo === 'proyector' ? 'proy' : ''}" style="position:relative">
      <div class="ctrls">${['tv', 'proyector'].map((m) => `<button data-act="ui" data-arg="scrModo=${m}" aria-pressed="${(S.ui.scrModo || 'tv') === m}">${m === 'tv' ? 'TV' : 'Proyector'}</button>`).join('')}<button data-act="scrPausa">${S.ui.scrPausa ? '▶ Seguir' : '❚❚ Pausa'}</button><button data-act="back">Salir</button></div>
      <div class="sc-h"><h1 tabindex="-1">${t.nombre}</h1>${off ? `<span class="badge bad">Reconectando… los datos pueden no estar al día</span>` : `<span class="badge ok live"><i class="dot"></i>${t.estado === 'CERRADO' ? 'Final' : 'Ronda ' + ronda.n + ' · en vivo'}</span>`}</div>
      <div class="sc-b">${b}</div>
      <div class="pager"><div class="pdots">${paneles.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div><span>${{ mesas: 'Mesas de la ronda', tabla: 'Clasificación', destacada: 'Partida destacada', qr: 'Seguir a un jugador', podio: 'Podio' }[p]}</span><span style="margin-left:auto">chessquery.cl/torneos · ${CQ.club(t.club).nombre}</span></div></div>`;
  } });
  A.scrPausa = () => { S.ui.scrPausa = !S.ui.scrPausa; CQ.render(); };
  setInterval(() => {
    if (S.view !== 'v6-5' || S.ui.scrPausa || S.overlay) return;
    S.ui.scrTick = (S.ui.scrTick || 0) + 1; S.ui.scrPly = (S.ui.scrPly || 0) + 1;
    if (S.ui.scrTick % 7 === 0) S.ui.scrPanel = (S.ui.scrPanel || 0) + 1;
    CQ.render();
  }, 1000);

  // ================================================================ 6.6 Partida anotada pública
  CQ.view({ id: 'v6-6', n: '6.6', flujo: 6, t: 'Partida anotada', ruta: '/torneos/:id/partidas/:r/:b', acceso: 'pub', shell: 'pub', estado: 'existe', render(ctx) {
    const t = T.byId(ctx.p.id || 't1'); const r = ctx.p.r || 3; const m = T.mesa(t, r, ctx.p.b || 1) || T.rondaActual(t).mesas[0];
    return `${ui.pageH(`${esc(CQ.nombre(m.w))} – ${esc(CQ.nombre(m.b))}`, `${t.nombre} · ronda ${r} · mesa ${m.mesa} · ${m.res || '1-0'}`, '', 'Volver al torneo')}
      ${CQ.visor('anotada', D.PARTIDAS_PGN.opera, { side: ui.alert('info', '✎', '<span class="small">Transcrita de la planilla en papel y revisada por la organización. Puede tener diferencias menores con la partida jugada.</span>') })}`;
  } });
})();
