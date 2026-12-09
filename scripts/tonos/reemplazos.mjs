// Elige, para cada color de la web que no es real, la melamina de la lista de Tania con el tono más parecido.
// Uso: node scripts/tonos/reemplazos.mjs
import { readFileSync } from 'node:fs';
import { deltaE } from './tono.mjs';

const melaminas = JSON.parse(readFileSync(new URL('../../src/data/materiales/melaminas.json', import.meta.url), 'utf8'));
const SE_QUEDAN = new Set(['blanco', 'lino', 'gris-grafito', 'negro']);
const VIEJOS = [
  ['gris-humo', '#b8babb', ['unicolor']],
  ['cemento', '#9b9993', ['unicolor', 'diseno']],
  ['roble-claro', '#c8a878', ['madera']],
  ['nogal', '#7a5537', ['madera']],
];

const usadas = new Set();
for (const [viejo, hex, familias] of VIEJOS) {
  const [mejor] = melaminas
    .filter((m) => m.hex && familias.includes(m.familia) && !SE_QUEDAN.has(m.clave) && !usadas.has(m.clave))
    .map((m) => ({ m, d: deltaE(hex, m.hex) }))
    .sort((a, b) => a.d - b.d);
  usadas.add(mejor.m.clave);
  console.log(`${viejo} → ${mejor.m.clave} (ΔE ${mejor.d.toFixed(1)})`);
}
