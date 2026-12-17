import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';
import { Button, EXIT_MS, Modal, ToastProvider, usePresence, useToast } from '@chessquery/ui-lib';
import { Field } from './components/Field';
import { StatusMessage } from './components/StatusMessage';
import { DONE_MS, useDoneFlash } from './lib/useDoneFlash';

expect.extend(axeMatchers);

/**
 * Movimiento e interacción de formularios y de la interfaz: error junto al campo (sin el globo del navegador), estados
 * del botón (cargando sin cambiar de ancho, ✓ al terminar), salidas animadas de diálogos y avisos (patrón «saliendo,
 * luego quitar») y «reducir movimiento». Las animaciones son CSS: aquí se prueba el comportamiento y la accesibilidad.
 */

const Form = ({ onSubmit }: { onSubmit: () => void }) => (
  <form aria-label="Torneo" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
    <Field label="Nombre del torneo"><input required maxLength={160} /></Field>
    <Field label="Rondas" hint="Entre 1 y 30"><input type="number" min={1} max={30} required defaultValue={5} /></Field>
    <button type="submit">Crear</button>
  </form>
);

describe('Field: el error va junto al campo', () => {
  it('al enviar vacío: mensaje junto al campo, aria-invalid, foco en el primero y sin envío', async () => {
    const onSubmit = vi.fn();
    const { container } = render(<Form onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
    // jsdom no envía un formulario inválido y dispara `invalid` en cada control que no cumple
    const name = screen.getByLabelText('Nombre del torneo');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveFocus();
    const message = document.getElementById(name.getAttribute('aria-describedby')!);
    expect(message).toHaveClass('cq-field-error');
    expect(message?.textContent).toBe((name as HTMLInputElement).validationMessage);
    expect(name).toHaveAccessibleDescription((name as HTMLInputElement).validationMessage);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('el evento invalid se cancela: el navegador no muestra su globo', () => {
    render(<Form onSubmit={vi.fn()} />);
    const name = screen.getByLabelText('Nombre del torneo');
    const event = new Event('invalid', { cancelable: true });
    act(() => { name.dispatchEvent(event); });
    expect(event.defaultPrevented).toBe(true);
  });

  it('al corregir, el mensaje se va; si sigue mal, el mensaje se actualiza', () => {
    render(<Form onSubmit={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
    const rounds = screen.getByLabelText('Rondas') as HTMLInputElement;
    fireEvent.change(rounds, { target: { value: '99' } });
    fireEvent.invalid(rounds);
    expect(rounds).toHaveAttribute('aria-invalid', 'true');
    // la ayuda y el error conviven en aria-describedby
    expect(rounds.getAttribute('aria-describedby')!.split(' ')).toHaveLength(2);
    fireEvent.input(rounds, { target: { value: '7' } });
    expect(rounds).not.toHaveAttribute('aria-invalid');
    expect(rounds).toHaveAccessibleDescription('Entre 1 y 30');
  });

  it('respeta el id, los manejadores y el aria-describedby propios del control', () => {
    const onInvalid = vi.fn();
    const onInput = vi.fn();
    render(
      <>
        <span id="extra">Dato extra</span>
        <Field label="Código"><input id="codigo" required aria-describedby="extra" onInvalid={onInvalid} onInput={onInput} /></Field>
      </>,
    );
    const input = screen.getByLabelText('Código');
    expect(input).toHaveAttribute('id', 'codigo');
    expect(input).toHaveAttribute('aria-describedby', 'extra');
    fireEvent.invalid(input);
    expect(onInvalid).toHaveBeenCalled();
    expect(input.getAttribute('aria-describedby')).toBe('extra codigo-error');
    fireEvent.input(input, { target: { value: 'ABC' } });
    expect(onInput).toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-describedby', 'extra');
  });
});

describe('botón: cargando y listo', () => {
  it('cargando: spinner decorativo, la etiqueta sigue siendo el nombre y queda deshabilitado', () => {
    render(<Button loading>Guardar cambios</Button>);
    const button = screen.getByRole('button', { name: 'Guardar cambios' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveClass('is-loading');
    expect(button.querySelector('.btn-spinner')).toHaveAttribute('aria-hidden', 'true');
  });

  it('listo: ✓ decorativo sin cambiar el nombre accesible; cargando tiene prioridad', async () => {
    const { container, rerender } = render(<Button done>Guardar cambios</Button>);
    const button = screen.getByRole('button', { name: 'Guardar cambios' });
    expect(button).toHaveClass('is-done');
    expect(button.querySelector('.btn-check')).toHaveAttribute('aria-hidden', 'true');
    expect(await axe(container)).toHaveNoViolations();
    rerender(<Button done loading>Guardar cambios</Button>);
    expect(button).not.toHaveClass('is-done');
    expect(button.querySelector('.btn-check')).toBeNull();
  });
});

describe('useDoneFlash', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('se enciende con cada valor nuevo y se apaga solo', () => {
    const { result, rerender } = renderHook(({ key }) => useDoneFlash(key), { initialProps: { key: 0 as unknown } });
    expect(result.current).toBe(false);
    rerender({ key: 1 });
    expect(result.current).toBe(true);
    act(() => { vi.advanceTimersByTime(DONE_MS - 100); });
    rerender({ key: 2 }); // otro guardado antes de apagarse: vuelve a contar desde cero
    act(() => { vi.advanceTimersByTime(DONE_MS - 100); });
    expect(result.current).toBe(true);
    act(() => { vi.advanceTimersByTime(200); });
    expect(result.current).toBe(false);
  });

  it('un valor falso (falló o aún no guarda) no enciende nada', () => {
    const { result } = renderHook(() => useDoneFlash(false));
    expect(result.current).toBe(false);
  });
});

/** Simula la preferencia «reducir movimiento» del sistema. */
const reduceMotion = (on: boolean) => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: on }) as unknown as typeof window.matchMedia;
};

describe('usePresence: salir y después quitar', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('al cerrarse sigue montado mientras sale y se desmonta al terminar', () => {
    reduceMotion(false);
    const { result, rerender } = renderHook(({ open }) => usePresence(open), { initialProps: { open: true } });
    expect(result.current).toEqual({ mounted: true, leaving: false });
    rerender({ open: false });
    expect(result.current).toEqual({ mounted: true, leaving: true });
    act(() => { vi.advanceTimersByTime(EXIT_MS); });
    expect(result.current).toEqual({ mounted: false, leaving: false });
  });

  it('reabrir mientras sale cancela la salida', () => {
    reduceMotion(false);
    const { result, rerender } = renderHook(({ open }) => usePresence(open), { initialProps: { open: true } });
    rerender({ open: false });
    rerender({ open: true });
    act(() => { vi.advanceTimersByTime(EXIT_MS * 2); });
    expect(result.current).toEqual({ mounted: true, leaving: false });
  });

  it('con «reducir movimiento» se quita sin esperar la animación', () => {
    reduceMotion(true);
    const { result, rerender } = renderHook(({ open }) => usePresence(open), { initialProps: { open: true } });
    rerender({ open: false });
    act(() => { vi.advanceTimersByTime(0); });
    expect(result.current.mounted).toBe(false);
  });

  it('cerrado desde el inicio no monta nada', () => {
    const { result } = renderHook(() => usePresence(false));
    expect(result.current).toEqual({ mounted: false, leaving: false });
  });
});

const ModalDemo = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Abrir</button>
      <Modal open={open} onClose={() => setOpen(false)} title="¿Cerrar sesión?">Contenido</Modal>
    </>
  );
};

describe('diálogo: sale animado', () => {
  beforeEach(() => { vi.useFakeTimers(); reduceMotion(false); });
  afterEach(() => vi.useRealTimers());

  it('al cerrar deja de ser diálogo al instante, sale y devuelve el foco al botón', () => {
    render(<ModalDemo />);
    const opener = screen.getByRole('button', { name: 'Abrir' });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole('dialog', { name: '¿Cerrar sesión?' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    // saliendo: oculto para el lector de pantalla y sin clics, pero todavía en el DOM para su animación
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('.overlay.is-leaving')).toHaveAttribute('aria-hidden', 'true');
    expect(opener).toHaveFocus();
    act(() => { vi.advanceTimersByTime(EXIT_MS); });
    expect(document.querySelector('.overlay')).toBeNull();
  });
});

const ToastDemo = () => {
  const toast = useToast();
  return <button type="button" onClick={() => toast.success('Perfil guardado')}>avisar</button>;
};

describe('aviso: sale animado', () => {
  beforeEach(() => { vi.useFakeTimers(); reduceMotion(false); });
  afterEach(() => vi.useRealTimers());

  it('al cerrarlo queda saliendo (oculto) y se quita al terminar la salida', () => {
    render(<ToastProvider><ToastDemo /></ToastProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'avisar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
    expect(screen.queryByRole('status')).toBeNull();
    expect(document.querySelector('.toast.is-leaving')).toHaveAttribute('aria-hidden', 'true');
    act(() => { vi.advanceTimersByTime(EXIT_MS); });
    expect(document.querySelector('.toast')).toBeNull();
  });
});

describe('mensajes de estado', () => {
  it('éxito y error llevan su clase animada y su rol; sin nada no se muestra', async () => {
    const { container, rerender } = render(<StatusMessage success="Perfil guardado" />);
    expect(screen.getByRole('status')).toHaveClass('cq-msg', 'cq-ok');
    expect(screen.getByRole('status')).toHaveTextContent(/^Perfil guardado$/);
    expect(await axe(container)).toHaveNoViolations();
    rerender(<StatusMessage error={new Error('x')} />);
    expect(screen.getByRole('alert')).toHaveClass('cq-msg', 'cq-msg-err');
    expect(screen.getByRole('alert')).toHaveTextContent('Ocurrió un error inesperado');
    rerender(<StatusMessage />);
    expect(container).toBeEmptyDOMElement();
  });
});
