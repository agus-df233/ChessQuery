import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager, useQuery } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';
import type { ApiError } from './api/types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineNotice } from './components/OfflineNotice';
import { QueryState, isGone } from './components/QueryState';
import { NotFound, PublicNotFound } from './pages/NotFound';

expect.extend(axeMatchers);

/** Lo que ve la persona cuando algo falla: nunca una lista vacía, una pantalla en blanco ni un salto en silencio. */
const session = vi.hoisted(() => ({ isAuthenticated: true }));
vi.mock('react-oidc-context', () => ({ useAuth: () => session }));

const apiError = (status: number, message = 'mensaje de la API'): ApiError => ({ status, error: 'X', message, timestamp: '' });

const List = ({ fn }: { fn: () => Promise<string[]> }) => {
  const query = useQuery({ queryKey: ['x'], queryFn: fn });
  return (
    <>
      <button type="button" onClick={() => void query.refetch()}>refrescar</button>
      <QueryState query={query} what="tus amigos" notFound="Esa lista no existe" empty={<p>Todavía no tienes amigos</p>}>
        {(names) => <p>{names.join(', ')}</p>}
      </QueryState>
    </>
  );
};
const show = (fn: () => Promise<string[]>) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><List fn={fn} /></QueryClientProvider>);

afterEach(() => act(() => onlineManager.setOnline(true)));

describe('QueryState', () => {
  it('un fallo no se ve como lista vacía y se puede reintentar', async () => {
    const fn = vi.fn().mockRejectedValueOnce(apiError(500)).mockResolvedValue(['Luis']);
    const { container } = show(fn);
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tus amigos');
    expect(screen.getByRole('alert')).toHaveTextContent('mensaje de la API');
    expect(screen.queryByText('Todavía no tienes amigos')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole('button', { name: /Reintentar/ }));
    expect(await screen.findByText('Luis')).toBeInTheDocument();
  });

  it('vacío de verdad muestra el estado vacío', async () => {
    show(() => Promise.resolve([]));
    expect(await screen.findByText('Todavía no tienes amigos')).toBeInTheDocument();
  });

  it('si falla un refresco, conserva los datos que ya había', async () => {
    const fn = vi.fn().mockResolvedValueOnce(['Luis']).mockRejectedValue(apiError(500));
    show(fn);
    await screen.findByText('Luis');
    fireEvent.click(screen.getByText('refrescar'));
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(2));
    expect(screen.getByText('Luis')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('404: dice que no existe y no ofrece reintentar', async () => {
    show(() => Promise.reject(apiError(404)));
    expect(await screen.findByRole('alert')).toHaveTextContent('Esa lista no existe');
    expect(screen.queryByRole('button', { name: /Reintentar/ })).not.toBeInTheDocument();
    expect(isGone(apiError(403))).toBe(true);
    expect(isGone(new Error('red'))).toBe(false);
  });

  it('sin conexión y sin datos: avisa, y carga al volver la red', async () => {
    act(() => onlineManager.setOnline(false));
    show(() => Promise.resolve(['Luis']));
    expect(screen.getByRole('alert')).toHaveTextContent('Sin conexión');
    act(() => onlineManager.setOnline(true));
    expect(await screen.findByText('Luis')).toBeInTheDocument();
  });
});

describe('OfflineNotice', () => {
  it('aparece al perder la red y se va al volver', () => {
    render(<OfflineNotice />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    act(() => onlineManager.setOnline(false));
    expect(screen.getByRole('status')).toHaveTextContent('Sin conexión');
    act(() => onlineManager.setOnline(true));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});

describe('ErrorBoundary', () => {
  let broken: Error | null;
  const Fragile = () => { if (broken) throw broken; return <p>contenido</p>; };
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => undefined); });
  afterEach(() => vi.restoreAllMocks());

  it('muestra una salida en vez de la pantalla en blanco y se recupera al reintentar', () => {
    broken = new Error('boom');
    render(<ErrorBoundary><Fragile /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('Algo falló en esta pantalla');
    broken = null;
    fireEvent.click(screen.getByRole('button', { name: /Reintentar/ }));
    expect(screen.getByText('contenido')).toBeInTheDocument();
  });

  it('cambiar de pantalla olvida el error', () => {
    broken = new Error('boom');
    const { rerender } = render(<ErrorBoundary resetKey="/a"><Fragile /></ErrorBoundary>);
    broken = null;
    rerender(<ErrorBoundary resetKey="/b"><Fragile /></ErrorBoundary>);
    expect(screen.getByText('contenido')).toBeInTheDocument();
  });

  it('si falló la descarga de una parte de la app, lo explica', () => {
    broken = new Error('Failed to fetch dynamically imported module: /assets/Club.js');
    render(<ErrorBoundary><Fragile /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos abrir esta parte de la app');
  });
});

describe('página inexistente', () => {
  const at = (ui: React.ReactNode) => render(<MemoryRouter initialEntries={['/no/existe']}>{ui}</MemoryRouter>);

  it('con sesión ofrece volver al inicio', async () => {
    session.isAuthenticated = true;
    const { container } = at(<NotFound />);
    expect(screen.getByText('/no/existe')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a mi inicio' })).toHaveAttribute('href', '/app');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('sin sesión ofrece la portada y los torneos públicos', () => {
    session.isAuthenticated = false;
    at(<PublicNotFound />);
    expect(screen.getByRole('link', { name: 'Ir a la portada' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Ver torneos' })).toHaveAttribute('href', '/torneos');
  });
});
