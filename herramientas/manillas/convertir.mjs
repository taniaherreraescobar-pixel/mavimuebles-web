/**
 * Convierte las manillas modeladas en 3D Builds (STL en mm) al formato liviano que baja el diseñador.
 *
 *   node herramientas/manillas/convertir.mjs <carpeta con los .stl> [carpeta de salida]
 *
 * Marco de cada STL: x a lo largo de la manilla, z = 0 en la cara de la puerta y z hacia afuera.
 * Salida, un .bin por modelo: [vértices u32][triángulos u32][posiciones i16 × 3, en centésimas de mm]
 * [normales i8 × 3][relleno hasta múltiplo de 2][índices u16 × 3]. Lo lee visor/manillas.ts.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const [entrada, salida = new URL('../../public/3d/manillas/', import.meta.url).pathname] = process.argv.slice(2);
if (!entrada) throw new Error('Falta la carpeta con los STL');
mkdirSync(salida, { recursive: true });
/** Dos caras que se doblan más que esto quedan con un canto marcado; si no, se ven curvas. */
const COS_CANTO = Math.cos((38 * Math.PI) / 180);

function leerSTL(ruta) {
  const b = readFileSync(ruta);
  const n = b.readUInt32LE(80);
  if (b.length !== 84 + n * 50) throw new Error(`${ruta} no es un STL binario`);
  return Array.from({ length: n }, (_, t) =>
    [0, 1, 2].map((k) => [0, 1, 2].map((e) => b.readFloatLE(84 + t * 50 + 12 + k * 12 + e * 4))),
  );
}

const resta = (a, b) => a.map((x, k) => x - b[k]);
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const largo = (a) => Math.hypot(...a);
const unidad = (a) => a.map((x) => x / (largo(a) || 1));

for (const archivo of readdirSync(entrada).filter((f) => f.endsWith('.stl'))) {
  const clave = basename(archivo, '.stl');
  const tris = leerSTL(join(entrada, archivo))
    .map((t) => ({ t: t.map((v) => v.map((x) => Math.round(x * 100))) }))
    .map(({ t }) => ({ t, n: cruz(resta(t[1], t[0]), resta(t[2], t[0])) }))
    .filter(({ n }) => largo(n) > 0);

  const porPunto = new Map();
  tris.forEach(({ t }, i) => t.forEach((v) => porPunto.set(v.join(), [...(porPunto.get(v.join()) ?? []), i])));

  const vertices = new Map();
  const pos = [];
  const nor = [];
  const indices = [];
  for (const { t, n } of tris) {
    const nu = unidad(n);
    for (const v of t) {
      // Normal suave: promedio (por área) de las caras vecinas que casi no se doblan.
      const suma = [0, 0, 0];
      for (const i of porPunto.get(v.join())) if (punto(nu, unidad(tris[i].n)) >= COS_CANTO) tris[i].n.forEach((x, k) => (suma[k] += x));
      const normal = unidad(suma).map((x) => Math.round(x * 127));
      const id = `${v.join()}|${normal.join()}`;
      if (!vertices.has(id)) {
        vertices.set(id, vertices.size);
        pos.push(...v);
        nor.push(...normal);
      }
      indices.push(vertices.get(id));
    }
  }
  const nv = vertices.size;
  if (nv > 65535) throw new Error(`${clave}: demasiados vértices (${nv})`);
  const finNormales = 8 + nv * 6 + nv * 3;
  const inicioIndices = finNormales + (finNormales % 2);
  const b = Buffer.alloc(inicioIndices + indices.length * 2);
  b.writeUInt32LE(nv, 0);
  b.writeUInt32LE(indices.length / 3, 4);
  pos.forEach((x, i) => b.writeInt16LE(x, 8 + i * 2));
  nor.forEach((x, i) => b.writeInt8(x, 8 + nv * 6 + i));
  indices.forEach((x, i) => b.writeUInt16LE(x, inicioIndices + i * 2));
  writeFileSync(join(salida, `${clave}.bin`), b);
  console.log(`${clave}: ${nv} vértices, ${indices.length / 3} triángulos, ${(b.length / 1024).toFixed(1)} KB`);
}
