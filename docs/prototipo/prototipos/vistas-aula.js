/* Flujo 07 · Salas y aula: salas del club, sala del organizador con tableros en vivo, pizarra del docente, proyector,
   entrar con código y antesala del alumno. */
(function () {
  'use strict';
  const CQ = window.CQ, S = CQ.S, D = CQ.D, ui = CQ.ui, A = CQ.acts, esc = CQ.esc;
  const EJERCICIOS = [
    { id: 'e1', t: 'Mate del pasillo', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', arrows: [['d1', 'd8']], nota: 'Juegan blancas y dan mate en 1. ¿Por qué el rey negro no puede escapar?' },
    { id: 'e2', t: 'Horquilla de caballo', fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', arrows: [['d5', 'c7']], nota: 'Un caballo, dos objetivos. ¿Qué gana el blanco?' },
    { id: 'e3', t: 'Clavada', fen: '4k3/8/2n5/8/B7/8/8/4K3 w - - 0 1', arrows: [['a4', 'e8']], nota: 'El caballo de c6 no se puede mover: detrás está su rey.' },
  ];
  S.piz = { fen: EJERCICIOS[0].fen, modo: 'flechas', arrows: [...EJERCICIOS[0].arrows], marks: ['g8'], sel: null, nota: EJERCICIOS[0].nota, visible: true, pieza: 'Q', guardado: true };
  const sala = (id) => D.SALAS.find((s) => s.id === id) || D.SALAS[0];

  // Tableros de la sala: cada 2,5 s una jugada en algún tablero (simula a los alumnos jugando).
  S.salaBoards = D.SALAS[0].asientos.map(() => ({ c: CQ.chess(), last: null, n: 0 }));
  function minis(s, grande) {
    return s.asientos.map(([w, b], i) => { const bd = S.salaBoards[i]; return `<div class="mini"><div class="row between small"><strong>Tablero ${i + 1}</strong><span class="dim num">${bd ? Math.ceil(bd.n / 2) : 0} jug.</span></div>
      ${CQ.board(bd && bd.c ? bd.c.fen() : undefined, { size: grande ? 'lg' : 'sm', last: bd && bd.last, coords: false, label: `Tablero ${i + 1}` })}
      <div class="small"><span aria-hidden="true">♔</span> ${esc(CQ.nombre(w))}<br><span aria-hidden="true">♚</span> ${esc(CQ.nombre(b))}</div></div>`; }).join('');
  }
  setInterval(() => {
    if (!['v7-2', 'v7-4'].includes(S.view) || !CQ.HAS_CHESS || S.estado === 'offline') return;
    const i = Math.floor(Math.random() * S.salaBoards.length); const bd = S.salaBoards[i];
    if (bd.c.game_over()) bd.c.reset();
    const ms = bd.c.moves({ verbose: true }); const m = ms[Math.floor(Math.random() * ms.length)]; bd.c.move(m); bd.last = [m.from, m.to]; bd.n++;
    const el = document.getElementById('minis'); if (el) el.innerHTML = minis(sala('s1'), S.view === 'v7-4');
  }, 2500);

  // ================================================================ 7.1 Salas del club
  CQ.view({ id: 'v7-1', n: '7.1', flujo: 7, t: 'Salas de juego', ruta: '/club/salas', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', render() {
    const nueva = S.ui.nuevaSala === '1';
    return `${CQ.clubNavB('v7-1')}${ui.pageH('Salas de juego', 'Para clases y talleres: los alumnos entran con un código y tú asignas los tableros.', nueva ? '' : ui.btn('Nueva sala', 'ui:nuevaSala=1', { v: 'pri' }))}
      ${nueva ? ui.card('Nueva sala', `<form class="stack" data-submit="crearSala"><div class="grid two">${ui.field('Nombre', ui.input('sNom', { ph: 'Taller 7°B' }))}${ui.field('Tableros', ui.select('sTab', [1, 2, 4, 6, 8, 12, 16].map((n) => [n, n + ' tableros']), { value: 4 }))}${ui.field('Cupo de alumnos', ui.input('sCupo', { type: 'number', value: '12' }))}</div>
        <div class="row">${ui.btn('Crear sala', null, { v: 'pri', type: 'submit' })}${ui.btn('Cancelar', 'ui:nuevaSala=0', { v: 'ghost' })}</div></form>`) : ''}
      <div class="grid two">${CQ.lista(D.SALAS).map((s) => `<div class="card stack"><div class="row between"><strong>${esc(s.nombre)}</strong>${s.abierta ? ui.badge('Abierta', 'ok live', true) : ui.badge('Cerrada')}</div>
        <div class="row"><span class="mono" style="font:600 1.4em var(--f-mono);letter-spacing:.12em">${s.codigo}</span><span class="small muted">${s.miembros.length}/${s.cupo} alumnos · ${s.tableros} tableros</span></div>
        <div class="row">${ui.btn('Abrir sala', 'go:v7-2:' + s.id, { v: 'pri', sz: 'sm' })}${s.abierta ? ui.btn('Proyector', 'go:v7-4:' + s.id, { sz: 'sm', v: 'ghost' }) : ''}</div></div>`).join('') || ui.empty('▦', 'Sin salas', 'Crea una para tu próxima clase.', ui.btn('Nueva sala', 'ui:nuevaSala=1', { v: 'pri' }))}</div>`;
  } });
  A.crearSala = () => { S.ui.nuevaSala = '0'; CQ.toast('Sala creada · código Q4M7LP', 'ok', { sub: 'Proyecta el código para que entren los alumnos' }); CQ.go('v7-2', { id: 's1' }); };

  // ================================================================ 7.2 Sala del organizador
  CQ.view({ id: 'v7-2', n: '7.2', flujo: 7, t: 'Sala del organizador', ruta: '/club/salas/:id', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', navA: 'v7-1', render(ctx) {
    const s = sala(ctx.p.id); const tab = S.ui.salaTab || 'tableros';
    const sinAsiento = s.miembros.filter((m) => !s.asientos.flat().includes(m));
    const codigo = `<div class="card stack"><div class="row between"><span class="eyebrow">Código para entrar</span>${ui.badge('Abierta', 'ok live', true)}</div><div class="row"><span style="font:700 2.2em var(--f-mono);letter-spacing:.14em">${s.codigo}</span>${ui.qr('sala-' + s.codigo)}</div>
      <p class="small muted">chessquery.cl/app/salas · ${s.miembros.length}/${s.cupo} alumnos</p><div class="row">${ui.btn('Abrir en el proyector ↗', 'go:v7-4:' + s.id, { sz: 'sm' })}${ui.btn('Cerrar sala', 'cerrarSala', { sz: 'sm', v: 'danger' })}</div></div>`;
    const tableros = `<div class="minis" id="minis">${minis(s)}</div>`;
    const alumnos = `${ui.card('Asignar tableros', `<div class="stack">${s.asientos.map(([w, b], i) => `<div class="row"><strong style="min-width:84px">Tablero ${i + 1}</strong>${ui.select('as' + i + 'w', s.miembros.map((m) => [m, CQ.nombre(m)]), { value: w, aria: `Blancas tablero ${i + 1}` }).replace('class="input"', 'class="input" style="flex:1;min-width:140px"')}${ui.select('as' + i + 'b', s.miembros.map((m) => [m, CQ.nombre(m)]), { value: b, aria: `Negras tablero ${i + 1}` }).replace('class="input"', 'class="input" style="flex:1;min-width:140px"')}</div>`).join('')}
        <div class="row">${ui.btn('Asignar al azar', 'asignarAzar', { sz: 'sm' })}${ui.btn('Empezar partidas', 'empezarSala', { v: 'pri', sz: 'sm' })}</div></div>`)}
      ${ui.card(`En la sala (${s.miembros.length})`, `<div class="list">${CQ.lista(s.miembros).map((m) => `<div class="li">${ui.av(m)}<span class="grow">${esc(CQ.nombre(m))}</span>${sinAsiento.includes(m) ? ui.badge('Mirando') : ui.badge('Jugando', 'ok')}</div>`).join('') || ui.empty('▦', 'Nadie ha entrado', 'Proyecta el código para que entren.')}</div>`)}`;
    const piz = ui.card('Pizarra del docente', `<p class="small muted">Arma un ejercicio o analiza una posición; la sala y el proyector la ven en vivo.</p><div class="row" style="margin-top:10px">${ui.btn('Abrir la pizarra', 'go:v7-3:' + s.id, { v: 'pri', sz: 'sm' })}${ui.btn('Pizarra en el proyector ↗', 'go:v7-5:' + s.id, { sz: 'sm' })}</div><div class="row small" style="margin-top:10px">${S.piz.visible ? ui.badge('Visible para la sala', 'ok') : ui.badge('Oculta')}</div>`);
    if (ctx.dir === 'b') return `${CQ.clubNavB('v7-1')}${ui.pageH(esc(s.nombre), '', '', 'Salas')}${codigo}${ui.seg('salaTab', [['tableros', 'Tableros'], ['alumnos', 'Alumnos'], ['pizarra', 'Pizarra']], tab)}${tab === 'tableros' ? tableros : tab === 'alumnos' ? alumnos : piz}`;
    return `${ui.pageH(esc(s.nombre), `${s.tableros} tableros · los tableros se actualizan en vivo`, ui.btn('Editar sala', 'editarSala', { sz: 'sm', v: 'ghost' }), 'Salas')}
      <div class="split"><div class="stack">${tableros}${alumnos}</div><div class="stack">${codigo}${piz}</div></div>`;
  } });
  A.asignarAzar = () => CQ.toast('Tableros asignados al azar · cada alumno ve su asiento');
  A.empezarSala = () => CQ.toast('Partidas iniciadas en 4 tableros', 'ok', { sub: 'Los alumnos entran directo a su partida' });
  A.cerrarSala = () => CQ.confirm({ title: '¿Cerrar la sala?', text: 'Los alumnos salen de la sala. Las partidas terminadas quedan guardadas en su historial.', ok: 'Cerrar sala', danger: true, onOk: () => { CQ.go('v7-1'); CQ.toast('Sala cerrada'); } });
  A.editarSala = () => CQ.open({ title: 'Editar sala', body: `${ui.field('Nombre', ui.input('sNom', { value: sala('s1').nombre }))}${ui.field('Cupo de alumnos', ui.input('sCupo', { type: 'number', value: '12' }))}`, foot: ui.btn('Cancelar', 'close', { v: 'ghost' }) + ui.btn('Guardar', 'salaGuardar', { v: 'pri' }) });
  A.salaGuardar = () => { CQ.close(); CQ.toast('Sala actualizada'); };

  // ================================================================ 7.3 Pizarra del docente
  function pizBoard(o = {}) {
    const P = S.piz; let hints = [];
    if (P.modo === 'analizar' && P.sel && CQ.HAS_CHESS) { try { const c = CQ.chess(P.fen); hints = c.moves({ square: P.sel, verbose: true }).map((m) => m.to); } catch (e) { hints = []; } }
    return CQ.board(P.fen, { act: o.readonly ? null : 'pizSq', sel: P.sel, hints, arrows: P.arrows, marks: P.marks, size: o.size || '', label: 'Pizarra' });
  }
  CQ.view({ id: 'v7-3', n: '7.3', flujo: 7, t: 'Pizarra del docente', ruta: '/club/salas/:id (pizarra)', acceso: 'org', shell: 'app', modo: 'club', estado: 'existe', navA: 'v7-1', render(ctx) {
    const P = S.piz;
    const paleta = P.modo === 'armar' ? `<div class="row" role="group" aria-label="Pieza a colocar">${['K', 'Q', 'R', 'B', 'N', 'P', 'k', 'q', 'r', 'b', 'n', 'p', 'x'].map((p) => `<button class="btn sm" style="min-width:40px;font-size:20px" aria-pressed="${P.pieza === p}" data-act="pizPieza" data-arg="${p}" aria-label="${p === 'x' ? 'Borrar' : p}">${p === 'x' ? '⌫' : `<span class="pc ${p === p.toUpperCase() ? 'w' : 'b'}">${{ k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }[p.toLowerCase()]}</span>`}</button>`).join('')}</div>` : '';
    return `${CQ.clubNavB('v7-1')}${ui.pageH('Pizarra', `${esc(sala(ctx.p.id).nombre)} · ${P.guardado ? 'Guardado' : 'Guardando…'}`, `${ui.btn('Abrir en el proyector ↗', 'go:v7-5:s1', { sz: 'sm' })}`, 'Sala')}
      <div class="split"><div class="stack">${ui.seg('pizModo', [['analizar', 'Analizar'], ['armar', 'Armar posición'], ['flechas', 'Flechas y casillas']], P.modo)}${paleta}${pizBoard()}
        <p class="hint">${{ analizar: 'Mueve las piezas con las reglas del ajedrez.', armar: 'Elige una pieza y toca una casilla para ponerla.', flechas: 'Toca dos casillas para dibujar una flecha; la misma casilla dos veces la marca.' }[P.modo]}</p>
        <div class="row">${ui.btn('Borrar flechas', 'pizLimpiar', { sz: 'sm', v: 'ghost' })}${ui.btn('Posición inicial', 'pizInicial', { sz: 'sm', v: 'ghost' })}</div></div>
      <div class="stack">${ui.card('La sala ve', `<div class="li"><span class="grow">Mostrar la pizarra a los alumnos</span>${ui.toggle('pizVisible', P.visible, 'Mostrar la pizarra a la sala')}</div>`)}
        ${ui.card('Ejercicios', `<div class="list">${EJERCICIOS.map((e) => `<div class="li"><span class="grow">${e.t}</span>${ui.btn('Cargar', 'pizEj:' + e.id, { sz: 'sm' })}</div>`).join('')}</div>`)}
        ${ui.card('Nota para la sala', `<textarea class="input" id="f-pizNota" data-model="pizNota" style="font-family:var(--f-body);min-height:80px" aria-label="Nota para la sala">${esc(S.f.pizNota ?? P.nota)}</textarea>`)}
        ${ui.card('Pegar FEN', `<form class="row" data-submit="pizFen">${ui.input('fen', { ph: 'rnbqkbnr/pppppppp/8/…', aria: 'FEN' })}${ui.btn('Cargar', null, { type: 'submit', sz: 'sm' })}</form>`)}</div></div>`;
  } });
  const guardar = () => { S.piz.guardado = false; CQ.render(); setTimeout(() => { S.piz.guardado = true; CQ.render(); }, 700); };
  A.pizSq = (sq) => {
    const P = S.piz; const modo = S.ui.pizModo || P.modo; P.modo = modo;
    if (modo === 'armar') {
      const m = CQ.parseFen(P.fen); if (P.pieza === 'x') delete m[sq]; else m[sq] = P.pieza; P.fen = toFen(m); guardar(); return;
    }
    if (modo === 'flechas') {
      if (!P.sel) { P.sel = sq; CQ.render(); return; }
      if (P.sel === sq) P.marks = P.marks.includes(sq) ? P.marks.filter((x) => x !== sq) : [...P.marks, sq]; else P.arrows.push([P.sel, sq]);
      P.sel = null; guardar(); return;
    }
    if (!P.sel) { P.sel = CQ.parseFen(P.fen)[sq] ? sq : null; CQ.render(); return; }
    let ok = false;
    if (CQ.HAS_CHESS) { try { const c = CQ.chess(P.fen); const r = c.move({ from: P.sel, to: sq, promotion: 'q' }); if (r) { P.fen = c.fen(); ok = true; } } catch (e) { ok = false; } }
    if (!ok) { const m = CQ.parseFen(P.fen); if (m[P.sel]) { m[sq] = m[P.sel]; delete m[P.sel]; P.fen = toFen(m); } }
    P.sel = null; guardar();
  };
  function toFen(m) {
    let out = ''; for (let r = 8; r >= 1; r--) { let e = 0; for (const f of 'abcdefgh') { const p = m[f + r]; if (p) { if (e) out += e; e = 0; out += p; } else e++; } if (e) out += e; if (r > 1) out += '/'; }
    return out + ' w - - 0 1';
  }
  const _ui = A.ui; A.ui = (arg) => { if (arg.startsWith('pizModo=')) { S.piz.modo = arg.split('=')[1]; S.piz.sel = null; } _ui(arg); };
  A.pizPieza = (p) => { S.piz.pieza = p; CQ.render(); };
  A.pizLimpiar = () => { S.piz.arrows = []; S.piz.marks = []; guardar(); };
  A.pizInicial = () => { S.piz.fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'; S.piz.arrows = []; S.piz.marks = []; guardar(); };
  A.pizVisible = () => { S.piz.visible = !S.piz.visible; CQ.toast(S.piz.visible ? 'La sala ve la pizarra' : 'Pizarra oculta para la sala'); CQ.render(); };
  A.pizEj = (id) => { const e = EJERCICIOS.find((x) => x.id === id); Object.assign(S.piz, { fen: e.fen, arrows: [...e.arrows], marks: [], nota: e.nota, sel: null }); S.f.pizNota = e.nota; CQ.toast('Ejercicio cargado: ' + e.t); guardar(); };
  A.pizFen = () => { const f = (S.f.fen || '').trim(); if (f.split('/').length !== 8) { CQ.toast('Ese FEN no tiene 8 filas; revísalo', 'err'); return; } S.piz.fen = f.includes(' ') ? f : f + ' w - - 0 1'; S.piz.arrows = []; guardar(); };

  // ================================================================ 7.4 y 7.5 Proyector
  const proyector = (titulo, inner, sub) => `<div class="screen proy" style="position:relative"><div class="ctrls"><button data-act="back">Salir</button></div>
    <div class="sc-h"><h1 tabindex="-1">${titulo}</h1>${sub || ''}</div><div class="sc-b">${inner}</div>
    <div class="pager"><span>Código <strong style="font-family:var(--f-mono);letter-spacing:.1em">${sala('s1').codigo}</strong> · chessquery.cl/app/salas</span></div></div>`;
  CQ.view({ id: 'v7-4', n: '7.4', flujo: 7, t: 'Proyector: tableros', ruta: '/club/salas/:id (proyector)', acceso: 'org', shell: 'bare', modo: 'club', estado: 'existe', render(ctx) {
    const s = sala(ctx.p.id);
    return proyector(esc(s.nombre), `<div class="minis" id="minis" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))">${minis(s, true)}</div>`, S.estado === 'offline' ? '<span class="badge bad">Reconectando…</span>' : '<span class="badge ok live"><i class="dot"></i>En vivo</span>');
  } });
  CQ.view({ id: 'v7-5', n: '7.5', flujo: 7, t: 'Pizarra en el proyector', ruta: '/club/salas/:id/pizarra', acceso: 'org', shell: 'bare', modo: 'club', estado: 'existe', render() {
    const P = S.piz;
    return proyector('Pizarra', `<div style="display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:3cqi;align-items:center"><div>${pizBoard({ readonly: true, size: 'lg' })}</div><div style="font-size:clamp(16px,2.6cqi,40px)">${esc(S.f.pizNota ?? P.nota)}</div></div>`);
  } });

  // ================================================================ 7.6 Entrar a una sala y 7.7 Antesala
  CQ.view({ id: 'v7-6', n: '7.6', flujo: 7, t: 'Entrar a una sala', ruta: '/app/salas', acceso: 'auth', shell: 'app', estado: 'existe', render() {
    return `${ui.pageH('Entrar a una sala', 'Escribe el código de 6 letras que te dio tu profesor.')}
      <form class="card stack" style="max-width:520px" data-submit="entrarSala">${ui.field('Código de la sala', ui.input('codigo', { ph: 'K7P2QX' }).replace('class="input"', 'class="input mono" style="font-size:24px;letter-spacing:.2em;text-transform:uppercase" maxlength="6" autocomplete="off"'))}
        ${ui.btn('Entrar', null, { v: 'pri', sz: 'lg', type: 'submit' })}<p class="hint">Prueba con K7P2QX.</p></form>
      ${ui.card('Mis salas', CQ.lista([D.SALAS[0]]).map((s) => `<div class="li"><span class="av" aria-hidden="true">▦</span><span class="grow">${esc(s.nombre)}</span>${ui.btn('Volver a entrar', 'go:v7-7:' + s.id, { sz: 'sm' })}</div>`).join('') || ui.empty('▦', 'No has entrado a ninguna sala', 'Cuando entres con un código, aparece aquí.'))}`;
  } });
  A.entrarSala = () => {
    const c = (S.f.codigo || '').trim().toUpperCase();
    if (c !== 'K7P2QX') { CQ.toast(c.length !== 6 ? 'El código tiene 6 letras o números' : 'No hay una sala abierta con ese código', 'err'); return; }
    CQ.go('v7-7', { id: 's1' }); CQ.toast('Entraste a ' + D.SALAS[0].nombre);
  };
  CQ.view({ id: 'v7-7', n: '7.7', flujo: 7, t: 'Antesala', ruta: '/app/salas/:id', acceso: 'auth', shell: 'app', estado: 'existe', render(ctx) {
    const s = sala(ctx.p.id); const st = S.ui.anteEst || 'espera';
    const piz = S.piz.visible ? ui.card('Pizarra del profesor', `<div style="max-width:420px">${pizBoard({ readonly: true })}</div><p style="margin-top:10px">${esc(S.f.pizNota ?? S.piz.nota)}</p>`, { extra: ui.badge('En vivo', 'ok live', true) }) : '';
    return `${ui.pageH(esc(s.nombre), 'Estás en la sala. Tu profesor asigna los tableros.', ui.btn('Salir de la sala', 'salirSala', { v: 'ghost', sz: 'sm' }))}
      ${ui.seg('anteEst', [['espera', 'Sin tablero'], ['asignado', 'Con tablero']], st)}
      ${st === 'asignado' ? `<div class="mesa" style="border-color:var(--accent)"><span class="eyebrow">Te asignaron</span><div style="font:700 2.6em var(--f-head);line-height:1">Tablero 1</div><p>Juegas con <strong>blancas</strong> contra ${esc(CQ.nombre('p2'))} · 10+5</p>${ui.btn('Ir a mi tablero', 'irTablero', { v: 'pri', sz: 'lg' })}</div>`
        : `<div class="card stack" style="align-items:center;text-align:center" role="status"><div style="font-size:40px" aria-hidden="true">▦</div><strong>Esperando que te asignen un tablero</strong><p class="small muted">Mientras, puedes mirar la pizarra. Cuando te toque, te llevamos directo a tu partida.</p></div>`}
      ${piz}`;
  } });
  A.irTablero = () => { CQ.nuevaPartida('p2', '10+5', 'w'); CQ.go('v3-4'); };
  A.salirSala = () => CQ.confirm({ title: '¿Salir de la sala?', text: 'Puedes volver a entrar con el mismo código mientras esté abierta.', ok: 'Salir', onOk: () => CQ.go('v7-6') });
})();
