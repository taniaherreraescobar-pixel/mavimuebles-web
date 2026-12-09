import { describe, expect, it } from 'vitest';
import precios from './precios.json';
import { COLORES } from './colores';
import { melamina } from '../lib/materiales';

describe('COLORES', () => {
  it('tiene 8 colores e incluye los 4 que se quedan', () => {
    expect(COLORES).toHaveLength(8);
    const claves = COLORES.map((c) => c.clave);
    for (const c of ['blanco', 'lino', 'gris-grafito', 'negro']) expect(claves).toContain(c);
  });

  it('todos son melaminas reales de la lista de Tania, con tono', () => {
    for (const c of COLORES) {
      const m = melamina(c.clave);
      expect(m, c.clave).toBeDefined();
      expect(m!.hex).not.toBeNull();
      expect(c.nombre).toBe(m!.nombre);
      expect(c.hex).toBe(m!.hex);
    }
  });

  it('tiene exactamente los colores de precios.json', () => {
    expect(COLORES.map((c) => c.clave).sort()).toEqual(Object.keys(precios.colores).sort());
  });
});
