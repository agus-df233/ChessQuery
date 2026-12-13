import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';

expect.extend(axeMatchers);

/** Portada sin sesión: accesos de jugador y organizador con Google, correo (Entra/simulado) y errores del IdP. */
const auth = vi.hoisted(() => ({
  isAuthenticated: false, isLoading: false, error: undefined as Error | undefined, signinRedirect: vi.fn(),
}));
vi.mock('react-oidc-context', () => ({ useAuth: () => auth }));
const interest = vi.hoisted(() => ({ register: vi.fn() }));
vi.mock('./api/interest', () => ({ interestApi: interest }));

import { Landing } from './pages/Landing';

const renderLanding = () => render(<MemoryRouter><Landing /></MemoryRouter>);

describe('Portada', () => {
  beforeEach(() => { auth.error = undefined; auth.signinRedirect.mockClear(); });

  it('muestra los dos accesos y cada uno entra con Google y vuelve a su sección', async () => {
    const { container } = renderLanding();
    expect(screen.getByRole('heading', { name: /Juega y sigue tu progreso/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Tu club y tus torneos/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Entrar como jugador con Google' }));
    expect(auth.signinRedirect).toHaveBeenLastCalledWith({ extraQueryParams: { domain_hint: 'google' }, state: '/app' });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar como organizador con Google' }));
    expect(auth.signinRedirect).toHaveBeenLastCalledWith({ extraQueryParams: { domain_hint: 'google' }, state: '/club' });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar con mi correo' }));
    expect(auth.signinRedirect).toHaveBeenLastCalledWith();
    expect(screen.getByText(/no guarda contraseñas/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ranking de Chile' })).toHaveAttribute('href', '/ranking');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('en el taller (IdP local) se entra con el nombre: sin Google ni botón de correo', async () => {
    vi.stubEnv('VITE_OIDC_PROVIDER', 'taller');
    const { container } = renderLanding();
    fireEvent.click(screen.getByRole('button', { name: 'Entrar como jugador' }));
    expect(auth.signinRedirect).toHaveBeenLastCalledWith({ state: '/app' });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar como organizador' }));
    expect(auth.signinRedirect).toHaveBeenLastCalledWith({ state: '/club' });
    expect(screen.queryByRole('button', { name: 'Entrar con mi correo' })).toBeNull();
    expect(screen.getByText(/Modo taller: entras solo con tu nombre/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    vi.unstubAllEnvs();
  });

  it('con Cognito va directo a Google y no ofrece el correo (el login es solo con Google)', () => {
    vi.stubEnv('VITE_OIDC_PROVIDER', 'cognito');
    renderLanding();
    fireEvent.click(screen.getByRole('button', { name: 'Entrar como jugador con Google' }));
    expect(auth.signinRedirect).toHaveBeenCalledWith({ extraQueryParams: { identity_provider: 'Google' }, state: '/app' });
    expect(screen.queryByRole('button', { name: 'Entrar con mi correo' })).toBeNull();
    vi.unstubAllEnvs();
  });

  it('explica cuando el usuario cancela en Google', () => {
    auth.error = new Error('access_denied: the user canceled');
    renderLanding();
    expect(screen.getByRole('alert')).toHaveTextContent('Cancelaste el inicio de sesión');
  });

  it('mensaje genérico ante otros errores del IdP', () => {
    auth.error = new Error('server_error');
    renderLanding();
    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos iniciar tu sesión');
  });

  it('en el taller ofrece probar con las cuentas de ejemplo de la semilla, sin registrarse', () => {
    vi.stubEnv('VITE_OIDC_PROVIDER', 'taller');
    renderLanding();
    fireEvent.click(screen.getByRole('button', { name: 'Probar como organizadora' }));
    expect(auth.signinRedirect).toHaveBeenLastCalledWith({ state: '/club', extraQueryParams: { login_hint: 'profe-demo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Probar como jugador' }));
    expect(auth.signinRedirect).toHaveBeenLastCalledWith({ state: '/app', extraQueryParams: { login_hint: 'valentina-nueva' } });
    vi.unstubAllEnvs();
  });

  it('con un IdP real no ofrece las cuentas de ejemplo', () => {
    renderLanding();
    expect(screen.queryByRole('button', { name: 'Probar como organizadora' })).toBeNull();
  });

  it('el formulario de interés pide consentimiento y agradece al enviar', async () => {
    interest.register.mockResolvedValueOnce(undefined);
    const { container } = renderLanding();
    fireEvent.change(screen.getByLabelText('Nombre del club'), { target: { value: 'Club Alfil' } });
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'profe@club.cl' } });
    fireEvent.click(screen.getByRole('button', { name: 'Quiero que me contacten' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Marca la casilla');
    expect(interest.register).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox', { name: /Acepto que ChessQuery me escriba/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Quiero que me contacten' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Te escribiremos a profe@club.cl'));
    expect(interest.register).toHaveBeenCalledWith(expect.objectContaining({ kind: 'CLUB', organizationName: 'Club Alfil', consent: true, website: '' }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('el formulario de interés valida el nombre y el correo, y muestra el error del servidor', async () => {
    interest.register.mockRejectedValueOnce(new Error('caída'));
    renderLanding();
    fireEvent.change(screen.getByLabelText('¿Quién eres?'), { target: { value: 'SCHOOL' } });
    fireEvent.click(screen.getByRole('button', { name: 'Quiero que me contacten' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe el nombre');
    fireEvent.change(screen.getByLabelText('Nombre del colegio o liceo'), { target: { value: 'Liceo 1' } });
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'sin-arroba' } });
    fireEvent.click(screen.getByRole('button', { name: 'Quiero que me contacten' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Revisa el correo');
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'taller@liceo.cl' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Acepto/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Quiero que me contacten' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('No pudimos guardar tus datos'));
  });
});
