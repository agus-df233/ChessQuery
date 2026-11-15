/* Motor de torneo simulado: suizo simple, desempates Buchholz y Sonneborn-Berger, inscripciones y acreditación. */
(function () {
  'use strict';
  const CQ = window.CQ, D = CQ.D;
  const rnd = D.seeded(7);
  const PUNTOS = { '1-0': [1, 0], '0-1': [0, 1], '½-½': [0.5, 0.5] };

  const t1 = {
    id: 't1', nombre: 'Abierto de Primavera 2026', club: 'c1', sede: 'Gimnasio Municipal de Ñuñoa', fecha: '2026-11-14',
    sistema: 'Suizo', rondas: 5, control: '15+5', ritmo: 'Rápido', estado: 'EN_JUEGO', valida: 'ELO ChessQuery rápido',
    jugadores: ['p1', 'p2', 'p3', 'p4', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12', 'p13', 'p16', 'p18', 'p21', 'p22'],
    rondasData: [], fresh: null,
  };
  const t2 = {
    id: 't2', nombre: 'Rápido Escolar de Diciembre', club: 'c1', sede: 'Colegio Los Aromos', fecha: '2026-12-06', sistema: 'Suizo',
    rondas: 5, control: '10+5', ritmo: 'Rápido', estado: 'INSCRIPCION', cupo: 10, aprobacion: true, categorias: 'Sub-10 a Sub-16',
    insc: [
      ['p1', 'CONFIRMADA', true], ['p2', 'CONFIRMADA', true], ['p8', 'CONFIRMADA', false], ['p10', 'CONFIRMADA', true], ['p20', 'CONFIRMADA', false],
      ['p22', 'CONFIRMADA', false], ['p4', 'PENDIENTE', false], ['p5', 'PENDIENTE', false], ['p17', 'PENDIENTE', false],
      ['p14', 'ESPERA', false], ['p12', 'RETIRADA', false],
    ].map(([p, e, presente], i) => ({ p, e, presente, codigo: 'CQ-' + (4821 + i * 37) })),
  };
  const T = (CQ.T = { t1, t2, lista: [t1, t2] });
  T.byId = (id) => T.lista.find((t) => t.id === id) || t1;

  function res(t, r, pid) {
    const ronda = t.rondasData[r]; if (!ronda) return null;
    for (const m of ronda.mesas) {
      if (m.w === pid && m.res) return { pts: PUNTOS[m.res][0], rival: m.b };
      if (m.b === pid && m.res) return { pts: PUNTOS[m.res][1], rival: m.w };
    }
    return null;
  }
  T.puntos = (t, pid) => t.rondasData.reduce((a, _, r) => a + ((res(t, r, pid) || {}).pts || 0), 0);
  T.clasificacion = (t) => {
    const pts = Object.fromEntries(t.jugadores.map((p) => [p, T.puntos(t, p)]));
    return t.jugadores.map((p) => {
      let bh = 0, sb = 0, pj = 0;
      t.rondasData.forEach((_, r) => { const x = res(t, r, p); if (x) { pj++; bh += pts[x.rival]; sb += x.pts * pts[x.rival]; } });
      return { p, pts: pts[p], bh, sb, pj, elo: CQ.P(p).ratings.rapido };
    }).sort((a, b) => b.pts - a.pts || b.bh - a.bh || b.sb - a.sb || b.elo - a.elo);
  };
  function jugaron(t, a, b) { return t.rondasData.some((r) => r.mesas.some((m) => (m.w === a && m.b === b) || (m.w === b && m.b === a))); }
  function blancas(t, p) { return t.rondasData.reduce((a, r) => a + r.mesas.filter((m) => m.w === p).length, 0); }
  T.parear = (t) => {
    const orden = T.clasificacion(t).map((x) => x.p); const libres = [...orden]; const mesas = [];
    while (libres.length > 1) {
      const a = libres.shift(); let i = libres.findIndex((b) => !jugaron(t, a, b)); if (i < 0) i = 0;
      const b = libres.splice(i, 1)[0];
      const aW = blancas(t, a) <= blancas(t, b);
      mesas.push({ mesa: mesas.length + 1, w: aW ? a : b, b: aW ? b : a, res: null, planilla: null });
    }
    const ronda = { n: t.rondasData.length + 1, mesas };
    t.rondasData.push(ronda); return ronda;
  };
  T.simular = (m) => {
    const dw = CQ.P(m.w).ratings.rapido - CQ.P(m.b).ratings.rapido; const pw = 1 / (1 + Math.pow(10, -dw / 400));
    const x = rnd(); m.res = x < 0.14 ? '½-½' : x < 0.14 + pw * 0.86 ? '1-0' : '0-1';
  };
  // Estado inicial: rondas 1 y 2 completas; ronda 3 con 3 de 8 resultados cargados.
  for (let r = 0; r < 2; r++) T.parear(t1).mesas.forEach(T.simular);
  const r3 = T.parear(t1);
  r3.mesas.forEach((m) => { if (m.mesa <= 3 && m.w !== 'p1' && m.b !== 'p1') T.simular(m); });
  if (r3.mesas[0].res) r3.mesas[0].planilla = 'publicada';

  T.rondaActual = (t) => t.rondasData[t.rondasData.length - 1];
  T.miMesa = (t, pid) => { const r = T.rondaActual(t); return r && r.mesas.find((m) => m.w === pid || m.b === pid); };
  T.rondaCompleta = (t) => T.rondaActual(t).mesas.every((m) => m.res);
  T.cargados = (t) => T.rondaActual(t).mesas.filter((m) => m.res).length;
  T.mesa = (t, r, b) => (t.rondasData[r - 1] || { mesas: [] }).mesas.find((m) => m.mesa === +b);
  T.ordenMesas = (ronda) => [...ronda.mesas].sort((a, b) => a.mesa - b.mesa);
})();
