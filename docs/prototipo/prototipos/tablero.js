/* Tablero, partida en vivo simulada (reloj del "servidor" y rival que responde), visor de partidas y gráficos SVG. */
(function () {
  'use strict';
  const CQ = window.CQ, S = CQ.S, ui = CQ.ui, A = CQ.acts, esc = CQ.esc;
  const HAS_CHESS = typeof window.Chess === 'function';
  CQ.HAS_CHESS = HAS_CHESS;
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const FILES = 'abcdefgh';

  function parse(fen) {
    const rows = (fen || START).split(' ')[0].split('/'); const m = {};
    rows.forEach((row, ri) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) f += +ch; else { m[FILES[f] + (8 - ri)] = ch; f++; } } });
    return m;
  }
  CQ.parseFen = parse;

  // Tablero accesible: 64 botones (o celdas) con el nombre de la casilla y la pieza.
  CQ.board = (fen, o = {}) => {
    const m = parse(fen);
    const flip = !!o.flip;
    let html = '';
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const rank = flip ? r + 1 : 8 - r, file = flip ? 7 - f : f;
      const sq = FILES[file] + rank; const pc = m[sq];
      const dark = (file + rank) % 2 === 0;
      const cls = ['sq', dark ? 'd' : 'l'];
      if (o.sel === sq) cls.push('sel');
      if (o.last && o.last.includes(sq)) cls.push('last');
      if (o.marks && o.marks.includes(sq)) cls.push('mark');
      if (o.hints && o.hints.includes(sq)) cls.push('hint', pc ? 'cap' : '');
      if (o.check === sq) cls.push('check');
      const name = `${sq}${pc ? ', ' + pieceName(pc) : ''}`;
      const inner = `${pc ? `<span class="pc ${pc === pc.toUpperCase() ? 'w' : 'b'}" aria-hidden="true">${GLYPH[pc.toLowerCase()]}</span>` : ''}${o.coords !== false && f === 7 ? `<span class="coord f" aria-hidden="true">${rank}</span>` : ''}${o.coords !== false && r === 7 ? `<span class="coord r" style="top:auto;bottom:1px;left:3px" aria-hidden="true">${FILES[file]}</span>` : ''}`;
      html += o.act ? `<button class="${cls.join(' ')} btnsq" data-act="${o.act}" data-arg="${sq}" aria-label="${name}">${inner}</button>` : `<div class="${cls.join(' ')}" role="gridcell" aria-label="${name}">${inner}</div>`;
    }
    const arrows = (o.arrows || []).map(([a, b]) => arrowSvg(a, b, flip)).join('');
    return `<div class="board-wrap" ${o.style ? `style="${o.style}"` : ''}><div class="board ${o.size || ''}" role="grid" aria-label="${esc(o.label || 'Tablero')}">${html}</div>${arrows ? `<svg class="arrows" viewBox="0 0 8 8" aria-hidden="true"><defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0,0 L10,5 L0,10 z" style="fill:oklch(62% 0.2 145 / .85)"/></marker></defs>${arrows}</svg>` : ''}</div>`;
  };
  function pieceName(pc) {
    const n = { k: 'rey', q: 'dama', r: 'torre', b: 'alfil', n: 'caballo', p: 'peón' }[pc.toLowerCase()];
    return `${n} ${pc === pc.toUpperCase() ? 'blanco' : 'negro'}`;
  }
  function xy(sq, flip) { const f = FILES.indexOf(sq[0]), r = +sq[1]; return flip ? [7 - f + 0.5, r - 1 + 0.5] : [f + 0.5, 8 - r + 0.5]; }
  function arrowSvg(a, b, flip) { const [x1, y1] = xy(a, flip), [x2, y2] = xy(b, flip); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke:oklch(62% 0.2 145 / .85);stroke-width:.17;stroke-linecap:round" marker-end="url(#ah)"/>`; }

  // ---------------------------------------------------------------- utilidades de ajedrez
  CQ.chess = (fen) => (HAS_CHESS ? new window.Chess(fen) : null);
  CQ.fensFromSan = (sanStr) => {
    const sans = sanStr.trim().split(/\s+/);
    if (!HAS_CHESS) return { sans, fens: [START], lasts: [null] };
    const c = new window.Chess(); const fens = [c.fen()], lasts = [null];
    for (const s of sans) { const mv = c.move(s, { sloppy: true }); if (!mv) break; fens.push(c.fen()); lasts.push([mv.from, mv.to]); }
    return { sans: sans.slice(0, fens.length - 1), fens, lasts };
  };
  const cacheVz = {};

  // ---------------------------------------------------------------- visor (reproducción jugada por jugada)
  CQ.visor = (key, sanStr, o = {}) => {
    const data = cacheVz[key] || (cacheVz[key] = CQ.fensFromSan(sanStr));
    const max = data.fens.length - 1;
    const ply = Math.min(S.ui['vz_' + key] != null ? +S.ui['vz_' + key] : (o.start === 'end' ? max : 0), max);
    const playing = S.ui.vzPlaying === key;
    CQ.vzActive = { key, max };
    let mv = '';
    for (let i = 0; i < data.sans.length; i += 2) {
      mv += `<span class="n">${i / 2 + 1}.</span>`;
      for (const j of [i, i + 1]) mv += j < data.sans.length ? `<button data-act="vz" data-arg="${key}=${j + 1}" ${ply === j + 1 ? 'aria-current="true"' : ''} class="${o.states ? o.states[j] || '' : ''}">${esc(data.sans[j])}</button>` : '<span></span>';
    }
    return `<div class="split" style="grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)">
      <div class="stack">${CQ.board(data.fens[ply], { last: data.lasts[ply], size: o.size || '', label: `Posición tras la jugada ${ply} de ${max}` })}
        <div class="row" role="group" aria-label="Controles del visor">
          ${ui.btn('⏮', 'vz:' + key + '=0', { sz: 'sm', aria: 'aria-label="Ir al inicio"' })}${ui.btn('◀', 'vz:' + key + '=' + Math.max(0, ply - 1), { sz: 'sm', aria: 'aria-label="Jugada anterior"' })}
          ${ui.btn(playing ? '❚❚ Pausa' : '▶ Reproducir', 'vzPlay:' + key, { sz: 'sm', v: 'pri' })}
          ${ui.btn('▶', 'vz:' + key + '=' + Math.min(max, ply + 1), { sz: 'sm', aria: 'aria-label="Jugada siguiente"' })}${ui.btn('⏭', 'vz:' + key + '=' + max, { sz: 'sm', aria: 'aria-label="Ir al final"' })}
          <span class="small dim num">Jugada ${ply} de ${max}</span></div>
        <p class="hint">Teclado: <span class="kbd">←</span> <span class="kbd">→</span> jugada a jugada · <span class="kbd">Inicio</span> <span class="kbd">Fin</span></p></div>
      <div class="stack">${o.side || ''}<div class="card"><div class="card-h"><h3>Jugadas</h3>${o.pgnBtn !== false ? ui.btn('Copiar PGN', 'copiarPgn:' + key, { sz: 'sm', v: 'ghost' }) : ''}</div><div class="moves">${mv}</div></div></div></div>`;
  };
  A.vz = (arg) => { const [k, v] = arg.split('='); S.ui['vz_' + k] = +v; CQ.render(); };
  let vzTimer = null;
  A.vzPlay = (key) => {
    if (S.ui.vzPlaying === key) { S.ui.vzPlaying = null; clearInterval(vzTimer); CQ.render(); return; }
    S.ui.vzPlaying = key; const d = cacheVz[key]; if (+(S.ui['vz_' + key] || 0) >= d.fens.length - 1) S.ui['vz_' + key] = 0;
    clearInterval(vzTimer);
    vzTimer = setInterval(() => {
      const cur = +(S.ui['vz_' + key] || 0);
      if (S.ui.vzPlaying !== key || cur >= d.fens.length - 1) { S.ui.vzPlaying = null; clearInterval(vzTimer); CQ.render(); return; }
      S.ui['vz_' + key] = cur + 1; CQ.render();
    }, 900);
    CQ.render();
  };
  A.copiarPgn = (key) => {
    const d = cacheVz[key]; const txt = d.sans.map((s, i) => (i % 2 === 0 ? `${i / 2 + 1}. ` : '') + s).join(' ');
    const ok = () => CQ.toast('PGN copiado');
    try { navigator.clipboard.writeText(txt).then(ok, () => CQ.toast('No se pudo copiar; selecciona la lista de jugadas', 'err')); } catch (e) { CQ.toast('No se pudo copiar; selecciona la lista de jugadas', 'err'); }
  };
  CQ.onKey = (ev) => {
    const vz = CQ.vzActive; if (!vz || !document.querySelector('.moves')) return;
    const cur = +(S.ui['vz_' + vz.key] || 0);
    const map = { ArrowLeft: Math.max(0, cur - 1), ArrowRight: Math.min(vz.max, cur + 1), Home: 0, End: vz.max };
    if (ev.key in map) { ev.preventDefault(); S.ui['vz_' + vz.key] = map[ev.key]; CQ.render(); }
  };

  // ---------------------------------------------------------------- partida en vivo simulada
  CQ.nuevaPartida = (rival = 'p2', control = '10+5', yo = 'w') => {
    const [min, inc] = control.split('+').map(Number);
    S.game = { id: 'g1', chess: CQ.chess(), yo, rival, control, clocks: { w: min * 60000, b: min * 60000 }, inc: inc * 1000,
      estado: 'EN_CURSO', sel: null, last: null, tablas: null, espectadores: 3, reconectando: false, promo: null, sans: [] };
    if (yo === 'b') setTimeout(rivalMueve, 900);
    return S.game;
  };
  CQ.juegoActual = () => S.game || CQ.nuevaPartida();
  function turno() { const g = S.game; return g.chess ? g.chess.turn() : (g.sans.length % 2 ? 'b' : 'w'); }
  CQ.turno = turno;
  A.sq = (sq) => {
    const g = S.game; if (!g || g.estado !== 'EN_CURSO' || !g.chess) return;
    if (S.estado === 'offline') { CQ.toast('Sin conexión: tu jugada se enviará al reconectar', 'err'); return; }
    if (turno() !== g.yo) { CQ.toast('Espera la jugada de tu rival', 'info', { ms: 2000 }); return; }
    const pc = g.chess.get(sq);
    if (g.sel) {
      const legal = g.chess.moves({ square: g.sel, verbose: true }).filter((m) => m.to === sq);
      if (legal.length) {
        if (legal.some((m) => m.promotion)) { g.promo = { from: g.sel, to: sq }; promoDialog(); return; }
        hacer({ from: g.sel, to: sq }); return;
      }
    }
    g.sel = pc && pc.color === g.yo ? sq : null; CQ.render();
  };
  function promoDialog() {
    const g = S.game;
    CQ.open({ title: 'Coronar el peón', body: `<p class="muted">Elige la pieza en la que se convierte tu peón en ${g.promo.to}.</p><div class="row" style="justify-content:center">${['q', 'r', 'b', 'n'].map((p) => `<button class="btn lg" style="font-size:36px;min-width:72px" data-act="promo" data-arg="${p}" aria-label="${{ q: 'Dama', r: 'Torre', b: 'Alfil', n: 'Caballo' }[p]}"><span class="pc ${g.yo}">${GLYPH[p]}</span></button>`).join('')}</div>` });
  }
  A.promo = (p) => { const g = S.game; const pr = g.promo; g.promo = null; S.overlay = null; hacer({ ...pr, promotion: p }); };
  function hacer(mv) {
    const g = S.game; const r = g.chess.move(mv); if (!r) return;
    g.clocks[r.color] += g.inc; g.sel = null; g.last = [r.from, r.to]; g.sans.push(r.san);
    CQ.render(); if (!checkFin()) setTimeout(rivalMueve, 900 + Math.random() * 1600);
  }
  function rivalMueve() {
    const g = S.game; if (!g || g.estado !== 'EN_CURSO' || !g.chess || turno() === g.yo) return;
    if (g.reconectando) { setTimeout(rivalMueve, 1500); return; }
    const ms = g.chess.moves({ verbose: true });
    const caps = ms.filter((m) => m.captured); const pool = caps.length && Math.random() < 0.7 ? caps : ms;
    const m = pool[Math.floor(Math.random() * pool.length)];
    const r = g.chess.move(m); g.clocks[r.color] += g.inc; g.last = [r.from, r.to]; g.sans.push(r.san);
    if (!checkFin()) CQ.render();
  }
  function checkFin() {
    const g = S.game; const c = g.chess; if (!c.game_over()) return false;
    let res, fin;
    if (c.in_checkmate()) { res = c.turn() === 'w' ? '0-1' : '1-0'; fin = 'jaque mate'; }
    else { res = '½-½'; fin = c.in_stalemate() ? 'rey ahogado' : 'tablas por material o repetición'; }
    terminar(res, fin); return true;
  }
  function terminar(res, fin) {
    const g = S.game; g.estado = 'TERMINADA'; g.resultado = res; g.fin = fin; g.sel = null;
    const gane = (res === '1-0' && g.yo === 'w') || (res === '0-1' && g.yo === 'b');
    g.delta = res === '½-½' ? 1 : gane ? 9 : -8;
    S.overlay = null;
    CQ.render();
    setTimeout(() => CQ.notify({ tipo: 'elo.updated', icono: g.delta >= 0 ? '↗' : '↘', titulo: `Tu ELO rápido ${g.delta >= 0 ? 'subió +' : 'bajó '}${g.delta}`, texto: `Partida contra ${CQ.nombre(g.rival)} · ${fin}`, ir: 'v3-5', accion: 'Ver con el visor' }), 700);
  }
  CQ.terminar = terminar;
  A.tablas = () => {
    const g = S.game; g.tablas = 'ofrecida'; CQ.toast('Ofreciste tablas', 'info', { ms: 2500 }); CQ.render();
    setTimeout(() => { if (g.tablas === 'ofrecida') { g.tablas = null; CQ.toast(`${CQ.nombre(g.rival)} rechazó las tablas`, 'info'); CQ.render(); } }, 2800);
  };
  A.tablasRecibidas = () => { S.game.tablas = 'recibida'; CQ.render(); };
  A.aceptarTablas = () => terminar('½-½', 'tablas acordadas');
  A.rechazarTablas = () => { S.game.tablas = null; CQ.toast('Rechazaste las tablas'); CQ.render(); };
  A.abandonar = () => CQ.confirm({ title: '¿Abandonar la partida?', text: 'Pierdes la partida y tu ELO rápido baja. No se puede deshacer.', ok: 'Abandonar', danger: true,
    onOk: () => terminar(S.game.yo === 'w' ? '0-1' : '1-0', 'abandono') });
  A.cortarRed = () => {
    const g = S.game; g.reconectando = true; CQ.render();
    setTimeout(() => { g.reconectando = false; CQ.toast('Reconectado · estado recuperado del servidor'); CQ.render(); }, 3500);
  };
  A.revancha = () => { CQ.nuevaPartida(S.game.rival, S.game.control, S.game.yo === 'w' ? 'b' : 'w'); CQ.toast('Revancha aceptada · ahora juegas con ' + (S.game.yo === 'w' ? 'blancas' : 'negras')); CQ.go('v3-4'); };

  // Reloj: lo descuenta el "servidor" (este intervalo), el componente solo pinta.
  setInterval(() => {
    const g = S.game; if (!g || g.estado !== 'EN_CURSO' || !g.chess || g.reconectando) return;
    const t = turno(); g.clocks[t] = Math.max(0, g.clocks[t] - 200);
    if (g.clocks[t] === 0) { terminar(t === 'w' ? '0-1' : '1-0', 'tiempo'); return; }
    document.querySelectorAll('[data-clock]').forEach((el) => {
      const side = el.dataset.clock; el.querySelector('.time').textContent = CQ.fmtClock(g.clocks[side]);
      el.classList.toggle('run', side === t); el.classList.toggle('low', g.clocks[side] < 30000);
    });
  }, 200);
  CQ.fmtClock = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  CQ.reloj = (side, pid) => {
    const g = S.game; const t = turno();
    return `<div class="clock ${g.estado === 'EN_CURSO' && t === side ? 'run' : ''} ${g.clocks[side] < 30000 ? 'low' : ''}" data-clock="${side}">
      <div class="row">${ui.av(pid)}<div><strong>${esc(CQ.nombre(pid))}</strong><div class="small dim">${side === 'w' ? 'Blancas' : 'Negras'} · ${CQ.P(pid).ratings.rapido}</div></div></div>
      <span class="time" aria-label="Tiempo restante">${CQ.fmtClock(g.clocks[side])}</span></div>`;
  };

  // ---------------------------------------------------------------- gráficos SVG
  CQ.chart = {
    line(vals, labels, o = {}) {
      const W = 560, H = o.h || 190, L = 40, R = 46, T = 14, B = 26;
      const min = Math.floor((Math.min(...vals) - 15) / 50) * 50, max = Math.ceil((Math.max(...vals) + 15) / 50) * 50;
      const x = (i) => L + (i * (W - L - R)) / (vals.length - 1), y = (v) => T + ((max - v) * (H - T - B)) / (max - min);
      const ticks = []; for (let v = min; v <= max; v += (max - min) / 4) ticks.push(Math.round(v));
      const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
      const last = vals.length - 1;
      return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || 'Evolución del rating')}: de ${vals[0]} a ${vals[last]}">
        <g class="grid">${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('')}</g>
        ${labels.map((l, i) => (i % 2 === 0 || i === last ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${l}</text>` : '')).join('')}
        <path class="area" d="M${x(0)},${H - B} L${pts.join(' L')} L${x(last)},${H - B} Z"/>
        <path class="line" d="M${pts.join(' L')}"/>
        <circle class="end" cx="${x(last)}" cy="${y(vals[last])}" r="5"/><text class="endl" x="${x(last) + 9}" y="${y(vals[last]) + 4}">${vals[last]}</text></svg>`;
    },
    spark(vals) {
      const W = 88, H = 28, min = Math.min(...vals), max = Math.max(...vals) || 1;
      const pts = vals.map((v, i) => `${((i * (W - 6)) / (vals.length - 1) + 3).toFixed(1)},${(H - 4 - ((v - min) * (H - 8)) / (max - min || 1)).toFixed(1)}`);
      const l = pts[pts.length - 1].split(',');
      return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M${pts.join(' L')}"/><circle cx="${l[0]}" cy="${l[1]}" r="2.6"/></svg>`;
    },
  };
})();
