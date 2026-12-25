import { existsSync, readFileSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MODELOS_TIRADOR } from '../../../lib/materiales';
import { leerManilla } from './manillas';

const ruta = (clave: string) => new URL(`../../../../public/3d/manillas/${clave}.bin`, import.meta.url);
const leer = (clave: string) => {
  const b = readFileSync(ruta(clave));
  return leerManilla(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
};

describe('manillas modeladas en 3D Builds', () => {
  const visibles = MODELOS_TIRADOR.filter((m) => m.forma !== 'oculto');

  it('hay una para cada modelo del catálogo, salvo el tirador oculto', () => {
    expect(visibles.filter((m) => !existsSync(ruta(m.clave))).map((m) => m.clave)).toEqual([]);
  });

  it('todas vienen en metros, a lo largo de x y saliendo de la puerta', () => {
    for (const { clave, forma } of visibles) {
      const g = leer(clave);
      const caja = new Box3().setFromBufferAttribute(g.getAttribute('position') as never);
      const t = caja.getSize(new Vector3());
      expect(t.x, clave).toBeGreaterThan(0.025);
      expect(t.x, clave).toBeLessThan(0.25);
      expect(t.z, clave).toBeLessThan(0.045);
      if (forma !== 'gola' && forma !== 'embutido') expect(caja.min.z, clave).toBeCloseTo(0, 3);
      expect(g.index!.count % 3).toBe(0);
    }
  });

  it('las normales miden 1: si no, el metal se ve manchado', () => {
    const n = leer('barra-tubular').getAttribute('normal');
    for (let i = 0; i < n.count; i++) expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 1);
  });
});
