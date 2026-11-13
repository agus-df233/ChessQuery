import { expect, test } from '@playwright/test';
import { RUN, expectAccessible } from './support/helpers';
import { actor, json, ok, tournamentBody } from './support/api';

/**
 * Partida de una mesa hasta el monitor (ADR-0003). El stack local corre sin llave de OCR, así que es el camino de
 * respaldo del taller:
 * <ol>
 *   <li>El organizador abre la planilla de una mesa (no ofrece la foto).</li>
 *   <li>Pega las jugadas en español; una mal escrita se avisa.</li>
 *   <li>Publica.</li>
 *   <li>La vista pública muestra «Ver partida» y la reproduce.</li>
 *   <li>La pantalla de la sala la destaca sin recargar.</li>
 * </ol>
 */
test('planilla: la partida cargada a mano se publica y el monitor la reproduce', async ({ browser }) => {
  const orga = await actor(browser, 'Arbitra');
  await ok(await orga.api.post('/api/organizations', { data: { name: `Club Planillas ${RUN}`, city: 'Santiago' } }));
  const rows = ['Ana Planilla', 'Luis Planilla'].map((n, i) => ({ firstName: n.split(' ')[0], lastName: `${n.split(' ')[1]} ${RUN}`, eloNational: 1800 - i * 50 }));
  const roster: number[] = (await json(orga.api.post('/api/organizations/me/roster/import', { data: { rows } }))).rows.map((r: { playerId: number }) => r.playerId);
  const t = (await json(orga.api.post('/api/tournaments', { data: tournamentBody(`Planillas ${RUN}`, { rounds: 2 }) }))).tournament;
  await ok(await orga.api.post(`/api/tournaments/${t.id}/registrations/bulk`, { data: { playerIds: roster } }));
  await json(orga.api.post(`/api/tournaments/${t.id}/rounds`));
  await ok(await orga.api.put(`/api/tournaments/${t.id}/rounds/1/boards/1`, { data: { result: 'WHITE_WINS' } }));

  // El monitor ya está mirando el torneo
  const monitor = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await monitor.goto(`/torneos/${t.id}/pantalla?modo=proyector&rotacion=5`);
  await expect(monitor.getByRole('heading', { name: `Planillas ${RUN}` })).toBeVisible();

  // El organizador abre la planilla de la mesa 1 desde su torneo
  const p = orga.page;
  await p.goto(`/club/torneos/${t.id}`);
  await p.getByRole('link', { name: 'Planilla de la mesa 1, ronda 1' }).click();
  await expect(p.getByRole('heading', { name: 'Ronda 1 · mesa 1' })).toBeVisible();
  await expect(p.getByLabel('Foto de la planilla')).toHaveCount(0); // sin llave de OCR, solo la carga manual
  const jugadas = p.getByLabel('Jugadas o PGN (en español o en inglés)');
  await jugadas.fill('1. e4 e5 2. Ac4 Cc6 3. Dh5 Cf6 4. Dxf8');
  await p.getByRole('button', { name: 'Publicar partida' }).click();
  await expect(p.getByRole('alert')).toContainText('La jugada 4 («Dxf8») no es legal');
  await jugadas.fill('1. e4 e5 2. Ac4 Cc6 3. Dh5 Cf6 4. Dxf7#');
  await p.getByRole('button', { name: 'Publicar partida' }).click();
  await expect(p.getByText('Partida publicada')).toBeVisible();
  await expect(p.getByText('Jugada 7 de 7: Dxf7')).toBeVisible();
  await expectAccessible(p);

  // Vista pública: «Ver partida» en la mesa y el visor, sin cuenta
  const publico = await (await browser.newContext()).newPage();
  await publico.goto(`/torneos/${t.id}`);
  await publico.getByRole('link', { name: 'Ver partida' }).click();
  await expect(publico.getByText('Ronda 1 · mesa 1 · 1-0')).toBeVisible();
  await publico.getByRole('button', { name: 'Al inicio' }).click();
  await expect(publico.getByText('Posición inicial')).toBeVisible();
  await expectAccessible(publico);

  // El monitor la destaca solo (rota cada 5 s) y no se desplaza
  await expect(monitor.getByRole('heading', { name: /Partida destacada · ronda 1, mesa 1/ })).toBeVisible({ timeout: 30_000 });
  const overflow = await monitor.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(overflow).toBeLessThanOrEqual(0);
  await monitor.screenshot({ path: 'e2e/capturas/partida-destacada-proyector-1280.png' });
});
