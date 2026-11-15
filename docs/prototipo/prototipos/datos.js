/* Datos simulados del prototipo. Todos los nombres, clubes y torneos son ficticios.
   Reglas que se respetan: a terceros nunca RUT, email, fecha de nacimiento ni género;
   los menores se muestran con el apellido abreviado; cada rating lleva su fuente y período. */
(function () {
  'use strict';

  const CLUBES = [
    { id: 'c1', nombre: 'Club Alfil de Ñuñoa', region: 'Metropolitana' },
    { id: 'c2', nombre: 'Club Torre de Valparaíso', region: 'Valparaíso' },
    { id: 'c3', nombre: 'Club Caballo Negro', region: 'Biobío' },
    { id: 'c4', nombre: 'Academia Enroque Maipú', region: 'Metropolitana' },
    { id: 'c5', nombre: 'Club Peón Pasado', region: 'Coquimbo' },
    { id: 'c6', nombre: 'Club Escaque Temuco', region: 'La Araucanía' },
  ];

  // [id, nombres, apellidos, menor, club, título, base de rating]
  const BASE = [
    ['p1', 'Tomás', 'Rivas Lagos', true, 'c1', '', 1290],
    ['p2', 'Sofía', 'Muñoz Araya', true, 'c1', '', 1420],
    ['p3', 'Benjamín', 'Contreras Díaz', false, 'c2', 'FM', 2210],
    ['p4', 'Martina', 'Rojas Silva', true, 'c1', '', 1180],
    ['p5', 'Vicente', 'Morales Fuentes', true, 'c4', '', 1050],
    ['p6', 'Agustina', 'Reyes Tapia', false, 'c3', '', 1730],
    ['p7', 'Matías', 'Espinoza Vera', false, 'c1', 'CM', 2040],
    ['p8', 'Florencia', 'Castro Pino', true, 'c4', '', 1510],
    ['p9', 'Joaquín', 'Sepúlveda Ortiz', false, 'c1', '', 1650],
    ['p10', 'Isidora', 'Navarro León', true, 'c1', '', 1340],
    ['p11', 'Lucas', 'Herrera Campos', false, 'c4', '', 1880],
    ['p12', 'Emilia', 'Fuentealba Ríos', false, 'c3', '', 1590],
    ['p13', 'Diego', 'Valenzuela Soto', false, 'c2', 'FM', 2280],
    ['p14', 'Antonia', 'Pizarro Mena', true, 'c1', '', 960],
    ['p15', 'Cristóbal', 'Gutiérrez Bravo', false, 'c5', '', 1760],
    ['p16', 'Catalina', 'Vargas Molina', false, 'c2', 'WFM', 1990],
    ['p17', 'Maximiliano', 'Torres Jara', true, 'c6', '', 1470],
    ['p18', 'Josefa', 'Sandoval Riquelme', false, 'c6', '', 1620],
    ['p19', 'Felipe', 'Carrasco Leiva', false, 'c3', 'IM', 2390],
    ['p20', 'Renata', 'Figueroa Salinas', true, 'c5', '', 1230],
    ['p21', 'Gabriel', 'Alarcón Cáceres', false, 'c4', '', 1810],
    ['p22', 'Trinidad', 'Olivares Peña', true, 'c1', '', 1380],
    ['p23', 'Ignacio', 'Bustos Garrido', false, 'c5', '', 1540],
    ['p24', 'Amanda', 'Cortés Vidal', false, 'c6', '', 1700],
    ['p25', 'Camila', 'Fuentes Ibarra', false, 'c1', '', 1830],
  ];

  function seeded(seed) { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
  const rnd = seeded(42);

  const JUGADORES = BASE.map(([id, nombres, apellidos, menor, club, titulo, r], i) => {
    const j = (n) => Math.round(r + (rnd() - 0.5) * n);
    const fed = !menor || r > 1300;
    return {
      id, nombres, apellidos, menor, club, titulo,
      region: CLUBES.find((c) => c.id === club).region,
      categoria: menor ? (r < 1100 ? 'Sub-10' : r < 1350 ? 'Sub-12' : 'Sub-14') : (id === 'p19' ? 'Absoluto' : 'Todo competidor'),
      ratings: {
        nacional: fed ? j(80) : null,
        fideStd: r > 1500 ? j(90) : null,
        fideRap: r > 1450 ? j(120) : null,
        fideBlz: r > 1600 ? j(140) : null,
        bala: j(200), relampago: j(150), rapido: r, clasico: j(100),
        lichess: i % 3 === 0 ? j(260) + 150 : null,
        chesscom: i % 4 === 1 ? j(240) + 50 : null,
      },
      online: i % 3 !== 2,
    };
  });

  const PERIODOS = { nacional: 'Federación · oct-2026', fideStd: 'FIDE · lista nov-2026', fideRap: 'FIDE · lista nov-2026',
    fideBlz: 'FIDE · lista nov-2026', bala: 'ChessQuery · al día', relampago: 'ChessQuery · al día', rapido: 'ChessQuery · al día',
    clasico: 'ChessQuery · al día', lichess: 'Lichess · sincronizado hoy 09:12', chesscom: 'Chess.com · sincronizado hoy 09:12' };
  const RATING_NOMBRE = { nacional: 'Nacional', fideStd: 'FIDE clásico', fideRap: 'FIDE rápido', fideBlz: 'FIDE blitz',
    bala: 'Bala', relampago: 'Relámpago', rapido: 'Rápido', clasico: 'Clásico', lichess: 'Lichess', chesscom: 'Chess.com' };

  // Historial de 12 meses por ritmo del jugador demo (dic-2025 → nov-2026)
  const MESES = ['dic', 'ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov'];
  function serie(fin, paso, ruido) {
    const r = seeded(fin);
    const out = []; let v = fin - paso * 11;
    for (let i = 0; i < 12; i++) { out.push(Math.round(v + (r() - 0.5) * ruido)); v += paso; }
    out[11] = fin; return out;
  }
  const HISTORIAL = {
    rapido: serie(1290, 14, 40), relampago: serie(1235, 9, 60), bala: serie(1160, 4, 80), clasico: serie(1310, 6, 30),
  };

  const FEDERACION = [
    { id: 'f1', titulo: 'Abierto Regional de Valparaíso', ciudad: 'Viña del Mar', region: 'Valparaíso', inicio: '2026-11-21', fin: '2026-11-22', ritmo: 'Rápido', control: '15+5', rondas: 7, nacional: true, fide: true },
    { id: 'f2', titulo: 'Torneo Aniversario Club Escaque', ciudad: 'Temuco', region: 'La Araucanía', inicio: '2026-11-28', fin: '2026-11-28', ritmo: 'Blitz', control: '3+2', rondas: 9, nacional: true, fide: false },
    { id: 'f3', titulo: 'Clasificatorio Juvenil Sur', ciudad: 'Concepción', region: 'Biobío', inicio: '2026-12-05', fin: '2026-12-07', ritmo: 'Clásico', control: '90+30', rondas: 6, nacional: true, fide: true },
    { id: 'f4', titulo: 'Rápido de Primavera La Serena', ciudad: 'La Serena', region: 'Coquimbo', inicio: '2026-12-12', fin: '2026-12-12', ritmo: 'Rápido', control: '10+5', rondas: 7, nacional: true, fide: false },
    { id: 'f5', titulo: 'Abierto de Santiago Centro', ciudad: 'Santiago', region: 'Metropolitana', inicio: '2026-12-18', fin: '2026-12-20', ritmo: 'Clásico', control: '90+30', rondas: 7, nacional: true, fide: true },
    { id: 'f6', titulo: 'Blitz de Fin de Año', ciudad: 'Rancagua', region: "O'Higgins", inicio: '2026-12-27', fin: '2026-12-27', ritmo: 'Blitz', control: '3+2', rondas: 11, nacional: false, fide: false },
  ];

  // Partidas en formato SAN (todas legales)
  const PARTIDAS_PGN = {
    opera: 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#',
    pastor: 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#',
    italiana: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6 Nbd2 Re8 Nf1 Be6',
  };

  const PARTIDAS = [
    { id: 'g1', estado: 'EN_CURSO', blancas: 'p1', negras: 'p2', control: '10+5', ritmo: 'Rápido', rated: true, inicio: 'hace 4 min' },
    { id: 'g2', estado: 'PENDIENTE', blancas: 'p7', negras: 'p1', control: '5+3', ritmo: 'Relámpago', rated: true, inicio: 'hace 12 min', retador: 'p7' },
    { id: 'g3', estado: 'TERMINADA', blancas: 'p1', negras: 'p10', control: '10+5', ritmo: 'Rápido', rated: true, resultado: '1-0', fin: 'jaque mate', delta: +9, pgn: 'opera', fecha: 'ayer' },
    { id: 'g4', estado: 'TERMINADA', blancas: 'p4', negras: 'p1', control: '3+2', ritmo: 'Relámpago', rated: true, resultado: '½-½', fin: 'tablas acordadas', delta: +1, pgn: 'italiana', fecha: '11 nov' },
    { id: 'g5', estado: 'TERMINADA', blancas: 'p1', negras: 'p14', control: '10+0', ritmo: 'Rápido', rated: false, resultado: '1-0', fin: 'jaque mate', delta: 0, pgn: 'pastor', fecha: '9 nov' },
  ];

  const SALAS = [
    { id: 's1', nombre: 'Taller 7°B · Colegio Los Aromos', codigo: 'K7P2QX', tableros: 4, cupo: 12, abierta: true,
      miembros: ['p1', 'p2', 'p4', 'p5', 'p10', 'p14', 'p20', 'p22', 'p17'],
      asientos: [['p1', 'p2'], ['p4', 'p10'], ['p5', 'p14'], ['p20', 'p22']] },
    { id: 's2', nombre: 'Club juvenil del sábado', codigo: 'M3TQ8Z', tableros: 8, cupo: 20, abierta: false, miembros: ['p8', 'p17'], asientos: [] },
  ];

  const ROSTER_ETIQUETAS = { p1: ['Sub-14', 'Taller'], p2: ['Sub-14'], p4: ['Sub-12', 'Taller'], p5: ['Sub-10'], p7: ['Adulto', 'Monitor'],
    p9: ['Adulto'], p10: ['Sub-14'], p14: ['Sub-10', 'Taller'], p22: ['Sub-14'], p25: ['Profesora'] };
  const PROVISORIOS = [
    { id: 'x1', nombres: 'Bastián', apellidos: 'Lagos Muñoz', menor: true, etiquetas: ['Sub-12'], invitado: true },
    { id: 'x2', nombres: 'Rocío', apellidos: 'Aravena Díaz', menor: false, etiquetas: ['Adulto'], invitado: false },
  ];

  const CSV_EJEMPLO = [
    { fila: 2, nombre: 'Pedro Lillo Araya', anio: 2014, fide: '', estado: 'ok' },
    { fila: 3, nombre: 'Javiera Mora Pérez', anio: 2012, fide: '', estado: 'ok' },
    { fila: 4, nombre: 'Andrés Soto Vial', anio: 1988, fide: '3412906', estado: 'ok' },
    { fila: 5, nombre: 'Isidora Navarro León', anio: 2013, fide: '', estado: 'dup', motivo: 'Ya está en tu roster' },
    { fila: 6, nombre: 'Camilo Ruiz', anio: 2031, fide: '', estado: 'err', motivo: 'Año de nacimiento fuera de rango' },
    { fila: 7, nombre: 'Elena Brito Saa', anio: 2010, fide: '', estado: 'ok' },
    { fila: 8, nombre: 'Rodrigo Paz Leal', anio: 1975, fide: '34x', estado: 'err', motivo: 'Id FIDE con caracteres no numéricos' },
    { fila: 9, nombre: 'Matilde Gómez Ortiz', anio: 2015, fide: '', estado: 'ok' },
  ];

  const AVISOS_INICIALES = [
    { id: 'n1', tipo: 'game.challenge', icono: '⚔', titulo: 'Matías Espinoza te desafió', texto: 'Relámpago 5+3 · por rating', cuando: 'hace 12 min', leido: false, ir: 'v3-3', accion: 'Ver desafío' },
    { id: 'n2', tipo: 'tournament.round.generated', icono: '♜', titulo: 'Pareo de la ronda 3 publicado', texto: 'Abierto de Primavera · juegas en la mesa 4 con blancas', cuando: 'hace 40 min', leido: false, ir: 'v6-2', accion: 'Ver mi mesa' },
    { id: 'n3', tipo: 'elo.updated', icono: '↗', titulo: 'Tu ELO rápido subió +9', texto: 'Partida contra Isidora N. · ahora 1290', cuando: 'ayer', leido: true, ir: 'v3-5', accion: 'Ver partida' },
    { id: 'n4', tipo: 'friend.request.accepted', icono: '♙', titulo: 'Martina R. aceptó tu solicitud', texto: 'Ahora son amigos', cuando: '11 nov', leido: true, ir: 'v2-4' },
  ];

  // Eventos que se pueden disparar desde la barra de demo (nombres de docs/events.md)
  const EVENTOS_DEMO = [
    { tipo: 'friend.request.created', icono: '♙', titulo: 'Florencia C. quiere ser tu amiga', texto: 'Solicitud de amistad', ir: 'v2-4', accion: 'Responder' },
    { tipo: 'game.challenge', icono: '⚔', titulo: 'Joaquín Sepúlveda te desafió', texto: 'Rápido 10+5 · por rating', ir: 'v3-3', accion: 'Ver desafío' },
    { tipo: 'tournament.round.generated', icono: '♜', titulo: 'Pareo de la ronda 4 publicado', texto: 'Abierto de Primavera · mesa 2 con negras', ir: 'v6-2', accion: 'Ver mi mesa' },
    { tipo: 'game.finished', icono: '♚', titulo: 'Tu partida terminó: ganaste', texto: 'Contra Sofía M. · jaque mate en 33', ir: 'v3-5', accion: 'Ver con el visor' },
    { tipo: 'elo.updated', icono: '↗', titulo: 'Tu ELO relámpago subió +12', texto: 'Ahora 1247 · tu mejor marca del año', ir: 'v1-6' },
    { tipo: 'tournament.finished', icono: '♛', titulo: 'Terminó el Abierto de Primavera', texto: 'Quedaste 5.º de 16 · 3,5 puntos', ir: 'v6-4', accion: 'Ver clasificación' },
    { tipo: 'rating.updated', icono: '⟳', titulo: 'Tus ratings de Lichess se actualizaron', texto: 'Rápido 1512 · Blitz 1438', ir: 'v2-1' },
    { tipo: 'player.claimed', icono: '✓', titulo: 'Bastián Lagos reclamó su perfil', texto: 'Ya no es provisorio en tu roster', ir: 'v4-4', rol: 'organizador' },
    { tipo: 'subscription.changed', icono: '★', titulo: 'Tu club pasó al plan PRO', texto: 'Roster y torneos sin límite', ir: 'v4-6', rol: 'organizador' },
  ];

  window.CQ_DATA = { CLUBES, JUGADORES, PERIODOS, RATING_NOMBRE, MESES, HISTORIAL, FEDERACION, PARTIDAS_PGN, PARTIDAS,
    SALAS, ROSTER_ETIQUETAS, PROVISORIOS, CSV_EJEMPLO, AVISOS_INICIALES, EVENTOS_DEMO, seeded };
})();
