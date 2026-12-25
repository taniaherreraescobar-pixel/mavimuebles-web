import { Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { huecosCocina, piezasCocina } from '../../../lib/configurador/cocina';
import { CUBIERTA_POR_DEFECTO, TIRADOR_POR_DEFECTO } from '../../../lib/materiales';
import type { OpcionesCocina } from '../../../lib/precios';
import { cubiertaCalada, lugarLavaplatos } from './equipos';

const base: OpcionesCocina = {
  forma: 'lineal',
  muroACm: 300,
  muroBCm: 200,
  aereos: true,
  color: 'blanco',
  cubierta: CUBIERTA_POR_DEFECTO,
  tirador: TIRADOR_POR_DEFECTO,
};
const lugar = (o: Partial<OpcionesCocina>, espacios = {}) => lugarLavaplatos(piezasCocina({ ...base, ...o }, espacios));

describe('dónde se dibuja el lavaplatos de referencia', () => {
  it('va dentro de una cubierta y no la rebalsa, en cualquier medida', () => {
    for (const forma of ['lineal', 'L'] as const) {
      for (let muroACm = 120; muroACm <= 450; muroACm += 15) {
        for (const espacios of [{}, { refrigerador: true, cocina: true }]) {
          const o = { ...base, forma, muroACm };
          const piezas = piezasCocina(o, espacios);
          const l = lugarLavaplatos(piezas);
          if (!l) continue;
          const c = piezas.find((p) => p.id === l.cubierta)!;
          expect(l.x - l.w / 2).toBeGreaterThan(c.x + 2);
          expect(l.x + l.w / 2).toBeLessThan(c.x + c.w - 2);
          expect(l.z - l.d / 2).toBeGreaterThan(c.z + 2);
          expect(l.z + l.d / 2).toBeLessThan(c.z + c.d - 2);
          // La cubeta cabe entre los costados de un módulo.
          const t = piezas.find((p) => p.id === l.techo)!;
          const [desde, largo, centro, ancho] = l.deLado ? [t.z, t.d, l.z, l.d] : [t.x, t.w, l.x, l.w];
          expect(centro - ancho / 2).toBeGreaterThan(desde);
          expect(centro + ancho / 2).toBeLessThan(desde + largo);
          // Tampoco queda sobre el refrigerador ni la cocina.
          for (const h of huecosCocina(o, espacios)) {
            expect(l.x + l.w / 2 <= h.x || l.x - l.w / 2 >= h.x + h.w || l.z + l.d / 2 <= h.z).toBe(true);
          }
        }
      }
    }
  });

  it('en una cocina en L va en el muro lateral y no cae en la esquina', () => {
    const l = lugar({ forma: 'L' })!;
    expect(l.cubierta).toBe('cubierta-b');
    expect(l.z + l.d / 2).toBeLessThanOrEqual(200 - 90);
  });

  it('una cocina muy corta con todo ocupado se queda sin lavaplatos', () => {
    expect(lugarLavaplatos([])).toBeNull();
  });
});

describe('el calado de la cubierta', () => {
  it('queda justo donde se dibuja el lavaplatos, también en L', () => {
    for (const o of [{}, { forma: 'L' as const, muroBCm: 180 }, { forma: 'L' as const, muroACm: 360, muroBCm: 240 }]) {
      const piezas = piezasCocina({ ...base, ...o }, {});
      const l = lugarLavaplatos(piezas)!;
      const c = piezas.find((p) => p.id === l.cubierta)!;
      const malla = new Mesh(cubiertaCalada(c, l));
      // En el 3D, la z del plano va hacia el muro y la de la escena hacia quien mira.
      const tapa = (x: number, z: number) =>
        new Raycaster(
          new Vector3((x - c.x - c.w / 2) / 100, 1, -(z - c.z - c.d / 2) / 100),
          new Vector3(0, -1, 0),
        ).intersectObject(malla).length > 0;
      for (const [a, b] of [
        [0, 0],
        [0.45, 0.4],
        [-0.45, -0.4],
      ]) {
        expect(tapa(l.x + a * l.w, l.z + b * l.d)).toBe(false);
      }
      for (const [a, b] of [
        [0.54, 0],
        [-0.54, 0],
        [0, 0.54],
        [0, -0.54],
      ]) {
        expect(tapa(l.x + a * l.w, l.z + b * l.d)).toBe(true);
      }
    }
  });
});
