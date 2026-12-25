import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MUEBLES } from '../../../lib/disenador/catalogo';
import { agregar, nuevoDiseno } from '../../../lib/disenador/diseno';
import { armar } from '../../../lib/disenador/piezas';
import { cubiertaCalada, dibujarEquipo } from './equipos';

describe('los equipos de referencia', () => {
  it('se dibujan dentro de su caja, salvo lo que sobresale al frente o cuelga bajo la cubierta', () => {
    for (const m of MUEBLES) for (const x of m.modelos) for (const e of armar(nuevoDiseno(m.clave, x.clave)).equipos) {
      const caja = new Box3().setFromObject(dibujarEquipo(e));
      const [w, d] = e.mira === 'derecha' || e.mira === 'izquierda' ? [e.d, e.w] : [e.w, e.d];
      const donde = `${x.clave} ${e.tipo}`;
      expect(caja.min.x * 100, donde).toBeGreaterThan(-1);
      expect(caja.max.x * 100, donde).toBeLessThan(w + 1);
      expect(caja.max.z * 100, donde).toBeLessThan(12);
      if (e.tipo === 'lavaplatos') continue;
      expect(caja.min.z * 100, donde).toBeGreaterThan(-d - 1);
      expect(caja.min.y * 100, donde).toBeGreaterThan(-1);
      expect(caja.max.y * 100, donde).toBeLessThan(e.h + 4);
    }
  });
});

describe('el calado de la cubierta', () => {
  it('queda justo donde va cada lavaplatos: en el muro, en L, en la isla y con dos', () => {
    const dos = agregar(agregar(nuevoDiseno('cocina-lineal', 'lineal-chica'), 'a', 'cajonera', 0), 'a', 'lavaplatos', 1);
    let calados = 0;
    for (const d of [nuevoDiseno('cocina-lineal'), nuevoDiseno('cocina-l'), nuevoDiseno('cocina-isla'), dos, nuevoDiseno('cocina-u'), nuevoDiseno('cocina-paralela'), nuevoDiseno('cocina-peninsula', 'peninsula-lavaplatos')]) {
      for (const c of armar(d).piezas.filter((p) => p.calados)) {
        const malla = new Mesh(cubiertaCalada(c));
        // En el 3D, la z de las piezas va hacia el muro y la de la escena hacia quien mira.
        const tapa = (x: number, z: number) =>
          new Raycaster(
            new Vector3((x - c.x - c.w / 2) / 100, 1, -(z - c.z - c.d / 2) / 100),
            new Vector3(0, -1, 0),
          ).intersectObject(malla).length > 0;
        for (const l of c.calados!) {
          calados++;
          const [x, z] = [l.x + l.w / 2, l.z + l.d / 2];
          for (const [a, b] of [[0, 0], [0.45, 0.4], [-0.45, -0.4]]) expect(tapa(x + a * l.w, z + b * l.d)).toBe(false);
          for (const [a, b] of [[0.54, 0], [-0.54, 0], [0, 0.54], [0, -0.54]]) expect(tapa(x + a * l.w, z + b * l.d)).toBe(true);
        }
      }
    }
    expect(calados).toBe(8);
  });
});
