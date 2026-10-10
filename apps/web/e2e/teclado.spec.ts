import { expect, test, type Page } from '@playwright/test';
import { RUN } from './support/helpers';
import { actor, json, ok, tournamentBody } from './support/api';

/**
 * Accesibilidad con teclado (WCAG 2.1.1 y 2.4.3): se puede usar ChessQuery sin mouse.
 * - «Saltar al contenido» es lo primero que se enfoca y lleva al contenido;
 * - un diálogo atrapa el foco, se cierra con Escape y devuelve el foco a quien lo abrió;
 * - desafiar a otro jugador y cargar el resultado de una mesa, solo con el teclado.
 */
const focusedName = (page: Page) => page.evaluate(() =>
  (document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent || '').trim());

test('saltar al contenido y diálogo con foco atrapado, Escape y foco devuelto', async ({ browser }) => {
  const { page } = await actor(browser, 'Tecla');
  await page.goto('/app/amigos');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#contenido')).toBeFocused();

  const logout = page.getByRole('button', { name: /Cerrar sesión/ }).first();
  await logout.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: '¿Cerrar sesión?' });
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((d) => d.contains(document.activeElement)), `Tab ${i + 1} sigue dentro del diálogo`).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(logout).toBeFocused();
});

test('desafiar a otro jugador y cargar un resultado solo con el teclado', async ({ browser }) => {
  const rival = await actor(browser, 'Rival');
  const { page, api } = await actor(browser, 'Teclas');

  // Desafío: abrir el formulario, elegir el ritmo con flechas y enviar con Enter
  await page.goto(`/app/jugadores/${rival.id}`);
  await page.getByRole('button', { name: 'Desafiar' }).focus();
  await page.keyboard.press('Enter');
  await page.getByLabel('Ritmo').focus();
  await page.keyboard.press('ArrowDown');
  await page.getByRole('button', { name: 'Enviar desafío' }).focus();
  expect(await focusedName(page)).toBe('Enviar desafío');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Esperando que tu rival acepte…')).toBeVisible();

  // Resultado de una mesa: el organizador lo elige escribiendo en el selector enfocado
  await ok(await api.post('/api/organizations', { data: { name: `Club Teclado ${RUN}` } }));
  const t = (await json(api.post('/api/tournaments', { data: tournamentBody(`Teclado ${RUN}`, { rounds: 1 }) }))).tournament;
  await ok(await api.post(`/api/tournaments/${t.id}/registrations/bulk`, { data: { playerIds: [rival.id, (await json(api.get('/api/users/me'))).profile.id] } }));
  await ok(await api.post(`/api/tournaments/${t.id}/rounds`));
  await page.goto(`/club/torneos/${t.id}`);
  const result = page.getByLabel('Resultado mesa 1');
  await result.focus();
  await page.keyboard.type('1-0');
  await expect(result).toHaveValue('WHITE_WINS');
  await page.reload();
  await expect(page.getByLabel('Resultado mesa 1')).toHaveValue('WHITE_WINS');
});
