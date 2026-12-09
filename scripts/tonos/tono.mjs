// Herramientas para sacar el tono referencial de las cartas de color públicas (Masisa y Finsa).
// Se usan a mano desde scripts/tonos/*.mjs; el sitio solo lee los JSON que estos generan.
import sharp from 'sharp';

const hex2 = (n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');

/** Tono promedio del centro de una imagen: por defecto el 60 % central (el borde suele traer sombra o fondo). */
export async function tonoPromedio(imagen, centro = 0.6) {
  const base = sharp(imagen).flatten({ background: '#ffffff' });
  const { width, height } = await base.metadata();
  const margen = (1 - centro) / 2;
  const recorte = {
    left: Math.round(width * margen),
    top: Math.round(height * margen),
    width: Math.max(1, Math.round(width * centro)),
    height: Math.max(1, Math.round(height * centro)),
  };
  const { data, info } = await base.extract(recorte).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const suma = [0, 0, 0];
  for (let i = 0; i < data.length; i += info.channels) for (let c = 0; c < 3; c++) suma[c] += data[i + c];
  const n = data.length / info.channels;
  return `#${hex2(suma[0] / n)}${hex2(suma[1] / n)}${hex2(suma[2] / n)}`;
}

function aLab(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** Diferencia de color CIE76 (distancia en Lab). 0 = iguales; sobre 2,3 ya se nota. */
export function deltaE(a, b) {
  const [l1, a1, b1] = aLab(a);
  const [l2, a2, b2] = aLab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

const normalizar = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\bcoihue\b/g, 'coigue');

const ALIAS = { 'verde boreal': 'boreal' };

/** Texturas que Masisa agrega al final del nombre del color. */
const TEXTURAS = ['natural matt', 'poro natural', 'ultra mate', 'alto brillo', 'basic', 'softwood', 'naturale', 'texstone', 'soft', 'liso', 'nordico'];
const EXCLUIDAS = new Set(['ultra-mate', 'alto-brillo']);

function sinTextura(titulo) {
  const t = normalizar(titulo);
  for (const x of TEXTURAS) if (t.endsWith(` ${x}`)) return t.slice(0, -x.length - 1);
  return t;
}

/**
 * Tarjeta de la página de Masisa para un nombre de la lista de Tania. Primero el nombre exacto (sin la
 * textura), en el orden de la página; si no hay, uno que empiece con el nombre. Nunca ultra mate ni alto brillo.
 */
export function buscarTarjeta(nombre, tarjetas) {
  const n = ALIAS[normalizar(nombre)] ?? normalizar(nombre);
  const validas = tarjetas.filter((t) => !EXCLUIDAS.has(t.categoria));
  return (
    validas.find((t) => sinTextura(t.titulo) === n) ??
    validas.find((t) => normalizar(t.titulo).startsWith(`${n} `)) ??
    null
  );
}
