import { expect, test } from '@playwright/test';
import { FROZEN_TIME, TOURNAMENT_ID, mockApi } from './support/fixtures';

/**
 * Regresión visual: capturas de referencia de vistas clave con datos fijos y el reloj congelado. Si el diseño cambia
 * a propósito, se aceptan las nuevas referencias con `bash scripts/e2e.sh e2e/visual.spec.ts --update-snapshots` y
 * el diff de imágenes va en el PR.
 */
const SHOTS: { name: string; path: string; widths: number[]; heading: RegExp }[] = [
  { name: 'portada', path: '/', widths: [375, 1280], heading: /ChessQuery/ },
  { name: 'torneo-publico', path: `/torneos/${TOURNAMENT_ID}`, widths: [375, 1280], heading: /Liga de Otoño/ },
  { name: 'pantalla-monitor', path: `/torneos/${TOURNAMENT_ID}/pantalla`, widths: [1920], heading: /Liga de Otoño/ },
];

for (const shot of SHOTS) {
  for (const width of shot.widths) {
    test(`visual: ${shot.name} @${width}`, async ({ page }) => {
      await page.clock.install({ time: FROZEN_TIME });
      await mockApi(page);
      await page.setViewportSize({ width, height: width === 1920 ? 1080 : 900 });
      await page.goto(shot.path);
      await expect(page.getByRole('heading', { name: shot.heading }).first()).toBeVisible();
      await expect(page).toHaveScreenshot(`${shot.name}-${width}.png`, { fullPage: true, animations: 'disabled', maxDiffPixelRatio: 0.01 });
    });
  }
}
