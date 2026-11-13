import { expect, test } from '@playwright/test';
import { FROZEN_TIME, TOURNAMENT_ID, mockApi } from './support/fixtures';

/**
 * Regresión visual: capturas de referencia de vistas clave con datos fijos y el reloj congelado. Si el diseño cambia
 * a propósito, se aceptan las nuevas referencias con `bash scripts/e2e.sh e2e/visual.spec.ts --update-snapshots` y
 * el diff de imágenes va en el PR.
 */
type Size = { width: number; height: number };
const PHONE: Size = { width: 375, height: 900 };
const DESK: Size = { width: 1280, height: 900 };
const SHOTS: { name: string; path: string; sizes: Size[]; heading: RegExp }[] = [
  { name: 'portada', path: '/', sizes: [PHONE, DESK], heading: /ChessQuery/ },
  { name: 'torneo-publico', path: `/torneos/${TOURNAMENT_ID}`, sizes: [PHONE, DESK], heading: /Liga de Otoño/ },
  { name: 'pantalla-monitor', path: `/torneos/${TOURNAMENT_ID}/pantalla?modo=tv`, sizes: [{ width: 1920, height: 1080 }], heading: /Liga de Otoño/ },
  // Proyector: resoluciones típicas (4:3 y 16:9 de baja resolución), fondo claro y letra mínima de 28 px
  { name: 'pantalla-proyector', path: `/torneos/${TOURNAMENT_ID}/pantalla?modo=proyector`,
    sizes: [{ width: 1024, height: 768 }, { width: 1280, height: 720 }], heading: /Liga de Otoño/ },
];

for (const shot of SHOTS) {
  for (const size of shot.sizes) {
    test(`visual: ${shot.name} @${size.width}`, async ({ page }) => {
      await page.clock.install({ time: FROZEN_TIME });
      await mockApi(page);
      await page.setViewportSize(size);
      await page.goto(shot.path);
      await expect(page.getByRole('heading', { name: shot.heading }).first()).toBeVisible();
      if (shot.name.startsWith('pantalla')) {
        // La pantalla de la sala nunca debe desplazarse: todo lo que muestra cabe en el alto del monitor
        const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
        expect(overflow).toBeLessThanOrEqual(0);
      }
      await expect(page).toHaveScreenshot(`${shot.name}-${size.width}.png`, { fullPage: true, animations: 'disabled', maxDiffPixelRatio: 0.01 });
    });
  }
}
