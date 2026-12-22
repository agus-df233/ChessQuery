import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { TournamentView } from './api/tournamentTypes';
import { byRelevance, summary } from './components/tournament/labels';
import { TournamentList } from './pages/PublicTournaments';
import { sanEs } from './lib/san';

/** Listados largos: orden por interés, primeros 20 y «Mostrar más»; y la notación en español de la partida en vivo. */
const t = (id: number, status: TournamentView['status'], startDate: string, playerCount = 2) =>
  ({ id, name: `Torneo ${id}`, status, startDate, playerCount, format: 'SWISS', roundsPlanned: 5, timeControl: '10+5', city: null } as TournamentView);

describe('listado de torneos', () => {
  it('pone lo que está en juego, luego lo abierto más próximo y al final lo terminado más reciente', () => {
    const items = [t(1, 'FINISHED', '2026-01-01'), t(2, 'FINISHED', '2026-06-01'), t(3, 'OPEN', '2026-12-30'), t(4, 'OPEN', '2026-12-24'), t(5, 'IN_PROGRESS', '2026-12-01')];
    expect(items.sort(byRelevance).map((x) => x.id)).toEqual([5, 4, 3, 2, 1]);
  });

  it('muestra 20 y agrega el resto a pedido', () => {
    render(<MemoryRouter><TournamentList base="/torneos" empty="nada" items={Array.from({ length: 25 }, (_, i) => t(i + 1, 'OPEN', '2026-12-24'))} /></MemoryRouter>);
    expect(screen.getAllByRole('listitem')).toHaveLength(20);
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar más (5 restantes)' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(25);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('con la lista larga se busca por nombre o ciudad, sin importar tildes', () => {
    const items = [...Array.from({ length: 24 }, (_, i) => t(i + 1, 'OPEN', '2026-12-24')), { ...t(99, 'FINISHED', '2026-01-01'), city: 'Ñuñoa' }];
    render(<MemoryRouter><TournamentList base="/torneos" empty="nada" items={items} /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Buscar torneo'), { target: { value: 'nunoa' } });
    expect(screen.getByRole('link', { name: 'Torneo 99' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    fireEvent.change(screen.getByLabelText('Buscar torneo'), { target: { value: 'zzz' } });
    expect(screen.getByRole('status')).toHaveTextContent('Ningún torneo coincide con «zzz».');
  });

  it('concuerda el número de jugadores', () => {
    expect(summary(t(1, 'OPEN', '2026-12-24', 1))).toMatch(/ 1 jugador$/);
    expect(summary(t(1, 'OPEN', '2026-12-24', 0))).toMatch(/ 0 jugadores$/);
  });

  it('traduce la jugada sin tocar el enroque ni las casillas', () => {
    expect(['Bb4+', 'O-O', 'bxc3', 'e8=Q#'].map(sanEs)).toEqual(['Ab4+', 'O-O', 'bxc3', 'e8=D#']);
  });
});
