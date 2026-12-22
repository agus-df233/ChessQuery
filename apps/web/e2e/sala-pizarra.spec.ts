import { expect, test } from '@playwright/test';
import { RUN, captureBoth, expectAccessible, login, persona } from './support/helpers';

/**
 * Pizarra del docente en un taller: el docente abre la sala → un alumno entra con el código → el docente arma un
 * ejercicio y analiza con jugadas legales mientras la pizarra está oculta (el alumno no ve nada) → la muestra → el
 * alumno y el proyector ven la posición, la línea y la nota en vivo, sin recargar.
 */
const docente = persona('Docente');
const alumno = persona('Alumna');

test('pizarra del docente: arma un ejercicio, analiza y la sala lo ve en vivo', async ({ browser }) => {
  const p = await login(browser, docente);
  await p.goto('/club');
  await p.getByLabel('Nombre del club').fill(`Taller ${RUN}`);
  await p.getByRole('button', { name: 'Crear club' }).click();
  await expect(p.getByRole('heading', { name: `Taller ${RUN}` })).toBeVisible();
  await p.getByRole('link', { name: 'Salas de juego' }).click();
  await p.getByLabel('Nombre de la sala').fill(`Pizarra ${RUN}`);
  await p.getByLabel('Tableros', { exact: true }).fill('1');
  await p.getByRole('button', { name: 'Abrir sala' }).click();
  const code = (await p.locator('.cq-room-code-value').textContent())!.trim();

  const a = await login(browser, alumno);
  await a.goto(`/app/salas?codigo=${code}`);
  await a.getByRole('button', { name: 'Entrar' }).click();
  await expect(a.getByText('Estás mirando como espectador. El organizador te asignará un tablero.')).toBeVisible();

  // El docente prepara un ejercicio, oculto: mueve el rey (legal) y escribe la nota
  const pizarra = p.getByRole('group', { name: 'Pizarra del docente' });
  await expect(pizarra).toBeVisible();
  await p.getByRole('button', { name: 'Armar posición' }).click();
  await p.getByLabel('Ejercicio').selectOption({ label: 'La oposición (rey y peón)' });
  await p.getByRole('button', { name: 'Analizar' }).click();
  await pizarra.getByRole('button', { name: 'e4, rey blanco' }).click();
  await pizarra.getByRole('button', { name: 'd4, vacía' }).click();
  await expect(p.getByRole('button', { name: '1. Rd4' })).toBeVisible();
  await p.getByLabel('Nota para la sala').fill('¿Quién tiene la oposición?');
  await expect(p.getByRole('status').filter({ hasText: 'Oculta: solo tú la ves.' })).toBeVisible();
  await expect(a.getByText('Pizarra del docente')).toHaveCount(0);

  // El proyector: otra ventana del docente, con su misma sesión; espera mientras la pizarra está oculta
  const [proyector] = await Promise.all([p.waitForEvent('popup'), p.getByRole('button', { name: 'Abrir en el proyector' }).click()]);
  await proyector.setViewportSize({ width: 1280, height: 720 });
  await expect(proyector).toHaveURL(/\/club\/salas\/\d+\/pizarra\?modo=proyector$/);
  await expect(proyector.getByText('El docente está preparando la pizarra…')).toBeVisible();

  // La muestra: el alumno y el proyector la ven en vivo
  await p.getByRole('button', { name: 'Mostrar a la sala' }).click();
  await expect(p.getByRole('status').filter({ hasText: 'La sala ve la pizarra en vivo.' })).toBeVisible();
  await expect(a.getByText('¿Quién tiene la oposición?')).toBeVisible();
  await expect(a.getByRole('img', { name: 'd4, rey blanco' })).toBeVisible();
  await expect(proyector.getByText('¿Quién tiene la oposición?')).toBeVisible();
  await expect(proyector.getByText('1. Rd4')).toBeVisible();
  const overflow = await proyector.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(overflow).toBeLessThanOrEqual(0);

  // Vuelve al inicio de la línea: todos ven de nuevo el rey en e4
  await p.getByRole('button', { name: 'Inicio', exact: true }).click();
  await expect(a.getByRole('img', { name: 'e4, rey blanco' })).toBeVisible();
  await expectAccessible(p);
  await expectAccessible(a);
  await expectAccessible(proyector);
  await captureBoth(a, 'pizarra-alumno');
  await proyector.screenshot({ path: 'e2e/capturas/pizarra-proyector-1280.png' });
});
