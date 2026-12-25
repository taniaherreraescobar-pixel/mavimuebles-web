import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { encuadrar } from './encuadre';

describe('encuadre del mueble', () => {
  it('desde cualquier lado y en cualquier pantalla, el mueble cabe completo y ocupa el margen pedido', () => {
    const tamanos = [new Vector3(2, 2.4, 0.6), new Vector3(4.5, 2.2, 0.6), new Vector3(3, 2.2, 3)];
    const direcciones = [new Vector3(0.5, 0.12, 1), new Vector3(0, 0.05, 1), new Vector3(1, 0.1, 0.02), new Vector3(0.01, 1, 0.3)];
    for (const t of tamanos) {
      for (const d of direcciones) {
        for (const aspecto of [390 / 287, 700 / 640, 0.8]) {
          const camara = new PerspectiveCamera(32, aspecto, 0.05, 60);
          const esquinas = [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => new Vector3(x * t.x, y * t.y, z * t.z))));
          const { centro, distancia } = encuadrar(esquinas, d, 32, aspecto, 0.86);
          camara.position.copy(centro).addScaledVector(d.clone().normalize(), distancia);
          camara.lookAt(centro);
          camara.updateMatrixWorld();
          camara.updateProjectionMatrix();
          let mayor = 0;
          for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) {
            const p = new Vector3(x * t.x, y * t.y, z * t.z).project(camara);
            mayor = Math.max(mayor, Math.abs(p.x), Math.abs(p.y));
          }
          expect(mayor).toBeCloseTo(0.86, 2);
        }
      }
    }
  });
});

describe('encuadrar', () => {
  // Un muro alto atrás y una isla baja adelante, en metros.
  const caja = (x0: number, x1: number, y1: number, z0: number, z1: number) =>
    [x0, x1].flatMap((x) => [0, y1].flatMap((y) => [z0, z1].map((z) => new Vector3(x, y, z))));
  const puntos = [...caja(-1.5, 1.5, 2.2, -1.2, -0.6), ...caja(-0.9, 0.9, 0.9, 0.5, 1.4)];
  const enPantalla = (direccion: Vector3, aspecto: number) => {
    const { centro, distancia } = encuadrar(puntos, direccion, 30, aspecto, 0.9);
    const camara = new PerspectiveCamera(30, aspecto, 0.01, 100);
    camara.position.copy(centro).addScaledVector(direccion.clone().normalize(), distancia);
    camara.lookAt(centro);
    camara.updateMatrixWorld();
    const v = puntos.map((p) => p.clone().project(camara));
    const borde = (f: (p: Vector3) => number) => [Math.min(...v.map(f)), Math.max(...v.map(f))];
    return [borde((p) => p.x), borde((p) => p.y)];
  };

  for (const aspecto of [0.8, 1.33, 1.8]) {
    for (const d of [new Vector3(0, 0.1, 1), new Vector3(-0.7, 0.4, 1), new Vector3(1, 0.2, 0.1)]) {
      it(`centra y llena el margen (aspecto ${aspecto}, desde ${d.toArray()})`, () => {
        const bordes = enPantalla(d, aspecto);
        for (const [min, max] of bordes) {
          expect(max).toBeCloseTo(-min, 5);
          expect(max).toBeLessThanOrEqual(0.9 + 1e-6);
        }
        expect(Math.max(bordes[0][1], bordes[1][1])).toBeCloseTo(0.9, 5);
      });
    }
  }
});
