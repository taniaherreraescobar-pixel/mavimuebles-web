// Genera src/data/materiales/cubiertas.json: las 4 líneas Fintop y el cuarzo, con el tono referencial de cada diseño.
// Fintop: el tono sale de la carta de color pública de Finsa (PDF); se guarda solo el tono, nunca la imagen.
// Cuarzo: no hay carta pública conocida, así que el tono se aproxima por el nombre (tabla de abajo).
// Uso: node scripts/tonos/fintop.mjs <carpeta-de-descargas>
// Necesita pdftotext y pdftoppm (poppler).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { deltaE, tonoPromedio } from './tono.mjs';

const CARTA = 'https://www.finsa.com/documents/d/guest/carta_de_color_fintop-pdf';
const PPP = 100; // resolución del render (puntos por pulgada)

/** Líneas y diseños de la sección 9 del diseño aprobado, en su orden; `pagina` es la de la carta de Finsa. */
const LINEAS = [
  { clave: 'fintop-plus-38', nombre: 'Fintop+ 38 mm postformado', pagina: 6,
    disenos: ['Hickory Frida', 'Haya Colmar', 'Roble Amazona', 'Nogal Valentina', 'Mármol Blanco', 'Creta Marfil', 'Cemento', 'Mármol Hades'] },
  { clave: 'fintop-plus-30', nombre: 'Fintop+ 30 mm postformado', pagina: 7,
    disenos: ['Blanco Super', 'Merino', 'Haya Colmar', 'Serenade Alba', 'Roble Aurora', 'Roble Hércules', 'Roble Hera', 'Noce Panarea',
      'Wild Wood', 'Mármol Blanco', 'Creamy Travertino', 'Luna Nueva', 'Cemento', 'Creta Basalto', 'Mármol Hades', 'Granito Gala',
      'Granito Labrador', 'Negro Trento'] },
  { clave: 'fintop-sq-38', nombre: 'Fintop SQ 38 mm canto recto', pagina: 5,
    disenos: ['Merino', 'Hickory Varo', 'Navia Natural', 'Navia Brown', 'Mármol Kerala', 'Pietra Alba', 'Gravity Hueso', 'Gravity Niebla'] },
  { clave: 'fintop-xtrim-13', nombre: 'Fintop Xtrim 13 mm', pagina: 4,
    disenos: ['Lecer', 'Serenade Alba', 'Roble Amazona', 'Noce Panarea', 'Mármol Blanco', 'Mármol Kerala', 'Creamy Travertino',
      'Mármol Hades', 'Creta Marfil', 'Pietra Alba', 'Atacama Cemento', 'Atacama Terra'] },
];

/** Aspecto de cada diseño Fintop, asignado mirando la hoja de contacto de las muestras (vetas: mármoles y travertinos). */
const ASPECTO = {
  madera: ['Hickory Frida', 'Haya Colmar', 'Roble Amazona', 'Nogal Valentina', 'Serenade Alba', 'Roble Aurora', 'Roble Hércules',
    'Roble Hera', 'Noce Panarea', 'Wild Wood', 'Hickory Varo', 'Navia Natural', 'Navia Brown', 'Lecer'],
  liso: ['Blanco Super', 'Merino'],
  // El resto es piedra.
};
const CON_VETAS = ['Mármol Blanco', 'Mármol Hades', 'Mármol Kerala', 'Creamy Travertino'];

/** Cuarzos de Tania: tono aproximado por el nombre (plan, tarea 3, paso 4). [nombre, hex, vetas] */
const CUARZOS = [
  ['Blanco Absoluto', '#f3f3f1', false], ['Blanco Perla', '#eeebe4', false], ['Blanco Galaxy', '#efeeec', false],
  ['Calacatta Soft', '#f1efea', true], ['Vennatto', '#ecebe7', true], ['Vennattino', '#efeeea', true], ['Carrara', '#e9e9e7', true],
  ['Blanco Zeus', '#eeeeec', false], ['Blanco Maple', '#ece7de', false], ['Gris Diamante', '#a9aaab', false],
  ['Dark Grey', '#5d6064', false], ['Pure Gray', '#b5b6b5', false], ['Cemento Spa', '#a4a19b', false], ['Concrete', '#9d9b97', false],
  ['Ash', '#8e8d8a', false], ['Snow Powder', '#f1f1ef', false], ['Black Galaxy', '#1f1f21', false], ['Negro Marquina', '#1e1e1f', true],
  ['Negro Stellar', '#232325', false], ['Black Mamba', '#222224', true], ['Onyx', '#2a2a2b', false],
  ['Green Apple Pulido', '#8dbd3f', false], ['Carmin Pulido', '#9b1c2a', false], ['Azul Diamante', '#2d4f8a', false],
  ['White Mamba', '#eeedea', true], ['Red Mamba', '#8c1d22', true],
];

/** Tono de la cubierta "postformada" que la web usaba antes: la cubierta por defecto es el diseño de Fintop+ 38 mm más parecido. */
const TONO_POSTFORMADA = '#d8d4cc';

const clave = (nombre) =>
  nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, '-');

const carpeta = process.argv[2];
if (!carpeta) throw new Error('Uso: node scripts/tonos/fintop.mjs <carpeta-de-descargas>');
mkdirSync(join(carpeta, 'muestras'), { recursive: true });
const pdf = join(carpeta, 'fintop.pdf');
if (!existsSync(pdf)) execFileSync('curl', ['-sfL', '-m', '60', '-o', pdf, CARTA]);

// Etiquetas "código Nombre" con su posición (en puntos), por página.
execFileSync('pdftotext', ['-bbox-layout', pdf, join(carpeta, 'bbox.html')]);
const paginas = readFileSync(join(carpeta, 'bbox.html'), 'utf8').split('<page ').slice(1);
const etiquetas = paginas.map((p) =>
  [...p.matchAll(/<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="[\d.]+" yMax="[\d.]+">([\s\S]*?)<\/line>/g)]
    .map(([, x, y, contenido]) => ({ x: Number(x), y: Number(y), palabras: [...contenido.matchAll(/>([^<]+)<\/word>/g)].map((m) => m[1]) }))
    .filter((l) => l.palabras.length > 1 && /^\d{1,3}[A-Z]{0,3}$/.test(l.palabras[0]) && l.palabras[1] !== 'mm')
    .map((l) => ({ x: l.x, y: l.y, codigo: l.palabras[0], nombre: l.palabras.slice(1).join(' ') })),
);

// Paso entre columnas y entre filas de una página: la menor distancia entre posiciones distintas
// (las etiquetas de una misma fila o columna se mueven 1 o 2 puntos, así que se ignoran las diferencias chicas).
const paso = (valores) => {
  const v = [...valores].sort((a, b) => a - b);
  return Math.min(...v.slice(1).map((n, i) => n - v[i]).filter((d) => d > 20));
};

const fintop = new Map(); // nombre → diseño
for (const linea of LINEAS) {
  const enPagina = etiquetas[linea.pagina - 1];
  const nombres = enPagina.map((e) => e.nombre);
  if (JSON.stringify(nombres) !== JSON.stringify(linea.disenos))
    throw new Error(`${linea.nombre}: la página ${linea.pagina} de la carta no trae los diseños esperados: ${nombres.join(', ')}`);
  const pasoX = paso(enPagina.map((e) => e.x));
  const pasoY = paso(enPagina.map((e) => e.y));
  const base = join(carpeta, `pagina-${linea.pagina}`);
  if (!existsSync(`${base}.png`))
    execFileSync('pdftoppm', ['-r', String(PPP), '-f', String(linea.pagina), '-l', String(linea.pagina), '-png', '-singlefile', pdf, base]);
  const escala = PPP / 72;
  for (const e of enPagina) {
    if (fintop.has(e.nombre)) continue;
    // La muestra es el rectángulo sobre la etiqueta, del ancho de su columna.
    const caja = {
      left: Math.round(e.x * escala),
      top: Math.round((e.y - pasoY * 0.62) * escala),
      width: Math.round(pasoX * 0.9 * escala),
      height: Math.round((pasoY * 0.62 - 6) * escala),
    };
    const muestra = await sharp(`${base}.png`).extract(caja).png().toBuffer();
    writeFileSync(join(carpeta, 'muestras', `${clave(e.nombre)}.png`), muestra);
    const aspecto = ASPECTO.madera.includes(e.nombre) ? 'madera' : ASPECTO.liso.includes(e.nombre) ? 'liso' : 'piedra';
    fintop.set(e.nombre, {
      clave: clave(e.nombre), nombre: e.nombre, codigo: e.codigo, aspecto, vetas: CON_VETAS.includes(e.nombre),
      hex: await tonoPromedio(muestra, 0.5), fuente: CARTA,
    });
  }
}

const cuarzos = CUARZOS.map(([nombre, hex, vetas]) => ({
  clave: clave(nombre), nombre, codigo: null, aspecto: 'piedra', vetas, hex, fuente: 'aproximado por el nombre',
}));
const lineas = [
  ...LINEAS.map(({ clave: c, nombre, disenos }) => ({ clave: c, nombre, material: 'fintop', disenos: disenos.map(clave) })),
  { clave: 'cuarzo', nombre: 'Cuarzo', material: 'cuarzo', disenos: cuarzos.map((d) => d.clave) },
];
const disenos = [...fintop.values(), ...cuarzos];
const [porDefecto] = LINEAS[0].disenos
  .map((n) => fintop.get(n))
  .sort((a, b) => deltaE(a.hex, TONO_POSTFORMADA) - deltaE(b.hex, TONO_POSTFORMADA));

for (const d of fintop.values()) console.log(`${d.codigo.padEnd(5)} ${d.nombre.padEnd(18)} ${d.hex}  ${d.aspecto}${d.vetas ? ' con vetas' : ''}`);
console.log(`\nPor defecto: ${porDefecto.nombre} (ΔE ${deltaE(porDefecto.hex, TONO_POSTFORMADA).toFixed(1)} con la postformada de antes)`);

const destino = new URL('../../src/data/materiales/cubiertas.json', import.meta.url);
const salida = { porDefecto: { linea: LINEAS[0].clave, diseno: porDefecto.clave }, lineas, disenos };
writeFileSync(destino, `${JSON.stringify(salida, null, 2)}\n`);
console.log(`${lineas.length} líneas, ${fintop.size} diseños Fintop y ${cuarzos.length} cuarzos.`);
