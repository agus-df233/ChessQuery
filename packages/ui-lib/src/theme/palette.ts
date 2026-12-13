/**
 * Paleta «Club» validada por contraste (WCAG AA).
 *
 * Fuente de verdad en JS de los colores de texto sobre el fondo de cada tema, para validar el contraste en tests.
 * Los mismos valores viven en `theme.css` como custom properties (`--cq-*`). Si cambia uno, cambiar el otro.
 */
export const PALETTE = {
  bg: '#f7f3eb',
  surface: '#fefcf7',
  text: '#152127',
  textDim: '#48555c',
  textMuted: '#48555c',
  accent: '#006871',
  onAccent: '#fefcf7',
  ok: '#196632',
  warn: '#804d0c',
  err: '#ac2722',
  borderFocus: '#006871',
} as const;

/** El mismo tono de noche (`data-theme="dark"`). */
export const PALETTE_DARK = {
  bg: '#111a1d',
  surface: '#1a262a',
  text: '#f1eee7',
  textDim: '#bcb7ad',
  textMuted: '#bcb7ad',
  accent: '#6ac9ce',
  onAccent: '#0b181c',
  ok: '#83d494',
  warn: '#eec066',
  err: '#fe8b83',
  borderFocus: '#6ac9ce',
} as const;

/** Escala tipográfica (A1-02). Valores en rem; base del documento = 16px. */
export const TYPE_SCALE = {
  xs: '0.75rem', // 12px — mínimo, solo metadatos, siempre con line-height ≥ 1.4
  sm: '0.875rem', // 14px
  base: '1rem', // 16px — cuerpo por defecto
  lg: '1.125rem', // 18px
  xl: '1.375rem', // 22px
  '2xl': '1.75rem', // 28px
} as const;

function channelLuminance(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** Luminancia relativa WCAG de un color `#rrggbb`. */
export function relativeLuminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

/** Ratio de contraste WCAG entre dos colores `#rrggbb` (1..21). */
export function contrastRatio(fg: string, bg: string): number {
  const a = relativeLuminance(fg) + 0.05;
  const b = relativeLuminance(bg) + 0.05;
  return Math.max(a, b) / Math.min(a, b);
}

/** WCAG AA para texto normal. */
export const WCAG_AA_NORMAL = 4.5;
