import type { Page } from '@playwright/test';

/**
 * Datos fijos (ficticios) para las pruebas visuales: con la API simulada y el reloj congelado, la misma vista se ve
 * igual en cada corrida y una captura distinta es un cambio real de diseño.
 */
export const FROZEN_TIME = new Date('2026-10-10T15:00:00-03:00');
export const TOURNAMENT_ID = 77;

const ref = (playerId: number, name: string, rating: number, title: string | null = null) => ({ playerId, name, title, rating });
const P = [ref(1, 'Valentina Muñoz', 1920, 'WFM'), ref(2, 'Tomás González', 1880), ref(3, 'Catalina Díaz', 1810),
  ref(4, 'Benjamín Pérez', 1765), ref(5, 'Javiera Soto', 1702), ref(6, 'Vicente S.', 1640)];

export const LIVE = {
  version: 5,
  detail: {
    tournament: {
      id: TOURNAMENT_ID, name: 'Liga de Otoño Club Andino', city: 'Santiago', region: 'Metropolitana', startDate: '2026-10-10',
      endDate: null, format: 'SWISS', roundsPlanned: 5, currentRound: 2, timeControl: '15+10', baseMinutes: 15, incrementSeconds: 10,
      category: 'RAPID', rated: true, status: 'IN_PROGRESS', organizationId: 3, playerCount: 6, pendingCount: 0, waitlistCount: 0,
      registrationClosesAt: null, maxPlayers: 24, requiresApproval: false, minRating: null, maxRating: null, checkinRequired: true,
    },
    players: P.map((player, i) => ({ startRank: i + 1, player, clubName: i % 2 ? 'Club Andino' : null, withdrawnFromRound: null })),
  },
  rounds: [ // mismo orden que la API: de la ronda 1 a la actual
    { number: 1, complete: true, boards: [
      { board: 1, white: P[0], black: P[3], result: 'WHITE_WINS', resultLabel: '1-0' },
      { board: 2, white: P[4], black: P[1], result: 'DRAW', resultLabel: '½-½' },
      { board: 3, white: P[2], black: P[5], result: 'WHITE_WINS', resultLabel: '1-0' },
    ] },
    { number: 2, complete: false, boards: [
      { board: 1, white: P[2], black: P[0], result: null, resultLabel: null },
      { board: 2, white: P[1], black: P[4], result: 'WHITE_WINS', resultLabel: '1-0' },
      { board: 3, white: P[5], black: P[3], result: null, resultLabel: null },
    ] },
  ],
  standings: [
    { position: 1, player: P[1], points: 1.5, buchholzCut1: 1.0, buchholz: 1.5, sonnebornBerger: 1.25, wins: 1, played: 2 },
    { position: 2, player: P[0], points: 1.0, buchholzCut1: 0.5, buchholz: 1.0, sonnebornBerger: 0.5, wins: 1, played: 1 },
    { position: 3, player: P[2], points: 1.0, buchholzCut1: 0.0, buchholz: 0.0, sonnebornBerger: 0.0, wins: 1, played: 1 },
    { position: 4, player: P[4], points: 0.5, buchholzCut1: 1.5, buchholz: 1.5, sonnebornBerger: 0.75, wins: 0, played: 2 },
    { position: 5, player: P[3], points: 0.0, buchholzCut1: 1.0, buchholz: 1.0, sonnebornBerger: 0.0, wins: 0, played: 1 },
    { position: 6, player: P[5], points: 0.0, buchholzCut1: 1.0, buchholz: 1.0, sonnebornBerger: 0.0, wins: 0, played: 1 },
  ],
};

const notFound = { status: 404, error: 'NOT_FOUND', message: 'Sin datos en la prueba visual', timestamp: FROZEN_TIME.toISOString() };

const base = `/api/public/tournaments/${TOURNAMENT_ID}`;
/** El torneo por cada ruta pública que consultan las vistas: todas con los mismos datos de LIVE. */
const PUBLIC: Record<string, unknown> = {
  [base]: LIVE.detail, [`${base}/live`]: LIVE, [`${base}/rounds`]: LIVE.rounds, [`${base}/standings`]: LIVE.standings,
};

/**
 * API simulada: el torneo responde con LIVE en todas sus rutas públicas y su long poll queda abierto (sin cambios);
 * el resto, 404. Una ruta del torneo sin simular hace que la vista dependa de qué respuesta llega primero.
 */
export async function mockApi(page: Page) {
  // Solo la API (/api/...): Vite sirve los módulos de la app desde /src/api/..., que no deben tocarse
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.has('afterVersion')) return; // long poll sin novedades: queda pendiente
    if (url.pathname in PUBLIC) return route.fulfill({ json: PUBLIC[url.pathname] });
    return route.fulfill({ status: 404, json: notFound });
  });
}
