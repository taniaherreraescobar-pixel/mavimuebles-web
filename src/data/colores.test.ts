import { describe, expect, it } from 'vitest';
import precios from './precios.json';
import { COLORES } from './colores';

describe('COLORES', () => {
  it('tiene exactamente los colores de precios.json', () => {
    expect(COLORES.map((c) => c.clave).sort()).toEqual(Object.keys(precios.colores).sort());
  });
});
