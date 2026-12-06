// Aclara una foto sin cambiarle el color.
//
// Trabaja sobre los píxeles crudos (RGB o RGBA, 8 bits) que entrega sharp:
//  1. Pone el blanco de la foto en blanco puro (las fotos de celular suelen
//     dejar la melamina blanca en gris). El estirón tiene tope, para no
//     inventar luz en fotos de noche.
//  2. Sube los medios tonos con una curva (gamma) que no quema los blancos:
//     siempre un poco (refuerzo) y más si quedan bajo el objetivo. Las fotos
//     que ya son muy claras no se tocan.
//  3. Aplica el cambio a la luminancia y escala el color en la misma
//     proporción, así la madera sigue siendo madera y el grafito, grafito.
// Nunca oscurece los medios tonos.

/** Tope del estirón de blancos: la foto puede ganar hasta 60 % de luz así. */
const MAX_ESTIRAR = 1.6;
/** Gamma mínima de la curva (0.5 ya es un aclarado fuerte). */
const GAMMA_MIN = 0.5;
/** El punto negro nunca sube de aquí, para no oscurecer sombras. */
const NEGRO_MAX = 16;
/** Tope de cuánto se intensifica el color en sombras (evita ruido de color). */
const COLOR_MAX = 2;
/** Sobre esta luminancia media la foto ya es muy clara y no se refuerza. */
const MEDIO_CLARO = 0.72;

/** Luminancia (0 a 255) de cada píxel. */
export function luminancias(datos, canales) {
  const n = Math.floor(datos.length / canales);
  const y = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += canales) {
    y[p] = 0.2126 * datos[i] + 0.7152 * datos[i + 1] + 0.0722 * datos[i + 2];
  }
  return y;
}

function percentil(histograma, total, fraccion) {
  const meta = Math.floor(total * fraccion);
  let acumulado = 0;
  for (let v = 0; v < 256; v++) {
    acumulado += histograma[v];
    if (acumulado > meta) return v;
  }
  return 255;
}

/**
 * @param {Uint8Array} datos píxeles crudos
 * @param {number} canales 3 (RGB) o 4 (RGBA)
 * @param {{ objetivo?: number, refuerzo?: number }} [opciones]
 *   objetivo: luminancia media buscada, de 0 a 1 (0.62 por defecto; 0 deja
 *   la foto igual). refuerzo: gamma mínima que se aplica siempre a una foto
 *   que no es muy clara (0.85 por defecto; 1 = sin refuerzo).
 * @returns {Uint8Array} píxeles nuevos, mismo formato
 */
export function aclarar(datos, canales, { objetivo = 0.62, refuerzo = 0.85 } = {}) {
  if (!objetivo) return Uint8Array.from(datos);

  const y = luminancias(datos, canales);
  const histograma = new Uint32Array(256);
  for (const v of y) histograma[Math.round(v)]++;

  const negro = Math.min(percentil(histograma, y.length, 0.005), NEGRO_MAX);
  let blanco = percentil(histograma, y.length, 0.99);
  blanco = Math.max(blanco, negro + 255 / MAX_ESTIRAR);

  const nivel = (v) => Math.min(1, Math.max(0, (v - negro) / (blanco - negro)));
  const medio = nivel(percentil(histograma, y.length, 0.5));
  let gamma = 1;
  if (medio > 0 && medio < MEDIO_CLARO) {
    const hastaObjetivo = medio < objetivo ? Math.log(objetivo) / Math.log(medio) : 1;
    gamma = Math.max(GAMMA_MIN, Math.min(hastaObjetivo, refuerzo));
  }

  // Curva de luminancia: 0..255 (en pasos de 1/4) → 0..255.
  const curva = new Float32Array(1021);
  for (let i = 0; i < curva.length; i++) curva[i] = 255 * nivel(i / 4) ** gamma;

  const salida = Uint8Array.from(datos);
  for (let p = 0, i = 0; p < y.length; p++, i += canales) {
    const antes = y[p];
    const ahora = curva[Math.round(antes * 4)];
    const k = antes > 0 ? Math.min(ahora / antes, COLOR_MAX) : 1;
    let tope = 1;
    for (let c = 0; c < 3; c++) {
      const d = (datos[i + c] - antes) * k;
      if (ahora + d > 255) tope = Math.min(tope, (255 - ahora) / d);
      if (ahora + d < 0) tope = Math.min(tope, ahora / -d);
    }
    for (let c = 0; c < 3; c++) {
      salida[i + c] = Math.min(255, Math.max(0, Math.round(ahora + (datos[i + c] - antes) * k * tope)));
    }
  }
  return salida;
}
