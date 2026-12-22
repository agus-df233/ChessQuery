import { expect, test, type Page } from '@playwright/test';
import { actor, json, type Actor } from './support/api';

/**
 * Criterio de aceptación del taller: se juega 1v1 en tiempo real, fluido, en todos los ritmos que ofrece la web
 * (PRESETS de src/lib/timeControl.ts). Dos navegadores: cada jugada se ve al instante en el propio tablero (jugada
 * optimista) y le llega al rival en menos de un segundo; los relojes corren; en bala, la partida termina sola por tiempo.
 */
const MODALIDADES: [minutes: number, increment: number, label: RegExp][] = [
  [1, 0, /Bala 1\+0/], [3, 2, /Relámpago 3\+2/], [5, 0, /Relámpago 5\+0/], [10, 0, /Rápida 10\+0/],
  [10, 5, /Rápida 10\+5/], [15, 10, /Rápida 15\+10/], [30, 0, /Clásica 30\+0/],
];

// Italiana: 6 jugadas por lado sin mate (termina con 6... Ab4+, jaque de alfil que no cierra la partida)
const JUGADAS = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d4', 'e5d4', 'c3d4', 'c5b4'];

/** Mayor demora aceptable entre la jugada y que el rival la vea (objetivo del plan de pruebas). */
const MAX_RIVAL_MS = 1_000;

let ana: Actor;
let luis: Actor;

test.beforeAll(async ({ browser }) => {
  ana = await actor(browser, 'Ana');
  luis = await actor(browser, 'Luis');
});

const square = (page: Page, sq: string) => page.getByRole('button', { name: new RegExp(`^${sq},`) });

/** Juega una jugada con dos clics y mide cuánto tarda en verla cada lado. */
async function play(mover: Page, rival: Page, uci: string) {
  const [from, to] = [uci.slice(0, 2), uci.slice(2, 4)];
  await expect(mover.getByText('Tu turno')).toBeVisible();
  await square(mover, from).click();
  const start = Date.now();
  await square(mover, to).click();
  // En mi tablero la pieza ya está en destino (sin esperar al servidor)
  await expect(square(mover, to)).not.toHaveAccessibleName(/vacía/, { timeout: 1_000 });
  const own = Date.now() - start;
  // El rival la recibe por WebSocket: ahora es su turno
  await expect(rival.getByText('Tu turno')).toBeVisible({ timeout: 5_000 });
  const toRival = Date.now() - start;
  return { own, toRival };
}

/** El reloj que está corriendo (ChessClock marca con `cq-clock-running` al jugador con el turno). */
const runningClock = (page: Page) => page.locator('[role="timer"].cq-clock-running');

for (const [minutes, increment, label] of MODALIDADES) {
  test(`1v1 en vivo a ${minutes}+${increment}: jugadas al instante y relojes que corren`, async () => {
    const game = await json<{ id: number }>(ana.api.post('/api/games',
      { data: { opponentId: luis.id, minutes, incrementSeconds: increment, color: 'WHITE', rated: true } }));
    await json(luis.api.post(`/api/games/${game.id}/accept`));
    await Promise.all([ana.page.goto(`/app/partidas/${game.id}`), luis.page.goto(`/app/partidas/${game.id}`)]);
    await expect(ana.page.getByText(label)).toBeVisible();

    const tiempos: number[] = [];
    for (const [i, uci] of JUGADAS.entries()) {
      const [mover, rival] = i % 2 === 0 ? [ana.page, luis.page] : [luis.page, ana.page];
      const { own, toRival } = await play(mover, rival, uci);
      expect(own, `${uci}: se dibujó en ${own} ms`).toBeLessThan(MAX_RIVAL_MS);
      tiempos.push(toRival);
    }
    const peor = Math.max(...tiempos);
    test.info().annotations.push({ type: 'jugada → rival', description: `máx. ${peor} ms, mediana ${tiempos.sort((a, b) => a - b)[6]} ms` });
    expect(peor, `jugada → rival: ${tiempos.join(', ')} ms`).toBeLessThan(MAX_RIVAL_MS);

    // Las jugadas quedaron iguales en ambos lados (la lista en vivo usa el SAN del servidor)
    await expect(ana.page.getByRole('list', { name: 'Jugadas' })).toContainText('Ab4+');
    await expect(luis.page.getByRole('list', { name: 'Jugadas' })).toContainText('Ab4+');

    // Corre un solo reloj (el de las blancas, que tienen el turno) y avanza en la pantalla del rival
    await expect(runningClock(luis.page)).toHaveCount(1);
    const antes = await runningClock(luis.page).textContent();
    await expect(runningClock(luis.page)).not.toHaveText(antes ?? '', { timeout: 3_000 });

    if (minutes === 1 && increment === 0) {
      // Bala: nadie mueve y la bandera cae sola (barrido del servidor), en ambas pantallas
      await expect(ana.page.getByText(/· tiempo/)).toBeVisible({ timeout: 75_000 });
      await expect(luis.page.getByText(/· tiempo/)).toBeVisible({ timeout: 5_000 });
    } else {
      await json(ana.api.post(`/api/games/${game.id}/resign`));
      await expect(luis.page.getByText(/· abandono/)).toBeVisible();
    }
  });
}
