import { describe, expect, it } from 'vitest';
import { cajas, DISTRIBUCIONES, type Distribucion, paraRender, pasilloMinimo, revisar } from './distribuciones';

const con = (clave: string, cambio: (d: Distribucion) => void) => {
  const d = structuredClone(DISTRIBUCIONES.find((x) => x.clave === clave)!);
  cambio(d);
  return revisar(d);
};

describe('las distribuciones se pueden fabricar y usar', () => {
  it.each(DISTRIBUCIONES.map((d) => [d.clave, d] as const))('%s', (_, d) => {
    expect(revisar(d)).toEqual([]);
    expect(() => paraRender(d)).not.toThrow();
  });
  it('hay 8, sin repetir la clave', () => expect(new Set(DISTRIBUCIONES.map((d) => d.clave)).size).toBe(8));
});

describe('la revisión encuentra los errores', () => {
  it('un aéreo sobre la ventana', () => expect(con('lineal', (d) => (d.tramos[0].aereosDesde = 180)).join()).toContain('tapa la ventana N'));
  it('una ventana más baja que la cubierta', () => expect(con('u', (d) => (d.ventanas[0].altura = 80)).join()).toContain('lavaplatos tapa la ventana'));
  it('un mueble del otro muro delante de la ventana', () =>
    expect(con('paralela', (d) => (d.ventanas[0].desde = 40)).join()).toContain('queda delante de la ventana N'));
  it('dos muebles en el mismo lugar', () => expect(con('ele-lateral', (d) => ((d.tramos[1].desde = 100), (d.tramos[0].desde = 40))).join()).toContain('choca con'));
  it('una encimera sin campana', () => expect(con('isla', (d) => (d.tramos[0].aereosDesde = 235)).join()).toContain('no tiene la campana encima'));
  it('un pasillo angosto', () => expect(con('isla', (d) => (d.tramos[1].lugar = { x: 320, y: 240, giro: 180 })).join()).toContain('el pasillo mide'));
  it('un módulo de más de 1 metro', () => expect(con('compacta', (d) => (d.tramos[0].bajos[0].ancho = 120)).join()).toContain('el máximo es 100'));
});

it('mide el pasillo entre dos frentes', () => {
  const de = (c: string) => pasilloMinimo(DISTRIBUCIONES.find((d) => d.clave === c)!);
  expect(de('lineal')).toBeNull();
  expect(de('paralela')).toBe(130);
  expect(de('u')).toBe(160);
});

it('ubica cada muro mirándolo de frente', () => {
  const u = cajas(DISTRIBUCIONES.find((d) => d.clave === 'u')!);
  const primero = (t: string) => u.find((c) => c.tramo === t)!;
  expect(primero('w')).toMatchObject({ x0: 0, x1: 60, y0: 90, y1: 150 });
  expect(primero('e')).toMatchObject({ x0: 220, x1: 280, y0: 210, y1: 240 });
});
