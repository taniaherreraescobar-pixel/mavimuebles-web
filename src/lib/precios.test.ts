import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cotizarCloset,
  cotizarCocina,
  factorColores,
  factorCubierta,
  factorMelamina,
  factorTirador,
  LIMITES,
  type OpcionesCloset,
  type OpcionesCocina,
} from './precios';
import precios from '../data/precios.json';
import { CUBIERTA_POR_DEFECTO, LINEAS_CUBIERTA, MODELOS_TIRADOR, TIRADOR_POR_DEFECTO } from './materiales';

const closetBase: OpcionesCloset = {
  anchoCm: 200,
  altoCm: 240,
  fondoCm: 55,
  puertas: 'batientes',
  cajones: 0,
  color: 'blanco',
  espesor: 15,
  tirador: TIRADOR_POR_DEFECTO,
};

const cocinaBase: OpcionesCocina = {
  forma: 'lineal',
  muroACm: 300,
  muroBCm: 200,
  aereos: true,
  color: 'blanco',
  cubierta: CUBIERTA_POR_DEFECTO,
  tirador: TIRADOR_POR_DEFECTO,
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
    expect(cotizarCloset({ ...closetBase, color: 'gris-grafito' }).min).toBeGreaterThan(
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

  it('los espacios del refrigerador y la cocina no se cobran como muebles', () => {
    // Muro de 300 cm con 70 + 60 cm libres: se cobran 170 cm de muebles.
    expect(cotizarCocina(cocinaBase, 130)).toEqual(cotizarCocina({ ...cocinaBase, muroACm: 170 }));
    expect(cotizarCocina(cocinaBase, 130).min).toBeLessThan(cotizarCocina(cocinaBase).min);
  });

  it('la cocina ancla (lineal de 300 cm con los dos espacios, blanca, Fintop) da $590.000 – $720.000', () => {
    // 70 cm del refrigerador + 60 cm de la cocina quedan libres.
    const r = cotizarCocina(cocinaBase, 130);
    expect([r.min, r.max]).toEqual([590000, 720000]);
  });

  it('el cuarzo sube el precio; las 4 líneas Fintop cuestan lo mismo', () => {
    const fintop = cotizarCocina(cocinaBase).min;
    expect(cotizarCocina({ ...cocinaBase, cubierta: { linea: 'cuarzo', diseno: 'calacatta-soft' } }).min).toBeGreaterThan(fintop);
    for (const l of LINEAS_CUBIERTA.filter((x) => x.material === 'fintop')) {
      expect(cotizarCocina({ ...cocinaBase, cubierta: { linea: l.clave, diseno: l.disenos[0] } }).min).toBe(fintop);
    }
  });

  it('una línea de cubierta que no existe cuenta como Fintop y avisa', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(cotizarCocina({ ...cocinaBase, cubierta: { linea: 'marmol', diseno: 'x' } })).toEqual(cotizarCocina(cocinaBase));
    expect(aviso).toHaveBeenCalled();
  });
});

describe('factores', () => {
  it('factorMelamina: blanco 1; el resto, el recargo de su familia', () => {
    expect(factorMelamina('blanco')).toBe(1);
    expect(factorMelamina('gris-grafito')).toBe(1.15);
    expect(factorMelamina('roble-santana')).toBe(1.18);
    expect(factorMelamina('lino')).toBe(1.18); // Lino es un diseño en el catálogo Masisa.
    expect(factorMelamina('pacifico')).toBe(1.15);
  });

  it('factorMelamina de una clave que no existe es 1 y avisa', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(factorMelamina('desconocida')).toBe(1);
    expect(aviso).toHaveBeenCalled();
  });

  it('factorCubierta: Fintop 1 en cualquier línea; cuarzo 1,35', () => {
    for (const l of LINEAS_CUBIERTA) {
      expect(factorCubierta({ linea: l.clave, diseno: l.disenos[0] })).toBe(l.material === 'cuarzo' ? 1.35 : 1);
    }
  });

  it('factorTirador: 1 para cualquier modelo', () => {
    for (const m of MODELOS_TIRADOR) expect(factorTirador({ modelo: m.clave, acabado: 'cobre' })).toBe(1);
  });
});

describe('dos o más colores', () => {
  const cl: OpcionesCloset = { anchoCm: 200, altoCm: 240, fondoCm: 60, puertas: 'batientes', cajones: 2, color: 'blanco', espesor: 15, tirador: TIRADOR_POR_DEFECTO };
  const co: OpcionesCocina = { forma: 'lineal', muroACm: 300, muroBCm: 200, aereos: true, color: 'blanco', cubierta: CUBIERTA_POR_DEFECTO, tirador: TIRADOR_POR_DEFECTO };

  it('con un solo color, el recargo es el de siempre', () => {
    expect(factorColores({ color: 'roble-santana' })).toBe(factorMelamina('roble-santana'));
    expect(factorColores({ color: 'roble-santana', colorCuerpo: 'roble-santana' })).toBeCloseTo(factorMelamina('roble-santana'));
  });

  it('con cuerpo y puertas distintos se usa el promedio de los dos recargos', () => {
    expect(factorColores({ color: 'roble-santana', colorCuerpo: 'blanco' })).toBeCloseTo((1.18 + 1) / 2);
  });

  it('los aéreos promedian con los muebles bajos, y ese promedio con el cuerpo', () => {
    expect(factorColores({ color: 'gris-grafito', colorAereos: 'blanco' })).toBeCloseTo((1.15 + 1) / 2);
    expect(factorColores({ color: 'gris-grafito', colorAereos: 'blanco', colorCuerpo: 'blanco' })).toBeCloseTo((1.075 + 1) / 2);
  });

  it('un cuerpo blanco abarata un clóset de madera, y no mueve uno blanco', () => {
    const madera = cotizarCloset({ ...cl, color: 'roble-santana' });
    const mixto = cotizarCloset({ ...cl, color: 'roble-santana', colorCuerpo: 'blanco' });
    expect(mixto.max).toBeLessThan(madera.max);
    expect(cotizarCloset({ ...cl, colorCuerpo: 'blanco' })).toEqual(cotizarCloset(cl));
  });

  it('sin muebles aéreos, su color no cambia el precio', () => {
    const o = { ...co, aereos: false };
    expect(cotizarCocina({ ...o, colorAereos: 'roble-santana' })).toEqual(cotizarCocina(o));
  });
});
