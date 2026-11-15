/* Núcleo del prototipo: estado, registro de vistas, navegación por hash, shells A y B,
   diálogos/hojas, toasts, avisos y barra de demo. Sin framework: plantillas de texto y delegación de eventos. */
(function () {
  'use strict';
  const D = window.CQ_DATA;
  const CQ = (window.CQ = { D, views: [], byId: {}, acts: {}, ui: {} });

  // ---------------------------------------------------------------- almacenamiento por visitante
  const store = {
    get(k, d) { try { const v = localStorage.getItem('cqproto.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('cqproto.' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
  };
  CQ.store = store;

  // ---------------------------------------------------------------- estado
  const S = (CQ.S = {
    dir: store.get('dir', 'a'), frame: store.get('frame', 'web'), rol: store.get('rol', 'jugador'), estado: 'normal',
    view: 'v1-6', params: {}, hist: [], drawer: false, bell: false, overlay: null, toasts: [], f: {}, ui: {},
    avisos: D.AVISOS_INICIALES.map((a) => ({ ...a })),
    ajustes: { tema: 'sistema', letra: 'normal', movimiento: 'normal', tablero: 'clasico' },
    prefs: { 'game.challenge': [true, true], 'tournament.round.generated': [true, true], 'elo.updated': [true, false],
      'friend.request.created': [true, false], 'tournament.finished': [true, true], 'game.finished': [true, false] },
    tallerNombre: '', bienvenida: false, fichaVinculada: false, eresTu: true, consentimiento: 'pendiente',
    tieneClub: true, plan: 'FREE', amigos: ['p4', 'p10', 'p22'], solicitudes: [{ de: 'p8', dir: 'in' }, { de: 'p17', dir: 'out' }],
    siguiendo: store.get('siguiendo', ['p1']),
  });
  CQ.me = () => (S.rol === 'organizador' ? 'p25' : 'p1');
  CQ.isMobile = () => S.frame === 'movil' || window.innerWidth < 520;

  // ---------------------------------------------------------------- utilidades
  const esc = (CQ.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  CQ.P = (id) => D.JUGADORES.find((j) => j.id === id);
  CQ.club = (id) => D.CLUBES.find((c) => c.id === id);
  // Nombre que ve un tercero: menores con el apellido abreviado (PublicNames)
  CQ.nombre = (id, opts = {}) => {
    const p = typeof id === 'string' ? CQ.P(id) : id;
    if (!p) return '—';
    if (S.rol !== 'publico' && !CQ.ctxPublico && p.id === CQ.me()) return opts.corto ? p.nombres : `${p.nombres} ${p.apellidos}`;
    if (p.menor) return `${p.nombres} ${p.apellidos[0]}.`;
    const ap = opts.corto ? p.apellidos.split(' ')[0] : p.apellidos.split(' ')[0];
    return `${p.titulo ? p.titulo + ' ' : ''}${p.nombres} ${ap}`;
  };
  CQ.ini = (id) => { const p = CQ.P(id); return p ? p.nombres[0] + p.apellidos[0] : '?'; };
  CQ.vacio = () => S.estado === 'vacio';
  CQ.lista = (arr) => (CQ.vacio() ? [] : arr);
  CQ.fmtFecha = (iso) => { const d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }); };

  // ---------------------------------------------------------------- componentes de interfaz
  const ui = CQ.ui;
  ui.btn = (label, act, o = {}) => `<button type="${o.type || 'button'}" class="btn ${o.v || ''} ${o.sz || ''} ${o.block ? 'block' : ''}" ${act ? attr(act) : ''} ${o.disabled ? 'disabled' : ''} ${o.aria || ''}>${label}</button>`;
  function attr(a) {
    if (a.startsWith('go:')) return `data-go="${esc(a.slice(3))}"`;
    const [n, ...rest] = a.split(':');
    return `data-act="${esc(n)}"${rest.length ? ` data-arg="${esc(rest.join(':'))}"` : ''}`;
  }
  ui.attr = attr;
  ui.badge = (t, k = '', dot) => `<span class="badge ${k}">${dot ? '<i class="dot"></i>' : ''}${t}</span>`;
  ui.card = (title, body, o = {}) => `<section class="card ${o.cls || ''}" ${o.id ? `id="${o.id}"` : ''}>${title ? `<div class="card-h"><h3>${title}</h3>${o.extra || ''}</div>` : ''}${body}</section>`;
  ui.empty = (glyph, title, text, cta) => `<div class="empty"><div class="glyph" aria-hidden="true">${glyph}</div><h3>${title}</h3><p>${text}</p>${cta || ''}</div>`;
  ui.skel = (h = 16, w = '100%') => `<div class="skel" style="height:${h}px;width:${w}"></div>`;
  ui.err = (title, text, retry) => `<div class="alert err" role="alert"><span aria-hidden="true">⚠</span><div class="grow"><strong>${title}</strong><p class="small">${text}</p></div>${retry ? ui.btn('Reintentar', retry, { sz: 'sm' }) : ''}</div>`;
  ui.alert = (k, icon, html, extra = '') => `<div class="alert ${k}"><span aria-hidden="true">${icon}</span><div class="grow">${html}</div>${extra}</div>`;
  ui.tabs = (key, items, cur) => `<div class="tabs" role="tablist">${items.map(([v, l]) => `<button role="tab" aria-selected="${v === cur}" data-act="ui" data-arg="${key}=${v}">${l}</button>`).join('')}</div>`;
  ui.seg = (key, items, cur) => `<div class="segc" role="group">${items.map(([v, l]) => `<button aria-pressed="${v === cur}" data-act="ui" data-arg="${key}=${v}">${l}</button>`).join('')}</div>`;
  ui.chips = (key, items, cur) => `<div class="chips" role="group">${items.map(([v, l, s]) => `<button class="chip" aria-pressed="${v === cur}" data-act="ui" data-arg="${key}=${v}">${l}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>`;
  ui.field = (label, inner, hint) => `<div class="field">${label ? `<label>${label}</label>` : ''}${inner}${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
  ui.input = (model, o = {}) => `<input class="input" id="f-${model}" data-model="${model}" value="${esc(S.f[model] ?? o.value ?? '')}" placeholder="${esc(o.ph || '')}" ${o.type ? `type="${o.type}"` : ''} ${o.aria ? `aria-label="${esc(o.aria)}"` : ''}>`;
  ui.select = (model, opts, o = {}) => `<select class="input" id="f-${model}" data-model="${model}" ${o.aria ? `aria-label="${esc(o.aria)}"` : ''}>${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(S.f[model] ?? o.value) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  ui.toggle = (act, on, label) => `<button class="toggle" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" ${attr(act)}></button>`;
  ui.progress = (v, max, cls = '') => `<div class="progress ${cls}" role="progressbar" aria-valuenow="${v}" aria-valuemax="${max}"><i style="width:${Math.min(100, (v / max) * 100)}%"></i></div>`;
  ui.stat = (v, l, extra = '') => `<div class="stat"><span class="v">${v}</span><span class="l">${l}</span>${extra}</div>`;
  ui.av = (id, cls = '') => `<span class="av ${cls}" aria-hidden="true">${CQ.ini(id)}</span>`;
  ui.pageH = (title, sub, actions = '', back) => `${back ? `<button class="back" data-act="back">← ${back}</button>` : ''}<div class="page-h"><div><h1 tabindex="-1">${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="row">${actions}</div>` : ''}</div>`;
  ui.qr = (txt, size = 25) => {
    // QR simulado: patrón determinista con los tres buscadores; sirve de maqueta, no se puede escanear.
    const r = D.seeded([...txt].reduce((a, c) => a + c.charCodeAt(0) * 7, 13));
    let rects = '';
    const finder = (x, y) => { rects += `<rect x="${x}" y="${y}" width="7" height="7"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" style="fill:oklch(99% 0 0)"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3"/>`; };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const inF = (x < 8 && y < 8) || (x > size - 9 && y < 8) || (x < 8 && y > size - 9);
      if (!inF && r() > 0.52) rects += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    }
    finder(0, 0); finder(size - 7, 0); finder(0, size - 7);
    return `<span class="qr" role="img" aria-label="Código QR (simulado) de ${esc(txt)}"><svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">${rects}</svg></span>`;
  };
  ui.ratingRow = (key, val, extra = '') => `<div class="li"><div class="grow"><div class="t">${D.RATING_NOMBRE[key]}</div><div class="src">Fuente: ${D.PERIODOS[key]}</div></div>${extra}<strong class="num" style="font:600 1.3em var(--f-head)">${val ?? '—'}</strong></div>`;

  // ---------------------------------------------------------------- vistas
  CQ.view = (def) => { CQ.views.push(def); CQ.byId[def.id] = def; };
  CQ.go = (id, params = {}, opts = {}) => {
    if (!CQ.byId[id]) id = 'v9-1';
    if (!opts.replace && S.view !== id) S.hist.push([S.view, S.params]);
    S.view = id; S.params = params; S.drawer = false; S.bell = false; S.overlay = null;
    S.ui.navd = true;
    try { history.replaceState(null, '', '#' + S.dir + '-' + id); } catch (e) { location.hash = S.dir + '-' + id; }
    render();
  };
  CQ.back = () => { const h = S.hist.pop(); if (h) { S.view = h[0]; S.params = h[1]; S.overlay = null; render(); } else CQ.go(defaultView()); };
  function defaultView() { return S.rol === 'publico' ? 'v1-1' : S.rol === 'organizador' ? 'v4-2' : 'v1-6'; }
  CQ.defaultView = defaultView;

  // ---------------------------------------------------------------- capas
  CQ.open = (o) => { S.overlay = o; render(); setTimeout(() => { const el = document.querySelector('.dlg [autofocus], .dlg button, .dlg input'); el && el.focus(); }, 30); };
  CQ.close = () => { S.overlay = null; render(); };
  CQ.confirm = ({ title, text, ok = 'Confirmar', danger, onOk }) => {
    CQ.open({ title, body: `<p>${text}</p>`, foot: `${ui.btn('Cancelar', 'close', { v: 'ghost' })}${ui.btn(ok, 'confirmOk', { v: danger ? 'danger' : 'pri' })}`, onOk });
  };
  function overlayKind(o) {
    if (o.kind) return o.kind;
    if (S.dir === 'a') return 'modal';
    return CQ.isMobile() ? 'sheet' : 'side';
  }
  function renderOverlay() {
    const o = S.overlay; if (!o) return '';
    const val = (x) => (typeof x === 'function' ? x() : x || '');
    return `<div class="layer ${overlayKind(o)}" data-act="scrim"><div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
      <div class="dlg-h"><h2 id="dlg-t">${val(o.title)}</h2><button class="iconbtn" data-act="close" aria-label="Cerrar">✕</button></div>
      <div class="dlg-b">${val(o.body)}</div>${o.foot ? `<div class="dlg-f">${val(o.foot)}</div>` : ''}</div></div>`;
  }

  // ---------------------------------------------------------------- toasts y avisos
  let toastSeq = 0;
  CQ.toast = (text, kind = 'ok', o = {}) => {
    const id = ++toastSeq;
    S.toasts.push({ id, text, kind, ...o });
    if (S.toasts.length > 3) S.toasts.shift();
    patchToasts();
    setTimeout(() => { S.toasts = S.toasts.filter((t) => t.id !== id); patchToasts(); }, o.ms || 5000);
  };
  function renderToasts() {
    return S.toasts.map((t) => `<div class="toast ${t.kind}" role="${t.kind === 'err' ? 'alert' : 'status'}"><span aria-hidden="true">${t.icon || (t.kind === 'err' ? '⚠' : t.kind === 'info' ? '◉' : '✓')}</span>
      <div class="grow"><strong>${esc(t.text)}</strong>${t.sub ? `<div class="small muted">${esc(t.sub)}</div>` : ''}${t.go ? `<div style="margin-top:6px">${ui.btn(t.goLabel || 'Ver', 'go:' + t.go, { sz: 'sm' })}</div>` : ''}</div>
      <button class="x" data-act="toastx" data-arg="${t.id}" aria-label="Cerrar aviso">✕</button></div>`).join('');
  }
  function patchToasts() { const el = document.getElementById('toasts'); if (el) el.innerHTML = renderToasts(); }
  CQ.noLeidos = () => S.avisos.filter((a) => !a.leido).length;
  CQ.notify = (ev) => {
    if (S.rol === 'publico') { CQ.toast('Los avisos llegan solo con sesión iniciada', 'info'); return; }
    const a = { ...ev, id: 'n' + Date.now(), cuando: 'ahora', leido: false };
    S.avisos.unshift(a);
    const pref = S.prefs[ev.tipo];
    if (!pref || pref[0]) CQ.toast(ev.titulo, 'info', { sub: ev.texto, go: ev.ir, goLabel: ev.accion || 'Ver', icon: ev.icono, ms: 6500 });
    render();
  };

  // ---------------------------------------------------------------- navegación por modo y dirección
  const NAV_JUG = [
    ['sec', 'Jugar'], ['v1-6', '♔', 'Inicio'], ['v3-1', '♞', 'Partidas'], ['v7-6', '▦', 'Salas'], ['v6-1', '♜', 'Torneos'],
    ['sec', 'Comunidad'], ['v2-2', '⌕', 'Jugadores'], ['v2-5', '≡', 'Ranking'], ['v2-4', '♙', 'Amigos'],
    ['sec', 'Cuenta'], ['v8-2', '◉', 'Avisos'], ['v2-1', '◐', 'Mi perfil'], ['v8-4', '⚙', 'Ajustes'], ['v8-5', '⛉', 'Privacidad'],
  ];
  const NAV_CLUB = [
    ['sec', 'Mi club'], ['v4-2', '♖', 'Panel del club'], ['v4-4', '☰', 'Roster'], ['v4-6', '★', 'Plan'],
    ['sec', 'Organizar'], ['v5-1', '♜', 'Torneos del club'], ['v7-1', '▦', 'Salas de juego'],
    ['sec', 'Cuenta'], ['v8-2', '◉', 'Avisos'], ['v8-4', '⚙', 'Ajustes'],
  ];
  const NAV_TALLER = [['v1-6', '♔', 'Inicio'], ['v7-6', '▦', 'Salas'], ['v3-1', '♞', 'Partidas'], ['v8-2', '◉', 'Avisos']];
  function navCount(id) {
    if (id === 'v8-2') return CQ.noLeidos();
    if (id === 'v3-1') return CQ.S.game && CQ.S.game.pendienteIn ? 1 : 0;
    if (id === 'v2-4') return S.solicitudes.filter((s) => s.dir === 'in').length;
    return 0;
  }
  function modoActual(v) { return v.modo === 'club' ? 'club' : 'jugador'; }

  function shellA(v, body) {
    const club = modoActual(v) === 'club';
    const nav = S.rol === 'taller' ? NAV_TALLER : club ? NAV_CLUB : NAV_JUG.concat(S.rol === 'jugador' ? [['sec', 'Organizar'], ['v4-1', '♖', 'Crear mi club']] : []);
    const cur = v.navA || v.id;
    const me = CQ.me();
    const items = nav.map((n) => n[0] === 'sec' ? `<div class="sec">${n[1]}</div>` :
      `<button data-go="${n[0]}" ${cur === n[0] ? 'aria-current="page"' : ''}><span class="ic" aria-hidden="true">${n[1]}</span>${n[2]}${navCount(n[0]) ? `<span class="count">${navCount(n[0])}</span>` : ''}</button>`).join('');
    const crumbs = `${club ? 'Organizador' : 'Jugador'} / ${esc(v.t)}`;
    return `<div class="shA ${S.drawer ? 'drawer' : ''}" ${S.drawer ? 'data-act="drawer"' : ''}>
      <aside class="side" aria-label="Menú principal">
        <button class="brand" data-go="${defaultView()}"><span aria-hidden="true">♔</span> Chess<b>Query</b></button>
        ${S.rol === 'organizador' ? `<div class="modesw" role="group" aria-label="Modo"><button aria-pressed="${!club}" data-go="v1-6">Jugador</button><button aria-pressed="${club}" data-go="v4-2">Organizador</button></div>` : ''}
        <nav class="nav">${items}</nav>
        <div class="side-foot">${ui.av(me)}<div class="grow"><strong>${esc(S.rol === 'taller' ? S.tallerNombre || 'Martina Pérez' : CQ.nombre(me, { corto: true }))}</strong><div class="small dim">${S.rol === 'organizador' ? 'Organizadora · Club Alfil' : S.rol === 'taller' ? 'Taller' : 'Jugador'}</div></div>
          <button class="iconbtn" data-act="logout" aria-label="Cerrar sesión" title="Cerrar sesión">⏻</button></div>
      </aside>
      <div class="main">
        <header class="topA">
          <button class="iconbtn burger" data-act="drawer" aria-label="Abrir menú">☰</button>
          <button class="brand tbrand" data-go="${defaultView()}"><span aria-hidden="true">♔</span> Chess<b>Query</b></button>
          <div class="crumbs">${crumbs}</div>
          <form class="search" data-submit="buscar" role="search"><input class="input" style="min-height:38px" data-model="q" placeholder="Buscar jugadores o torneos" aria-label="Buscar"></form>
          <button class="iconbtn" data-act="bell" aria-label="Avisos, ${CQ.noLeidos()} sin leer" aria-expanded="${S.bell}">◉${CQ.noLeidos() ? `<span class="count">${CQ.noLeidos()}</span>` : ''}</button>
        </header>
        ${banners()}
        <div class="scroll" id="scroll"><main class="page" id="contenido">${body}</main></div>
        ${S.bell ? CQ.bellPanel() : ''}
      </div></div>`;
  }

  const TABS_B = {
    jugador: [['inicio', 'v1-6', '♔', 'Inicio'], ['jugar', 'v3-1', '♞', 'Jugar'], ['torneos', 'v6-1', '♜', 'Torneos'], ['ranking', 'v2-5', '≡', 'Ranking'], ['avisos', 'v8-2', '◉', 'Avisos']],
    organizador: [['inicio', 'v1-6', '♔', 'Inicio'], ['jugar', 'v3-1', '♞', 'Jugar'], ['torneos', 'v6-1', '♜', 'Torneos'], ['club', 'v4-2', '♖', 'Club'], ['avisos', 'v8-2', '◉', 'Avisos']],
    taller: [['inicio', 'v1-6', '♔', 'Inicio'], ['jugar', 'v3-1', '♞', 'Jugar'], ['salas', 'v7-6', '▦', 'Salas'], ['avisos', 'v8-2', '◉', 'Avisos']],
  };
  function tabOf(v) {
    if (v.tabB) return v.tabB;
    if (v.modo === 'club') return 'club';
    return { 1: 'inicio', 2: 'ranking', 3: 'jugar', 6: 'torneos', 7: S.rol === 'taller' ? 'salas' : 'jugar', 8: 'avisos' }[v.flujo] || '';
  }
  function shellB(v, body) {
    const tabs = TABS_B[S.rol] || TABS_B.jugador;
    const cur = tabOf(v);
    const raiz = tabs.some((t) => t[1] === v.id);
    const me = CQ.me();
    const tb = (t, cls) => `<button data-go="${t[1]}" ${cur === t[0] ? 'aria-current="page"' : ''} class="${cls || ''}"><span class="ic" aria-hidden="true">${t[2]}</span><span>${t[3]}</span>${t[0] === 'avisos' && CQ.noLeidos() ? `<span class="count">${CQ.noLeidos()}</span>` : ''}</button>`;
    return `<div class="shB">
      <header class="topB">
        ${!raiz ? `<button class="iconbtn" data-act="back" aria-label="Volver">←</button>` : ''}
        <button class="brand" data-go="v1-6"><span aria-hidden="true">♔</span> Chess<b>Query</b></button>
        <div class="ttl">${esc(v.t)}</div>
        <nav class="htabs" aria-label="Secciones">${tabs.map((t) => tb(t)).join('')}</nav>
        <button class="avbtn" data-act="cuentaB" aria-label="Mi cuenta y más opciones">${ui.av(me)}</button>
      </header>
      ${banners()}
      <div class="scroll" id="scroll"><main class="page" id="contenido">${body}</main></div>
      ${v.fab ? `<button class="fab" data-act="jugarB"><span aria-hidden="true">♞</span> Jugar</button>` : ''}
      <nav class="tabbar" aria-label="Secciones">${tabs.map((t) => tb(t)).join('')}</nav>
    </div>`;
  }

  function shellPub(v, body) {
    const nav = [['v1-1', 'Inicio'], ['v2-6', 'Ranking'], ['v6-3', 'Torneos']];
    return `<header class="pubh"><button class="brand" style="padding:0 8px 0 0" data-go="v1-1"><span aria-hidden="true">♔</span> Chess<b>Query</b></button>
      <nav aria-label="Público">${nav.map(([id, l]) => `<button data-go="${id}" ${v.id === id ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav>
      ${S.rol === 'publico' ? ui.btn('Entrar', 'go:v1-2', { v: 'pri', sz: 'sm' }) : ui.btn('Ir a mi cuenta', 'go:' + defaultView(), { sz: 'sm' })}</header>
      ${banners()}<div class="scroll" id="scroll"><main class="page" id="contenido" style="max-width:1120px;margin-inline:auto;width:100%">${body}</main></div>`;
  }

  function banners() {
    let b = '';
    if (S.estado === 'offline') b += `<div class="banner warn" role="status"><span aria-hidden="true">⚠</span><span class="grow"><strong>Sin conexión.</strong> Mostramos lo último que cargó; las acciones se reintentan solas al volver.</span>${ui.btn('Reintentar ahora', 'retryNet', { sz: 'sm' })}</div>`;
    if (S.estado === 'expirada') b += `<div class="banner err" role="alert"><span aria-hidden="true">⏻</span><span class="grow"><strong>Tu sesión expiró.</strong> Vuelve a entrar y te dejamos en esta misma página.</span>${ui.btn('Entrar de nuevo', 'relogin', { v: 'pri', sz: 'sm' })}</div>`;
    return b;
  }

  // ---------------------------------------------------------------- render
  function access(v) {
    if (v.acceso === 'auth' && S.rol === 'publico') return 'v1-2';
    if (v.acceso === 'org' && S.rol === 'publico') return 'v1-2';
    if (v.acceso === 'org' && S.rol !== 'organizador') return 'v9-4';
    if (v.soloTaller && S.rol !== 'taller') return null;
    return null;
  }
  function body(v, ctx) {
    if (S.estado === 'cargando' && v.shell !== 'bare') return CQ.loadingBody();
    if (S.estado === 'error' && v.shell !== 'bare') return CQ.errorBody();
    return v.render(ctx);
  }
  CQ.loadingBody = () => `<div class="stack lg" aria-busy="true" aria-label="Cargando">${ui.skel(34, '40%')}${ui.skel(14, '60%')}<div class="grid">${[1, 2, 3].map(() => `<div class="card stack">${ui.skel(18, '50%')}${ui.skel(12)}${ui.skel(12, '80%')}${ui.skel(90)}</div>`).join('')}</div></div>`;
  CQ.errorBody = () => `<div class="stack lg"><div class="page-h"><div><h1 tabindex="-1">No pudimos cargar esta página</h1><p>El servicio respondió con un error (500). Tus datos están a salvo.</p></div></div>
    ${ui.err('Error del servidor', 'Reintenta en unos segundos. Si sigue fallando, vuelve al inicio; el equipo ya recibió el registro del error.', 'retryNet')}
    <div class="row">${ui.btn('Volver al inicio', 'go:' + defaultView())}</div></div>`;

  function render() {
    const app = document.getElementById('app');
    let v = CQ.byId[S.view] || CQ.byId['v9-1'];
    const redir = access(v);
    if (redir) { S.params = { volver: v.id }; v = CQ.byId[redir]; }
    const ctx = { S, D, dir: S.dir, m: CQ.isMobile(), p: S.params, v };
    CQ.ctxPublico = v.shell === 'pub' || v.shell === 'bare'; // en vistas públicas y pantallas, nombres siempre públicos
    const prevScroll = document.getElementById('scroll');
    const keep = prevScroll && !S.ui.navd ? prevScroll.scrollTop : 0;
    const b = body(v, ctx);
    let html;
    if (v.shell === 'bare') html = b;
    else if (v.shell === 'pub' || S.rol === 'publico') html = shellPub(v, b);
    else html = S.dir === 'a' ? shellA(v, b) : shellB(v, b);
    app.dataset.dir = S.dir;
    app.dataset.tema = S.ajustes.tema === 'sistema' ? '' : S.ajustes.tema;
    app.dataset.letra = S.ajustes.letra;
    app.dataset.movimiento = S.ajustes.movimiento;
    app.dataset.tablero = S.ajustes.tablero;
    app.classList.toggle('has-tabs', S.dir === 'b' && v.shell !== 'bare' && v.shell !== 'pub' && S.rol !== 'publico');
    app.innerHTML = html + renderOverlay() + `<div class="toasts" id="toasts" aria-live="polite">${renderToasts()}</div>`;
    const sc = document.getElementById('scroll');
    if (sc) sc.scrollTop = keep;
    if (S.ui.navd) { S.ui.navd = false; const h = app.querySelector('h1[tabindex]'); if (h && !S.overlay) h.focus({ preventScroll: true }); }
    document.title = `${v.t} · ChessQuery Prototipos`;
    renderDemo();
    if (CQ.afterRender) CQ.afterRender(v);
  }
  CQ.render = render;

  // ---------------------------------------------------------------- panel de avisos (dirección A)
  CQ.avisoItem = (a, compact) => `<div class="li" style="${a.leido ? '' : 'background:linear-gradient(90deg,var(--accent-dim),transparent 60%);'}border-radius:8px;padding-inline:8px">
    <span class="av" aria-hidden="true">${a.icono}</span>
    <div class="grow"><div class="t">${esc(a.titulo)}</div><div class="small muted">${esc(a.texto)}</div><div class="src">${a.cuando} · ${a.tipo}</div>
    ${!compact && a.accion ? `<div style="margin-top:6px">${ui.btn(a.accion, 'abrirAviso:' + a.id, { sz: 'sm' })}</div>` : ''}</div>
    ${!a.leido ? '<span class="badge ok"><i class="dot"></i>Nuevo</span>' : ''}</div>`;
  CQ.bellPanel = () => {
    const items = CQ.lista(S.avisos).slice(0, 6);
    return `<div class="bell-panel" role="dialog" aria-label="Avisos"><div class="bp-h"><h3>Avisos</h3>${CQ.noLeidos() ? ui.btn('Marcar todo como leído', 'leerTodo', { v: 'ghost', sz: 'sm' }) : ''}</div>
      <div class="bp-b">${items.length ? items.map((a) => `<button style="all:unset;display:block;cursor:pointer;width:100%" data-act="abrirAviso" data-arg="${a.id}">${CQ.avisoItem(a, true)}</button>`).join('') : ui.empty('◉', 'Sin avisos', 'Aquí llegan desafíos, pareos y cambios de ELO.')}</div>
      <div class="bp-f">${ui.btn('Ver todos', 'go:v8-2', { v: 'ghost', sz: 'sm' })}${ui.btn('Preferencias', 'go:v8-3', { v: 'ghost', sz: 'sm' })}</div></div>`;
  };

  // ---------------------------------------------------------------- barra de demo
  function renderDemo() {
    const el = document.getElementById('demo');
    const open = el.classList.contains('open');
    const opt = (v, l, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`;
    el.innerHTML = `<div class="demo-brand">♔ ChessQuery <small>Prototipo de estructura</small></div>
      <button class="dbtn demo-toggle" data-act="demoToggle" aria-expanded="${open}">Controles ▾</button>
      <div class="demo-group"><span>Dirección</span><div class="seg"><button aria-pressed="${S.dir === 'a'}" data-act="setDir" data-arg="a">A · Consola</button><button aria-pressed="${S.dir === 'b'}" data-act="setDir" data-arg="b">B · Bolsillo</button></div></div>
      <div class="demo-group"><span>Marco</span><div class="seg"><button aria-pressed="${S.frame === 'web'}" data-act="setFrame" data-arg="web">Web</button><button aria-pressed="${S.frame === 'movil'}" data-act="setFrame" data-arg="movil">Móvil</button></div></div>
      <div class="demo-group"><span>Rol</span><select data-act-change="setRol" aria-label="Rol">${opt('publico', 'Público sin sesión', S.rol)}${opt('jugador', 'Jugador (Tomás)', S.rol)}${opt('organizador', 'Organizadora (Camila)', S.rol)}${opt('taller', 'Taller (solo nombre)', S.rol)}</select></div>
      <div class="demo-group"><span>Estado</span><select data-act-change="setEstado" aria-label="Estado forzado">${opt('normal', 'Normal', S.estado)}${opt('vacio', 'Vacío', S.estado)}${opt('cargando', 'Cargando', S.estado)}${opt('error', 'Error del servidor', S.estado)}${opt('offline', 'Sin conexión', S.estado)}${opt('expirada', 'Sesión expirada', S.estado)}</select></div>
      <div class="demo-group"><span>Aviso</span><select data-act-change="dispararAviso" aria-label="Disparar un aviso"><option value="">Disparar evento…</option>${D.EVENTOS_DEMO.filter((e) => !e.rol || e.rol === S.rol).map((e, i) => `<option value="${D.EVENTOS_DEMO.indexOf(e)}">${e.tipo}</option>`).join('')}</select></div>
      <div class="demo-spacer"></div>
      <div class="demo-group"><button class="dbtn" data-act="panelVistas">Vistas (${CQ.views.length})</button><button class="dbtn" data-act="panelGuion">Guion y checklist</button></div>`;
    document.documentElement.style.setProperty('--demo-h', el.offsetHeight + 'px');
    const fr = document.getElementById('frame');
    fr.classList.toggle('movil', S.frame === 'movil');
  }

  // ---------------------------------------------------------------- acciones generales
  const A = CQ.acts;
  A.close = () => CQ.close();
  A.scrim = (arg, el, ev) => { if (ev.target === el) CQ.close(); };
  A.confirmOk = () => { const f = S.overlay && S.overlay.onOk; S.overlay = null; if (f) f(); render(); };
  A.back = () => CQ.back();
  A.drawer = (arg, el, ev) => { if (el.classList.contains('shA') && ev.target !== el) return; S.drawer = !S.drawer; render(); };
  A.bell = () => { S.bell = !S.bell; render(); };
  A.toastx = (id) => { S.toasts = S.toasts.filter((t) => String(t.id) !== id); patchToasts(); };
  A.ui = (arg) => { const [k, v] = arg.split('='); S.ui[k] = v; render(); };
  A.leerTodo = () => { S.avisos.forEach((a) => (a.leido = true)); CQ.toast('Marcaste todos los avisos como leídos'); render(); };
  A.abrirAviso = (id) => { const a = S.avisos.find((x) => x.id === id); if (!a) return; a.leido = true; S.bell = false; if (a.ir) CQ.go(a.ir); else render(); };
  A.setDir = (d) => { S.dir = d; store.set('dir', d); S.overlay = null; S.drawer = false; S.bell = false; CQ.go(S.view, S.params, { replace: true }); };
  A.setFrame = (f) => { S.frame = f; store.set('frame', f); render(); };
  A.setRol = (r) => {
    S.rol = r; store.set('rol', r); S.hist = []; S.overlay = null;
    if (r === 'taller' && !S.tallerNombre) { CQ.go('v1-3'); return; }
    CQ.go(CQ.defaultView(), {}, { replace: true });
  };
  A.setEstado = (e) => { S.estado = e; render(); if (e === 'expirada') CQ.toast('Tu sesión expiró. Vuelve a entrar para seguir.', 'err'); };
  A.retryNet = () => { S.estado = 'normal'; CQ.toast('Conexión recuperada · datos al día'); render(); };
  A.relogin = () => { S.estado = 'normal'; CQ.toast('Sesión renovada · seguimos donde estabas'); render(); };
  A.dispararAviso = (i) => { if (i === '') return; CQ.notify(D.EVENTOS_DEMO[+i]); };
  A.demoToggle = () => { document.getElementById('demo').classList.toggle('open'); renderDemo(); };
  A.logout = () => CQ.confirm({ title: '¿Cerrar sesión?', text: 'Vas a salir de ChessQuery en este dispositivo. Tus partidas en curso siguen corriendo.', ok: 'Cerrar sesión', onOk: () => { S.rol = 'publico'; S.hist = []; CQ.go('v1-1', {}, { replace: true }); CQ.toast('Cerraste sesión'); } });
  A.buscar = () => CQ.go('v2-2', { q: S.f.q || '' });
  A.cuentaB = () => CQ.open({ title: CQ.nombre(CQ.me()), body: `<div class="list">${[
    ['v2-1', '◐', 'Mi perfil'], ['v2-4', '♙', 'Amigos'], ['v2-2', '⌕', 'Buscar jugadores'], ['v7-6', '▦', 'Entrar a una sala'],
    ...(S.rol === 'jugador' ? [['v4-1', '♖', 'Crear mi club']] : []), ['v8-3', '◉', 'Preferencias de avisos'], ['v8-4', '⚙', 'Ajustes'], ['v8-5', '⛉', 'Privacidad y mis datos']]
    .map(([id, ic, l]) => `<button class="li" style="all:unset;display:flex;gap:12px;align-items:center;padding:12px 4px;cursor:pointer;border-bottom:1px solid var(--border)" data-go="${id}"><span class="av" aria-hidden="true">${ic}</span><span class="grow">${l}</span><span aria-hidden="true">›</span></button>`).join('')}</div>`,
    foot: ui.btn('Cerrar sesión', 'logout', { v: 'danger' }) });
  A.jugarB = () => CQ.open({ title: '¿Cómo quieres jugar?', body: `<div class="stack">
      <button class="rolecard" data-go="v2-2"><span class="glyph" aria-hidden="true">♞</span><strong>Desafiar a alguien</strong><span class="muted small">Busca un amigo o un jugador del club y elige el ritmo.</span></button>
      <button class="rolecard" data-act="crearAbierto"><span class="glyph" aria-hidden="true">⚔</span><strong>Desafío abierto</strong><span class="muted small">Un link y un QR: juega quien lo abra primero.</span></button>
      <button class="rolecard" data-go="v7-6"><span class="glyph" aria-hidden="true">▦</span><strong>Entrar a una sala</strong><span class="muted small">Con el código de 6 letras que te dio tu profesor.</span></button></div>` });

  // ---------------------------------------------------------------- delegación de eventos
  document.addEventListener('click', (ev) => {
    const g = ev.target.closest('[data-go]');
    if (g) { ev.preventDefault(); const [id, p] = g.dataset.go.split(':'); CQ.go(id, p ? { id: p } : {}); return; }
    const a = ev.target.closest('[data-act]');
    if (a && A[a.dataset.act]) { A[a.dataset.act](a.dataset.arg, a, ev); }
  });
  document.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.dataset.actChange && A[t.dataset.actChange]) A[t.dataset.actChange](t.value, t, ev);
    else if (t.dataset.model) { S.f[t.dataset.model] = t.type === 'checkbox' ? t.checked : t.value; if (t.tagName === 'SELECT' || t.type === 'file') render(); }
    if (t.dataset.file && A[t.dataset.file]) A[t.dataset.file](t.files, t, ev);
  });
  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.dataset.model && t.tagName !== 'SELECT') {
      S.f[t.dataset.model] = t.value;
      if (t.dataset.live != null) { const pos = t.selectionStart; render(); const n = document.getElementById(t.id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* tipo sin selección */ } } }
    }
  });
  document.addEventListener('submit', (ev) => {
    const f = ev.target.closest('[data-submit]');
    if (!f) return; ev.preventDefault();
    if (A[f.dataset.submit]) A[f.dataset.submit](f.dataset.arg, f, ev);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      if (S.overlay) { CQ.close(); return; }
      if (S.bell || S.drawer) { S.bell = false; S.drawer = false; render(); return; }
      if (CQ.onEscape) CQ.onEscape();
    }
    if (CQ.onKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) CQ.onKey(ev);
  });
  window.addEventListener('resize', () => renderDemo());
})();
