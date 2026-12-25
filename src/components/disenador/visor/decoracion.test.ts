import { describe, expect, it } from 'vitest';
import { MUEBLES } from '../../../lib/disenador/catalogo';
import { cambiarTipo, nuevoDiseno } from '../../../lib/disenador/diseno';
import { armar } from '../../../lib/disenador/piezas';
import { lugaresLibres } from './decoracion';

describe('lugaresLibres', () => {
  it('nunca pone nada sobre el lavaplatos, la cocina, la encimera, una torre o el refrigerador', () => {
    for (const m of MUEBLES.filter((x) => x.clave.startsWith('cocina'))) for (const modelo of m.modelos) {
      const d = nuevoDiseno(m.clave, modelo.clave);
      const libres = lugaresLibres(d, armar(d).zonas);
      expect(libres.length, modelo.clave).toBeGreaterThan(0);
      for (const z of libres) expect(['base', 'cajonera', 'abierto'], modelo.clave).toContain(d.filas[z.fila]![z.i].tipo);
    }
  });

  it('va del más ancho al más angosto, también en los muros laterales', () => {
    const d = nuevoDiseno('cocina-u');
    const anchos = lugaresLibres(d, armar(d).zonas).map((z) => d.filas[z.fila]![z.i].ancho);
    expect(anchos).toEqual([...anchos].sort((a, b) => b - a));
    expect(Math.min(...anchos)).toBeGreaterThanOrEqual(40);
  });

  it('si el módulo pasa a ser lavaplatos, deja de estar libre', () => {
    const d = nuevoDiseno('cocina-u');
    const z = lugaresLibres(d, armar(d).zonas)[0];
    const x = cambiarTipo(d, z.fila, z.i, 'lavaplatos');
    expect(lugaresLibres(x, armar(x).zonas).some((l) => l.fila === z.fila && l.i === z.i)).toBe(false);
  });
});
