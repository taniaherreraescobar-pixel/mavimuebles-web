import { Box3, type BufferGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { placa, placaConHueco } from './geometrias';

const caja = (g: BufferGeometry) => new Box3().setFromBufferAttribute(g.getAttribute('position') as never);
const tamano = (g: BufferGeometry) => caja(g).getSize(new Vector3());

describe('placa de melamina con el canto suavizado', () => {
  it('mide lo mismo que la pieza, en metros', () => {
    const t = tamano(placa(50, 70, 1.8));
    expect(t.x).toBeCloseTo(0.5);
    expect(t.y).toBeCloseTo(0.7);
    expect(t.z).toBeCloseTo(0.018);
  });

  it('todas las caras miran hacia afuera', () => {
    const g = placa(40, 30, 20);
    const p = g.getAttribute('position');
    const v = (i: number) => new Vector3().fromBufferAttribute(p as never, i);
    for (let i = 0; i < p.count; i += 3) {
      const [a, b, c] = [v(i), v(i + 1), v(i + 2)];
      const normal = b.clone().sub(a).cross(c.clone().sub(a));
      const centro = a.clone().add(b).add(c).divideScalar(3);
      expect(normal.dot(centro)).toBeGreaterThan(0);
    }
  });

  it('la textura va en metros: no se estira con el tamaño de la pieza', () => {
    const largoV = (h: number) => {
      const g = placa(50, h, 1.8);
      const [uv, n] = [g.getAttribute('uv'), g.getAttribute('normal')];
      const vs = Array.from({ length: uv.count }, (_, i) => i).filter((i) => n.getZ(i) === 1).map((i) => uv.getY(i));
      return Math.max(...vs) - Math.min(...vs);
    };
    expect(largoV(200) - largoV(100)).toBeCloseTo(1, 2);
  });

  it('en una pieza horizontal la veta corre a lo largo', () => {
    const g = placa(200, 3, 60, { veta: 'x' });
    const [uv, n] = [g.getAttribute('uv'), g.getAttribute('normal')];
    const arriba = Array.from({ length: uv.count }, (_, i) => i).filter((i) => n.getY(i) === 1);
    const v = arriba.map((i) => uv.getY(i));
    expect(Math.max(...v) - Math.min(...v)).toBeCloseTo(2, 1);
  });

  it('una pieza más delgada que el canto no se da vuelta', () => {
    const t = tamano(placa(50, 70, 0.3));
    expect(t.z).toBeCloseTo(0.003);
  });
});

describe('placa con un hueco (lavaplatos o tirador embutido)', () => {
  it('conserva la medida de afuera y deja el centro vacío', () => {
    const g = placaConHueco(100, 60, 3, { x: 50, y: 30, w: 40, h: 30 });
    const t = tamano(g);
    expect(t.x).toBeCloseTo(1);
    expect(t.y).toBeCloseTo(0.6);
    expect(t.z).toBeCloseTo(0.03);
    const p = g.getAttribute('position');
    // Ningún vértice cae dentro del hueco.
    for (let i = 0; i < p.count; i++) {
      expect(Math.abs(p.getX(i)) < 0.19 && Math.abs(p.getY(i)) < 0.14).toBe(false);
    }
  });
});

describe('el calado se corta en cualquier lugar de la placa', () => {
  /** Superficie de la cara de adelante, en cm². */
  const cara = (g: BufferGeometry) => {
    const n = g.getAttribute('normal');
    const p = g.getAttribute('position');
    let suma = 0;
    for (let i = 0; i < p.count; i += 3) {
      if (n.getZ(i) < 0.99) continue;
      const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(p, i + k));
      suma += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    return suma * 1e4;
  };

  it('también pegado al canto, como el tirador embutido de una puerta', () => {
    for (const x of [3.6, 12, 30, 47.5, 56.1]) {
      for (const [w, h] of [
        [3.6, 13.6],
        [13.6, 3.6],
      ]) {
        if (x - w / 2 < 1 || x + w / 2 > 58.7) continue;
        const area = cara(placaConHueco(59.7, 77, 1.8, { x, y: 61, w, h, radio: 0.6 }));
        expect(area / (59.7 * 77 - w * h)).toBeCloseTo(1, 1);
        expect(Math.abs(area - (59.7 * 77 - w * h))).toBeLessThan(40);
      }
    }
  });
});

