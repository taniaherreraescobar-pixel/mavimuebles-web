import { describe, expect, it } from 'vitest';
import { COLORES_ANTIGUOS, colorActual } from './claves-antiguas';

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
