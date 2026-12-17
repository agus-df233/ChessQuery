import { describe, expect, it } from 'vitest';
import { newest } from './versioned';

describe('newest', () => {
  it('sin estado previo, toma el que llega', () => {
    expect(newest({ version: 3 })(undefined)).toEqual({ version: 3 });
  });

  it('una respuesta atrasada no pisa un estado más nuevo (la jugada del rival que llegó por el socket)', () => {
    const fromSocket = { version: 7, status: 'FINISHED' };
    expect(newest({ version: 6, status: 'ACTIVE' })(fromSocket)).toBe(fromSocket);
  });

  it('con la misma versión o una más nueva, reemplaza', () => {
    expect(newest({ version: 7, tag: 'nuevo' })({ version: 7, tag: 'viejo' })).toEqual({ version: 7, tag: 'nuevo' });
    expect(newest({ version: 8 })({ version: 7 })).toEqual({ version: 8 });
  });

  it('una jugada optimista solo la reemplaza un estado más nuevo del servidor', () => {
    const optimista = { version: 7, pending: true, fen: 'después de mi jugada' };
    // El long poll que vuelve sin cambios (misma versión) no deshace la jugada que ya se ve
    expect(newest({ version: 7, fen: 'antes' })(optimista)).toBe(optimista);
    expect(newest({ version: 8, fen: 'confirmada' })(optimista)).toEqual({ version: 8, fen: 'confirmada' });
  });
});
