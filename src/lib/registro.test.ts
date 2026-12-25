import { afterEach, describe, expect, it, vi } from 'vitest';
import { filaPlanilla, registrarConsulta } from './registro';
import { validarConsulta } from './consulta';
import { type Diseno, nuevoDiseno } from './disenador/diseno';
import { codificar } from './disenador/enlace';

const consulta = {
  codigo: 'MV-261205-AB12',
  fecha: '2026-12-05T15:00:00.000Z',
  origen: 'instagram',
  nombre: 'Carolina',
  telefono: '9 3388 9061',
  comuna: 'Puente Alto',
  diseno: codificar(nuevoDiseno('closet')),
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
      'Clóset con puertas',
      '200 × 240 × 60 cm (ancho × alto × fondo). Puertas batientes. Melamina de 15 mm. Módulos, de izquierda a derecha: 1) Cajones y barra de 100 cm, 2 cajones; 2) Para colgar de 100 cm, 1 barra',
      'Blanco, Manillas: Barra tubular en Negro mate',
      '',
      '',
      'nueva',
    ]);
    expect(enviado.resumen).toContain('https://wa.me/56933889061');
    expect(enviado.resumen).toContain('https://mavimuebles-web.vercel.app/disena-tu-mueble/#d=1~closet');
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

  it('un diseño vacío responde 400 y no se pierden en silencio', async () => {
    const fetchFalso = vi.fn();
    const r = await registrarConsulta(pedir({ ...consulta, diseno: '' }), { webhook: WEBHOOK, fetch: fetchFalso, ahora });
    expect(r.status).toBe(400);
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});

describe('filaPlanilla', () => {
  const fila = (d: Diseno) => {
    const r = validarConsulta({ ...consulta, diseno: codificar(d) });
    if (!r.ok) throw new Error(r.error);
    return filaPlanilla(r.consulta);
  };

  it('la fila de una cocina en L dice sus muros, sus módulos y sus terminaciones', () => {
    const f = fila(nuevoDiseno('cocina-l'));
    expect(f).toHaveLength(12);
    expect(f[6]).toBe('Cocina en L');
    expect(f[7]).toContain('300 + 200 cm de largo');
    expect(f[7]).toContain('Muro lateral (200 cm), de izquierda a derecha: 1) Con puertas de 30 cm');
    expect(f[8]).toBe('Gris Grafito, Color de los aéreos: Blanco, Cubierta: Blanco Absoluto (cuarzo), Manillas: Perfil J en Negro mate');
  });

  it('nombra la melamina como en el catálogo, y cada parte si hay más de un color', () => {
    const d = nuevoDiseno('closet');
    d.materiales = { ...d.materiales, frentes: 'nogal-amazonico', cuerpo: 'blanco', tirador: { modelo: 'tirador-oculto', acabado: 'cobre' } };
    expect(fila(d)[8]).toBe('Nogal Amazónico, Color del cuerpo: Blanco, Manillas: Tirador oculto');
  });

  it('el precio queda en blanco: se conversa con cada cliente', () => {
    expect(fila(nuevoDiseno('walk-in')).slice(9, 11)).toEqual(['', '']);
  });
});
