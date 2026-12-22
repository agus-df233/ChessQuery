import { expect, test } from '@playwright/test';
import { login, persona } from './support/helpers';

/** Cuando algo falla, la persona lo sabe: ni listas vacías falsas, ni pantallas en blanco, ni saltos en silencio. */
const shots = process.env.E2E_SHOTS;

test('un fallo de la API se ve como error y se recupera al reintentar', async ({ browser }) => {
  const page = await login(browser, persona('Fallos'));
  let broken = true;
  await page.route(/\/api\/(friends|games\/mine|public\/tournaments|tournaments\/mine)/, (route) =>
    (broken ? route.fulfill({ status: 503, body: '' }) : route.continue()));
  await page.goto('/app/amigos');
  await expect(page.getByText('No pudimos cargar tus amigos')).toBeVisible();
  await expect(page.getByText('Todavía no tienes amigos')).toHaveCount(0);
  if (shots) await page.screenshot({ path: `${shots}/amigos-error.png` });
  broken = false;
  await page.getByRole('alert').filter({ hasText: 'tus amigos' }).getByRole('button', { name: /Reintentar/ }).click();
  await expect(page.getByText('Todavía no tienes amigos')).toBeVisible();
});

test('un enlace inexistente lo dice y ofrece una salida, con y sin sesión', async ({ browser }) => {
  const page = await login(browser, persona('Perdida'));
  await page.goto('/app/no-existe');
  await expect(page.getByRole('heading', { name: 'No encontramos esta página' })).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/404-app.png` });
  await page.getByRole('link', { name: 'Ir a mi inicio' }).click();
  await expect(page).toHaveURL(/\/app$/);

  const anon = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await anon.goto('/tampoco');
  await expect(anon.getByRole('link', { name: 'Ir a la portada' })).toBeVisible();
  if (shots) await anon.screenshot({ path: `${shots}/404-publica.png` });
});

test('sin conexión avisa y al volver la red se quita', async ({ browser }) => {
  const page = await login(browser, persona('Sinred'));
  await page.context().setOffline(true);
  await expect(page.getByText(/^Sin conexión\./)).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/sin-conexion.png` });
  await page.context().setOffline(false);
  await expect(page.getByText(/^Sin conexión\./)).toHaveCount(0);
});
