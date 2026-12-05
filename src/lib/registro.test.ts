import { afterEach, describe, expect, it, vi } from 'vitest';
import { registrarConsulta } from './registro';

const consulta = {
  codigo: 'MV-261205-AB12',
  fecha: '2026-12-05T15:00:00.000Z',
  origen: 'instagram',
  nombre: 'Carolina',
  telefono: '9 3388 9061',
  comuna: 'Puente Alto',
  mueble: 'closet',
  opciones: { anchoCm: 200, altoCm: 240, fondoCm: 55, puertas: 'batientes', cajones: 0, color: 'blanco', espesor: 15 },
  rango: { min: 540000, max: 660000, ajustes: [] },
};

const pedir = (cuerpo: unknown) =>
  new Request('https://x.app/api/consulta', {
    method: 'POST',
    body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
  });

const WEBHOOK = 'https://script.google.com/macros/s/abc/exec';

afterEach(() => vi.restoreAllMocks());

describe('registrarConsulta', () => {
  it('una consulta válida responde 200 y se envía una vez a la planilla', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(new Response('ok'));
    const r = await registrarConsulta(pedir(consulta), { webhook: WEBHOOK, fetch: fetchFalso });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, codigo: 'MV-261205-AB12' });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFalso.mock.calls[0];
    expect(url).toBe(WEBHOOK);
    const enviado = JSON.parse(init.body);
    expect(enviado.fila).toEqual([
      '2026-12-05T15:00:00.000Z',
      'MV-261205-AB12',
      'instagram',
      'Carolina',
      '+56933889061',
      'Puente Alto',
      'Clóset',
      '200 × 240 × 55 cm, batientes, 0 cajones, 15 mm',
      'Blanco',
      540000,
      660000,
      'nueva',
    ]);
    expect(enviado.resumen).toContain('https://wa.me/56933889061');
  });

  it('una consulta inválida responde 400 con el motivo y no se envía', async () => {
    const fetchFalso = vi.fn();
    const r = await registrarConsulta(pedir({ ...consulta, telefono: '123' }), { webhook: WEBHOOK, fetch: fetchFalso });
    expect(r.status).toBe(400);
    const cuerpo = await r.json();
    expect(cuerpo.ok).toBe(false);
    expect(cuerpo.error).toMatch(/celular/);
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('un cuerpo que no es JSON responde 400', async () => {
    const r = await registrarConsulta(pedir('esto no es json'), { webhook: WEBHOOK, fetch: vi.fn() });
    expect(r.status).toBe(400);
  });

  it('si la planilla está caída responde 200 igual y deja el error en el registro', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchFalso = vi.fn().mockRejectedValue(new Error('caído'));
    const r = await registrarConsulta(pedir(consulta), { webhook: WEBHOOK, fetch: fetchFalso });
    expect(r.status).toBe(200);
    expect(error).toHaveBeenCalled();
  });

  it('si la planilla responde con error, responde 200 igual y lo registra', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchFalso = vi.fn().mockResolvedValue(new Response('no', { status: 500 }));
    const r = await registrarConsulta(pedir(consulta), { webhook: WEBHOOK, fetch: fetchFalso });
    expect(r.status).toBe(200);
    expect(error).toHaveBeenCalled();
  });

  it('sin la URL de la planilla responde 200 y lo registra', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchFalso = vi.fn();
    const r = await registrarConsulta(pedir(consulta), { webhook: undefined, fetch: fetchFalso });
    expect(r.status).toBe(200);
    expect(fetchFalso).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalled();
  });
});
