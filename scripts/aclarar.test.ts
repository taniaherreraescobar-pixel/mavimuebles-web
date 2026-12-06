import { describe, expect, it } from 'vitest';
import { aclarar, luminancias } from './aclarar.mjs';

/** Imagen RGB de prueba: cada píxel es [r, g, b]. */
const imagen = (pixeles: number[][]) => Uint8Array.from(pixeles.flat());

/** Una foto gris oscura con algo de negro y algo de blanco. */
function fotoOscura() {
  const pixeles: number[][] = [];
  for (let i = 0; i < 1000; i++) {
    const v = 50 + (i % 80); // 50 a 129: la mayoría, apagados
    pixeles.push([v, v, v]);
  }
  pixeles.push([0, 0, 0], [255, 255, 255]);
  return imagen(pixeles);
}

const mediana = (datos: Uint8Array) => {
  const y = [...luminancias(datos, 3)].sort((a, b) => a - b);
  return y[Math.floor(y.length / 2)];
};

describe('aclarar', () => {
  it('sube la luz de una foto oscura hacia el objetivo', () => {
    const entrada = fotoOscura();
    const salida = aclarar(entrada, 3, { objetivo: 0.56 });
    expect(mediana(salida)).toBeGreaterThan(mediana(entrada) + 25);
    expect(mediana(salida)).toBeLessThanOrEqual(Math.round(0.56 * 255) + 3);
  });

  it('a una foto normal igual le da un poco más de luz', () => {
    const pixeles: number[][] = [];
    for (let i = 0; i < 1000; i++) {
      const v = 60 + (i % 160); // 60 a 219, mediana cerca de 140
      pixeles.push([v, v, v]);
    }
    // Como en una foto real: unos pocos píxeles casi blancos (una lámpara, un reflejo).
    for (let i = 0; i < 15; i++) pixeles.push([250, 250, 250]);
    pixeles.push([0, 0, 0], [255, 255, 255]);
    const entrada = imagen(pixeles);
    const salida = aclarar(entrada, 3);
    expect(mediana(salida)).toBeGreaterThanOrEqual(mediana(entrada) + 12);
  });

  it('una foto que ya es muy clara casi no cambia y nunca se oscurece', () => {
    const pixeles: number[][] = [];
    for (let i = 0; i < 1000; i++) {
      const v = 150 + (i % 100); // 150 a 249, mediana cerca de 200
      pixeles.push([v, v, v]);
    }
    pixeles.push([0, 0, 0], [255, 255, 255]);
    const entrada = imagen(pixeles);
    const salida = aclarar(entrada, 3);
    expect(mediana(salida)).toBeGreaterThanOrEqual(mediana(entrada));
    expect(mediana(salida) - mediana(entrada)).toBeLessThanOrEqual(8);
  });

  it('el modo suave (fotos con LED) aclara menos que el normal', () => {
    const entrada = fotoOscura();
    const normal = aclarar(entrada, 3);
    const suave = aclarar(entrada, 3, { objetivo: 0.5, refuerzo: 0.95 });
    expect(mediana(suave)).toBeLessThan(mediana(normal));
    expect(mediana(suave)).toBeGreaterThan(mediana(entrada));
  });

  it('mantiene el color: un madera sigue siendo más rojo que azul', () => {
    const pixeles = [...Array.from({ length: 200 }, () => [70, 70, 70]), [120, 80, 50], [0, 0, 0], [255, 255, 255]];
    const salida = aclarar(imagen(pixeles), 3);
    const i = 200 * 3;
    const [r, g, b] = [salida[i], salida[i + 1], salida[i + 2]];
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    // Y sale más clara que antes.
    expect(r + g + b).toBeGreaterThan(120 + 80 + 50);
  });

  it('no estira de más una foto de noche: el aclarado tiene tope', () => {
    const pixeles = Array.from({ length: 500 }, (_, i) => [10 + (i % 30), 10 + (i % 30), 10 + (i % 30)]);
    const salida = aclarar(imagen(pixeles), 3);
    expect(mediana(salida)).toBeLessThan(160);
  });

  it('respeta el canal alfa si viene en la imagen', () => {
    const entrada = Uint8Array.from([60, 60, 60, 200, 90, 90, 90, 255]);
    const salida = aclarar(entrada, 4);
    expect(salida[3]).toBe(200);
    expect(salida[7]).toBe(255);
  });

  it('con objetivo en cero deja la foto como estaba', () => {
    const entrada = fotoOscura();
    expect(aclarar(entrada, 3, { objetivo: 0 })).toEqual(entrada);
  });
});
