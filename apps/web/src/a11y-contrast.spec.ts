import { describe, expect, it } from 'vitest';
import { PALETTE, PALETTE_DARK, contrastRatio, WCAG_AA_NORMAL } from '@chessquery/ui-lib';

/** Gate WCAG AA: todo color de texto de la paleta «Club» contrasta ≥ 4.5:1 con el fondo y la superficie, en ambos temas. */
describe.each([['claro', PALETTE], ['oscuro', PALETTE_DARK]])('Contraste de la paleta, tema %s (WCAG AA)', (_tema, p) => {
  const textos = ['text', 'textMuted', 'accent', 'ok', 'warn', 'err'] as const;
  it.each(textos)('%s cumple AA sobre el fondo y la superficie', (k) => {
    expect(contrastRatio(p[k], p.bg)).toBeGreaterThanOrEqual(WCAG_AA_NORMAL);
    expect(contrastRatio(p[k], p.surface)).toBeGreaterThanOrEqual(WCAG_AA_NORMAL);
  });
  it('el texto de los botones principales y de peligro cumple AA', () => {
    expect(contrastRatio(p.onAccent, p.accent)).toBeGreaterThanOrEqual(WCAG_AA_NORMAL);
    expect(contrastRatio(p.onAccent, p.err)).toBeGreaterThanOrEqual(WCAG_AA_NORMAL);
  });
});
