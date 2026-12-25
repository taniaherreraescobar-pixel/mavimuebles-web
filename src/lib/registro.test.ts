import { afterEach, describe, expect, it, vi } from 'vitest';
import { filaPlanilla, registrarConsulta } from './registro';
import { validarConsulta } from './consulta';

const consulta = {
  codigo: 'MV-261205-AB12',
  fecha: '2026-12-05T15:00:00.000Z',
  origen: 'instagram',
  nombre: 'Carolina',
  telefono: '9 3388 9061',
  comuna: 'Puente Alto',
  mueble: 'closet',
  opciones: { anchoCm: 200, altoCm: 240, fondoCm: 55, puertas: 'batientes', cajones: 0, color: 'blanco', espesor: 15, tirador: 'barra-acero' },
  rango: { min: 540000, max: 660000, ajustes: [] },
};

const pedir = (cuerpo: unknown) =>
  new Request('https://x.app/api/consulta', {
    method: 'POST',
    body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
  });

const WEBHOOK = 'https://script.google.com/macros/s/abc/exec';
/** La hora la pone el servidor, no el reloj del celular. */
const ahora = () => new Date('2026-12-05T15:00:00.000Z');

afterEach(() => vi.restoreAllMocks());

describe('registrarConsulta', () => {
  it('una consulta válida responde 200 y se envía una vez a la planilla', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(new Response('ok'));
    const r = await registrarConsulta(pedir(consulta), { webhook: WEBHOOK, fetch: fetchFalso, ahora });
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
      // La consulta trae las claves de antes ('barra-acero'): se traducen y la planilla lleva el nombre nuevo.
      '200 × 240 × 55 cm, batientes, 0 cajones, 15 mm, tirador Barra tubular en Acero inoxidable',
      'Blanco',
      540000,
      660000,
      'nueva',
    ]);
    expect(enviado.resumen).toContain('https://wa.me/56933889061');
  });

  it('una consulta inválida responde 400 con el motivo y no se envía', async () => {
    const fetchFalso = vi.fn();
    const r = await registrarConsulta(pedir({ ...consulta, telefono: '123' }), { webhook: WEBHOOK, fetch: fetchFalso, ahora });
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
    const r = await registrarConsulta(pedir(consulta), { webhook: WEBHOOK, fetch: fetchFalso, ahora });
    expect(r.status).toBe(200);
    expect(error).toHaveBeenCalled();
  });

  it('si la planilla responde con error, responde 200 igual y lo registra', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchFalso = vi.fn().mockResolvedValue(new Response('no', { status: 500 }));
    const r = await registrarConsulta(pedir(consulta), { webhook: WEBHOOK, fetch: fetchFalso, ahora });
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

  it('la fecha de la planilla es la del servidor aunque el celular tenga otra hora', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true })));
    await registrarConsulta(pedir({ ...consulta, fecha: '2020-01-01T00:00:00.000Z' }), { webhook: WEBHOOK, fetch: fetchFalso, ahora });
    expect(JSON.parse(fetchFalso.mock.calls[0][1].body).fila[0]).toBe('2026-12-05T15:00:00.000Z');
  });

  it('opciones vacías responden 400 y no se pierden en silencio', async () => {
    const fetchFalso = vi.fn();
    const r = await registrarConsulta(pedir({ ...consulta, opciones: {} }), { webhook: WEBHOOK, fetch: fetchFalso, ahora });
    expect(r.status).toBe(400);
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});

describe('filaPlanilla', () => {
  it('la fila de una cocina dice sus espacios y los tiradores', () => {
    const r = validarConsulta({
      ...consulta,
      mueble: 'cocina',
      opciones: {
        forma: 'lineal', muroACm: 300, muroBCm: 200, aereos: true, color: 'blanco',
        cubierta: { linea: 'fintop-plus-38', diseno: 'hickory-frida' },
        tirador: { modelo: 'barra-tubular', acabado: 'negro-mate' }, espacios: { refrigerador: true, cocina: false },
      },
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(filaPlanilla(r.consulta)[7]).toBe(
        'lineal 300 cm, con aéreos, con espacio para refrigerador, cubierta Hickory Frida (Fintop+ 38 mm postformado), tirador Barra tubular en Negro mate',
      );
    }
  });

  it('con el tirador oculto, la columna Medidas termina en "tirador oculto"', () => {
    const r = validarConsulta({ ...consulta, opciones: { ...consulta.opciones, tirador: { modelo: 'tirador-oculto', acabado: 'cobre' } } });
    expect(r.ok).toBe(true);
    if (r.ok) expect(String(filaPlanilla(r.consulta)[7]).endsWith(', tirador oculto')).toBe(true);
  });

  it('la columna Color dice el nombre de la melamina', () => {
    const r = validarConsulta({ ...consulta, opciones: { ...consulta.opciones, color: 'roble-santana' } });
    expect(r.ok).toBe(true);
    if (r.ok) expect(filaPlanilla(r.consulta)[8]).toBe('Roble Santana');
  });

  it('la columna del color lleva el nombre real de la melamina, con tildes', () => {
    const r = validarConsulta({ ...consulta, opciones: { ...consulta.opciones, color: 'nogal' } });
    expect(r.ok).toBe(true);
    if (r.ok) expect(filaPlanilla(r.consulta)[8]).toBe('Nogal Amazónico');
  });
});

describe('columna del color con más de un color', () => {
  it('nombra cada parte', () => {
    const r = validarConsulta({ ...consulta, opciones: { ...consulta.opciones, color: 'roble-santana', colorCuerpo: 'blanco' } });
    if (!r.ok) throw new Error(r.error);
    expect(filaPlanilla(r.consulta)[8]).toBe('Roble Santana, cuerpo Blanco');
  });
});
