import { expect, test } from '@playwright/test';
import { expectAccessible, login, persona } from './support/helpers';

/**
 * Preferencias del sistema que la app respeta:
 * - «reducir movimiento» (WCAG 2.3.3): ninguna animación ni transición dura más de 10 ms;
 * - colores forzados (modo de alto contraste de Windows): sin violaciones de axe y con los controles visibles.
 */
test('con «reducir movimiento» no hay animaciones', async ({ browser }) => {
  const page = await login(browser, persona('Quieta'), { reducedMotion: 'reduce' });
  const slow = () => page.evaluate(() => document.getAnimations()
    .map((a) => Number(a.effect?.getComputedTiming().duration) || 0)
    .filter((ms) => ms > 10));

  // Diálogo: entra sin animación y, al cerrarlo, se quita al instante (sin salida animada)
  await page.getByRole('button', { name: /Cerrar sesión/ }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await slow()).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('.overlay')).toHaveCount(0);

  // Cambio de pantalla dentro de la app y error de un campo: tampoco se animan
  await page.getByRole('link', { name: 'Editar perfil' }).first().click();
  const nombre = page.getByLabel('Nombre', { exact: true });
  await nombre.fill('');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(nombre).toHaveAttribute('aria-invalid', 'true');
  expect(await slow()).toEqual([]);
});

test('con colores forzados la portada, el inicio y un diálogo siguen accesibles', async ({ browser }) => {
  const anon = await (await browser.newContext({ forcedColors: 'active' })).newPage();
  await anon.goto('/');
  await expectAccessible(anon);
  await expect(anon.getByRole('button', { name: 'Entrar como jugador' })).toBeVisible();

  const page = await login(browser, persona('Contraste'), { forcedColors: 'active' });
  await expectAccessible(page);
  await page.getByRole('button', { name: /Cerrar sesión/ }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectAccessible(page);
});
