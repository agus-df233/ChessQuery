import { expect, test, type Page } from '@playwright/test';
import { RUN, captureBoth, expectAccessible } from './support/helpers';
import { type Actor, actor, apiFor, json, ok } from './support/api';

/**
 * Tablero de análisis: un visitante mueve piezas desde la portada sin cuenta, prueba una variante sin perder la línea,
 * comparte y proyecta; y una partida terminada se abre en el tablero con un toque, nunca una en curso.
 */
const board = (page: Page) => page.getByRole('group', { name: 'Tablero de análisis' });
const move = async (page: Page, from: string, to: string) => {
  await board(page).getByRole('button', { name: from }).click();
  await board(page).getByRole('button', { name: to }).click();
};
const played = (page: Page, name: string) => page.getByRole('group', { name: 'Jugadas', exact: true }).getByRole('button', { name, exact: true });

test('sin cuenta: de la portada a la primera jugada, variantes, PGN, enlace y proyector', async ({ page, browser }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Mover piezas ahora, sin cuenta' }).click();
  await move(page, 'e2, peón blanco', 'e4, vacía');
  await expect(played(page, '1. e4')).toBeVisible();
  await move(page, 'e7, peón negro', 'e5, vacía');
  await page.getByRole('button', { name: 'Jugada anterior' }).click();
  await move(page, 'c7, peón negro', 'c5, vacía');
  await expect(played(page, 'e5')).toBeVisible(); // la línea que ya estaba sigue ahí
  await expect(played(page, '1… c5')).toHaveAttribute('aria-current', 'step');
  await expectAccessible(page);
  await captureBoth(page, 'analisis');

  // Recargar no pierde el trabajo
  await page.reload();
  await expect(played(page, '1… c5')).toBeVisible();

  // Una partida pegada, con un comentario que intenta ser HTML: se lee como texto
  await page.getByRole('button', { name: 'Abrir partida' }).click();
  await page.getByLabel('Pega el PGN o las jugadas').fill('[White "Ana Privada"]\n[Black "Luis"]\n\n1. e4 {<img src=x onerror="window.__xss=1">} e5 (1... c5) 2. Cf3 *');
  await page.getByRole('button', { name: 'Abrir', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ana Privada vs Luis' })).toBeVisible();
  await expect(page.getByText('<img src=x', { exact: false }).first()).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

  // El enlace lleva las jugadas pero no los nombres, y lo abre alguien sin cuenta
  await page.getByRole('button', { name: 'Compartir' }).click();
  await expect(page.getByRole('img', { name: 'QR para abrir este análisis' })).toBeVisible();
  const link = await page.getByLabel('Enlace').inputValue();
  expect(decodeURIComponent(link)).not.toContain('Ana');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Cerrar' }).click();
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(link);
  await expect(played(guest, '2. Cf3')).toBeVisible();
  await expect(guest).toHaveURL(/\/analisis$/); // recargar no pisa lo que analice después

  // El proyector sigue al tablero en vivo y cabe sin desplazarse
  const [screen] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Abrir en el proyector' }).click()]);
  await screen.setViewportSize({ width: 1280, height: 720 });
  await expect(screen.getByText('Posición inicial')).toBeVisible();
  await page.getByRole('button', { name: 'Al final' }).click();
  await expect(screen.getByText('2. Cf3')).toBeVisible();
  await expect(screen.getByRole('button', { name: 'f3, caballo blanco' })).toBeVisible();
  expect(await screen.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  await expectAccessible(screen);
  await screen.screenshot({ path: 'e2e/capturas/analisis-proyector-1280.png' });
});

const playMoves = async (white: Actor, black: Actor, gameId: number, moves: string[]) => {
  for (const [i, uci] of moves.entries()) await ok(await (i % 2 ? black : white).api.post(`/api/games/${gameId}/moves`, { data: { uci } }));
};

test('una partida terminada se analiza con un toque; una en curso, nunca', async ({ browser }) => {
  const ana = await actor(browser, 'Analia');
  const leo = await actor(browser, 'Leo');
  const open = await json(ana.api.post('/api/games/open', { data: { minutes: 10, incrementSeconds: 0, color: 'WHITE', rated: false } }));
  const game = await json(leo.api.post(`/api/games/open/${open.token}/accept`));
  await playMoves(ana, leo, game.id, ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5']);
  await leo.page.goto(`/app/partidas/${game.id}`);
  await expect(leo.page.getByRole('group', { name: 'Tablero' })).toBeVisible();
  await expect(leo.page.getByRole('link', { name: 'Analizar' })).toHaveCount(0);

  await ok(await leo.api.post(`/api/games/${game.id}/moves`, { data: { uci: 'g8f6' } }));
  await ok(await ana.api.post(`/api/games/${game.id}/moves`, { data: { uci: 'h5f7' } }));
  await leo.page.getByRole('link', { name: 'Analizar' }).click();
  await expect(leo.page).toHaveURL(/\/app\/analisis$/);
  await expect(played(leo.page, '4. Dxf7#')).toBeVisible();
  // Con las negras abajo: ahí jugó Leo. En vez de Cf6, prueba g6 y la partida queda intacta
  await expect(board(leo.page).getByRole('button').first()).toHaveAccessibleName(/^h1/);
  await played(leo.page, '3. Dh5').click();
  await move(leo.page, 'g7, peón negro', 'g6, vacía');
  await expect(played(leo.page, '3… g6')).toBeVisible();
  await expect(played(leo.page, '4. Dxf7#')).toBeVisible();
  await expectAccessible(leo.page);
});

test('guardado en la cuenta: se comparte y se revoca, llega a la sala, es privado y se borra con la cuenta', async ({ browser }) => {
  const eva = await actor(browser, 'Evelyn');
  const otro = await actor(browser, 'Omar');
  const p = eva.page;
  await ok(await eva.api.post('/api/organizations', { data: { name: `Taller Análisis ${RUN}` } }));
  const room = await json(eva.api.post('/api/rooms', { data: { name: `Sala ${RUN}`, boards: 1, minutes: 5, incrementSeconds: 0 } }));
  await p.goto('/app/analisis');
  await move(p, 'e2, peón blanco', 'e4, vacía');
  await p.getByLabel('Comentario de esta jugada').fill('Al centro');
  await p.getByRole('button', { name: 'Guardar', exact: true }).click();
  await p.getByLabel('Nombre').fill(`Apertura ${RUN}`);
  await p.getByRole('button', { name: 'Guardar en mi cuenta' }).click();
  await expect(p.getByText(`Guardado: Apertura ${RUN}`)).toBeVisible();
  const [saved] = await json(eva.api.get('/api/games/analyses'));

  // Nadie más lo ve ni lo cambia
  expect((await otro.api.get(`/api/games/analyses/${saved.id}`)).status()).toBe(404);
  expect((await otro.api.delete(`/api/games/analyses/${saved.id}`)).status()).toBe(404);
  expect((await (await apiFor()).get(`/api/games/analyses/${saved.id}`)).status()).toBe(401);

  // El enlace abre una copia sin cuenta; al revocarlo deja de servir
  await p.getByRole('button', { name: `Compartir Apertura ${RUN}` }).click();
  await p.getByRole('button', { name: 'Crear enlace' }).click();
  const link = await p.getByLabel('Enlace').inputValue();
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(link);
  await expect(played(guest, '1. e4')).toBeVisible();
  await expect(guest.getByText('Al centro').first()).toBeVisible();
  await expect(guest.getByText(`Apertura ${RUN}`)).toHaveCount(0);
  await p.getByRole('button', { name: 'Dejar de compartir' }).click();
  await expect(p.getByLabel('Enlace')).toHaveCount(0);
  await guest.goto(link);
  await expect(guest.getByText('Ese análisis ya no se comparte')).toBeVisible();

  // A la pizarra de su sala
  await p.getByRole('button', { name: 'Enviar a mi sala' }).click();
  await p.getByRole('button', { name: `Enviar a Sala ${RUN}` }).click();
  await expect(p.getByText(`Sala ${RUN} ya lo ve en la pizarra.`)).toBeVisible();
  const { demo } = await json(eva.api.get(`/api/rooms/${room.id}`));
  expect(demo).toMatchObject({ moves: ['e4'], cursor: 1, note: 'Al centro', visible: true });
  await p.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expectAccessible(p);
  await captureBoth(p, 'analisis-guardados');

  // Borrar la cuenta borra sus análisis: users avisa por SNS y game los elimina
  const sofi = await actor(browser, 'Sofi');
  const mine = await json(sofi.api.post('/api/games/analyses', { data: { title: 'Mío', pgn: '1. d4 *' } }));
  const { shareToken } = await json(sofi.api.post(`/api/games/analyses/${mine.id}/share`));
  const anonymous = await apiFor();
  const shared = () => anonymous.get(`/api/public/games/analyses/${shareToken}`).then((r) => r.status());
  expect(await shared()).toBe(200);
  await ok(await sofi.api.delete('/api/users/me'));
  await expect.poll(shared, { timeout: 30_000 }).toBe(404);
});
