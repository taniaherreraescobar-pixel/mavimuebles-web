import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { distanciaPara } from './encuadre';

describe('encuadre del mueble', () => {
  it('desde cualquier lado y en cualquier pantalla, el mueble cabe completo y ocupa el margen pedido', () => {
    const tamanos = [new Vector3(2, 2.4, 0.6), new Vector3(4.5, 2.2, 0.6), new Vector3(3, 2.2, 3)];
    const direcciones = [new Vector3(0.5, 0.12, 1), new Vector3(0, 0.05, 1), new Vector3(1, 0.1, 0.02), new Vector3(0.01, 1, 0.3)];
    for (const t of tamanos) {
      for (const d of direcciones) {
        for (const aspecto of [390 / 287, 700 / 640, 0.8]) {
          const camara = new PerspectiveCamera(32, aspecto, 0.05, 60);
          camara.position.copy(d).normalize().multiplyScalar(distanciaPara(t, d, 32, aspecto, 0.86));
          camara.lookAt(0, 0, 0);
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
