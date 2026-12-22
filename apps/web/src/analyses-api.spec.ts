import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AxiosAdapter } from 'axios';
import { analysesApi, sharedAnalysisUrl } from './api/analyses';
import { http } from './api/client';
import { downloadPgn } from './lib/download';

/** El contrato con `game` (método, ruta y cuerpo) y la descarga: lo que las pruebas de pantalla simulan. */
const sent: string[] = [];
const original = http.defaults.adapter;
let reply: unknown;

beforeEach(() => {
  sent.length = 0;
  http.defaults.adapter = (async (config) => {
    sent.push([config.method, config.url, config.data].filter(Boolean).join(' '));
    return { data: reply, status: 200, statusText: 'OK', headers: {}, config };
  }) as AxiosAdapter;
});
afterEach(() => { http.defaults.adapter = original; vi.restoreAllMocks(); });

describe('analysesApi', () => {
  it('usa las rutas de game y devuelve el cuerpo de la respuesta', async () => {
    reply = { id: 7 };
    const body = { title: 'Italiana', pgn: '1. e4 *' };
    expect(await analysesApi.create(body)).toEqual({ id: 7 });
    await analysesApi.mine();
    await analysesApi.get(7);
    await analysesApi.update(7, body);
    await analysesApi.share(7);
    await analysesApi.unshare(7);
    expect(await analysesApi.remove(7)).toBeUndefined();
    expect(sent).toEqual([
      `post /api/games/analyses ${JSON.stringify(body)}`,
      'get /api/games/analyses',
      'get /api/games/analyses/7',
      `put /api/games/analyses/7 ${JSON.stringify(body)}`,
      'post /api/games/analyses/7/share',
      'delete /api/games/analyses/7/share',
      'delete /api/games/analyses/7',
    ]);
  });

  it('el PGN llega como texto y un token raro del enlace no cambia la ruta', async () => {
    reply = '1. e4 *';
    expect(await analysesApi.exportAll()).toBe('1. e4 *');
    await analysesApi.shared('../mine?x');
    expect(sent[1]).toBe('get /api/public/games/analyses/..%2Fmine%3Fx');
    expect(sharedAnalysisUrl('abc')).toBe(`${window.location.origin}/analisis/c/abc`);
  });
});

describe('downloadPgn', () => {
  it('descarga un archivo con el nombre pedido y libera la memoria', async () => {
    const create = vi.fn((_: Blob) => 'blob:x');
    const revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
    let name = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { name = `${this.download} ${this.href}`; });
    downloadPgn('1. e4 *', 'mis-analisis.pgn');
    expect(name).toBe('mis-analisis.pgn blob:x');
    expect(create.mock.calls[0][0].size).toBe('1. e4 *'.length);
    await vi.waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:x'));
    vi.unstubAllGlobals();
  });
});
