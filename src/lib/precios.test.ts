import { afterEach, describe, expect, it, vi } from 'vitest';
import { cotizarCloset, cotizarCocina, LIMITES, type OpcionesCloset, type OpcionesCocina } from './precios';
import precios from '../data/precios.json';

const closetBase: OpcionesCloset = {
  anchoCm: 200,
  altoCm: 240,
  fondoCm: 55,
  puertas: 'batientes',
  cajones: 0,
  color: 'blanco',
  espesor: 15,
};

const cocinaBase: OpcionesCocina = {
  forma: 'lineal',
  muroACm: 300,
  muroBCm: 200,
  aereos: true,
  color: 'blanco',
  cubierta: 'postformada',
};

afterEach(() => vi.restoreAllMocks());

describe('cotizarCloset', () => {
  it('el clóset ancla (blanco, 200 × 240, 15 mm) da $540.000 – $660.000', () => {
    const r = cotizarCloset(closetBase);
    expect(r.min).toBe(540000);
    expect(r.max).toBe(660000);
    expect(r.ajustes).toEqual([]);
  });

  it('un color con recargo sube el rango', () => {
    expect(cotizarCloset({ ...closetBase, color: 'grafito' }).min).toBeGreaterThan(
      cotizarCloset(closetBase).min,
    );
  });

  it('un ancho fuera de rango se ajusta al máximo con aviso', () => {
    const r = cotizarCloset({ ...closetBase, anchoCm: 500 });
    expect(r.ajustes).toContain('ancho ajustado a 300 cm');
    expect(Number.isNaN(r.min)).toBe(false);
    expect(Number.isNaN(r.max)).toBe(false);
  });

  it('un ancho vacío o en cero se ajusta al mínimo y nunca da $0 ni NaN', () => {
    for (const anchoCm of [0, Number.NaN, 'abc' as unknown as number]) {
      const r = cotizarCloset({ ...closetBase, anchoCm });
      expect(r.ajustes).toContain(`ancho ajustado a ${LIMITES.closet.ancho[0]} cm`);
      expect(r.min).toBeGreaterThan(0);
      expect(Number.isFinite(r.max)).toBe(true);
    }
  });

  it('un color que no existe cuenta como blanco y avisa en consola', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const r = cotizarCloset({ ...closetBase, color: 'desconocido' });
    expect(r).toEqual(cotizarCloset(closetBase));
    expect(aviso).toHaveBeenCalled();
  });

  it('ningún mínimo queda bajo el precio mínimo', () => {
    const r = cotizarCloset({ ...closetBase, anchoCm: 60 });
    expect(r.min).toBeGreaterThanOrEqual(precios.closet.minimo);
    expect(r.max).toBeGreaterThanOrEqual(r.min);
  });

  it('correderas, cajones, 18 mm y más alto suben el precio', () => {
    const base = cotizarCloset(closetBase).min;
    expect(cotizarCloset({ ...closetBase, puertas: 'correderas' }).min).toBeGreaterThan(base);
    expect(cotizarCloset({ ...closetBase, cajones: 3 }).min).toBeGreaterThan(base);
    expect(cotizarCloset({ ...closetBase, espesor: 18 }).min).toBeGreaterThan(base);
    expect(cotizarCloset({ ...closetBase, altoCm: 260 }).min).toBeGreaterThan(base);
  });
});

describe('cotizarCocina', () => {
  it('una cocina en L cuesta más que una lineal con los mismos muros', () => {
    const l = cotizarCocina({ ...cocinaBase, forma: 'L' });
    const lineal = cotizarCocina(cocinaBase);
    expect(l.min).toBeGreaterThan(lineal.min);
  });

  it('respeta el mínimo de cocina y ajusta muros fuera de rango', () => {
    const r = cotizarCocina({ ...cocinaBase, muroACm: 50, aereos: false });
    expect(r.ajustes).toContain(`muro A ajustado a ${LIMITES.cocina.muro[0]} cm`);
    expect(r.min).toBeGreaterThanOrEqual(precios.cocina.minimo);
  });

  it('una cubierta que no existe cuenta como postformada', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(cotizarCocina({ ...cocinaBase, cubierta: 'marmol' })).toEqual(cotizarCocina(cocinaBase));
  });
});
