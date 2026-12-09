import { describe, expect, it } from 'vitest';
import { COLORES_ANTIGUOS, colorActual, cubiertaActual, tiradorActual } from './claves-antiguas';
import { CUBIERTA_POR_DEFECTO } from './materiales';

describe('colorActual', () => {
  it('cambia los 4 colores que no eran reales por el más parecido de la lista de Tania', () => {
    expect(colorActual('gris-humo')).toBe('aluminio');
    expect(colorActual('cemento')).toBe('pacifico');
    expect(colorActual('roble-claro')).toBe('olmo-alpino');
    expect(colorActual('nogal')).toBe('nogal-amazonico');
  });

  it('Grafito pasa a llamarse Gris Grafito', () => {
    expect(colorActual('grafito')).toBe('gris-grafito');
  });

  it('una clave que no es antigua queda igual', () => {
    expect(colorActual('blanco')).toBe('blanco');
    expect(colorActual('no-existe')).toBe('no-existe');
  });

  it('tiene solo las 5 claves antiguas', () => {
    expect(Object.keys(COLORES_ANTIGUOS).sort()).toEqual(['cemento', 'grafito', 'gris-humo', 'nogal', 'roble-claro']);
  });
});

describe('tiradorActual', () => {
  it('traduce los 3 tiradores de antes', () => {
    expect(tiradorActual('barra-acero')).toEqual({ modelo: 'barra-tubular', acabado: 'acero-inoxidable' });
    expect(tiradorActual('barra-negra')).toEqual({ modelo: 'barra-tubular', acabado: 'negro-mate' });
    expect(tiradorActual('sin-tirador')).toEqual({ modelo: 'tirador-oculto', acabado: 'negro-mate' });
  });

  it('acepta la forma nueva solo con un modelo y una terminación que existen', () => {
    expect(tiradorActual({ modelo: 'arco', acabado: 'cobre' })).toEqual({ modelo: 'arco', acabado: 'cobre' });
    expect(tiradorActual({ modelo: 'inventado', acabado: 'cobre' })).toBeNull();
    expect(tiradorActual({ modelo: 'arco', acabado: 'oro' })).toBeNull();
    expect(tiradorActual('oro')).toBeNull();
    expect(tiradorActual(null)).toBeNull();
  });

  it('no deja pasar campos sueltos', () => {
    expect(tiradorActual({ modelo: 'arco', acabado: 'cobre', nota: 'llámame' })).toEqual({ modelo: 'arco', acabado: 'cobre' });
  });
});

describe('cubiertaActual', () => {
  it('traduce las 2 cubiertas de antes', () => {
    expect(cubiertaActual('postformada')).toEqual(CUBIERTA_POR_DEFECTO);
    expect(cubiertaActual('cuarzo-referencial')).toEqual({ linea: 'cuarzo', diseno: 'blanco-absoluto' });
  });

  it('un diseño que existe pero no está en la línea pasa al primero de la línea', () => {
    expect(cubiertaActual({ linea: 'fintop-xtrim-13', diseno: 'hickory-frida' })).toEqual({ linea: 'fintop-xtrim-13', diseno: 'lecer' });
  });

  it('rechaza líneas o diseños que no existen', () => {
    expect(cubiertaActual({ linea: 'marmol', diseno: 'lecer' })).toBeNull();
    expect(cubiertaActual({ linea: 'cuarzo', diseno: 'oro' })).toBeNull();
    expect(cubiertaActual('oro')).toBeNull();
    expect(cubiertaActual(undefined)).toBeNull();
  });
});
