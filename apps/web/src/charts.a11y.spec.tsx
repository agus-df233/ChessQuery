import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';
import type { RatingPoint } from './api/types';
import { RatingChart } from './components/RatingChart';

expect.extend(axeMatchers);

/**
 * Gráficos: con 0, 1 y muchos puntos se ven sin romperse, tienen un resumen en texto para lectores de pantalla y
 * pasan axe. Es la pauta para el kit de gráficos de la ui-lib (cada gráfico nuevo suma sus casos acá).
 */
const point = (i: number, rating: number): RatingPoint =>
  ({ recordedAt: new Date(Date.UTC(2026, 0, 1 + i * 7)).toISOString(), rating, previous: null, delta: null, source: 'GAME' });

describe('RatingChart', () => {
  it('sin puntos muestra un estado vacío, no un gráfico', async () => {
    const { container } = render(<RatingChart points={[]} label="ELO Blitz" />);
    expect(screen.getByText('Sin historial en el período.')).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeNull();
  });

  it('con un punto dibuja una línea plana sin coordenadas inválidas', async () => {
    const { container } = render(<RatingChart points={[point(0, 1500)]} label="ELO Blitz" />);
    expect(screen.getByRole('img', { name: 'ELO Blitz: de 1500 a 1500 en 1 registros' })).toBeInTheDocument();
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('con muchos puntos resume la variación y cada punto tiene su fecha y valor', async () => {
    const points = Array.from({ length: 60 }, (_, i) => point(i, 1500 + Math.round(40 * Math.sin(i / 5)) + i));
    const { container } = render(<RatingChart points={points} label="ELO Rápido" />);
    const last = points[points.length - 1].rating;
    expect(screen.getByRole('img', { name: `ELO Rápido: de 1500 a ${last} en 60 registros` })).toBeInTheDocument();
    expect(container.querySelectorAll('circle title')).toHaveLength(60);
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
    expect(await axe(container)).toHaveNoViolations();
  });
});
