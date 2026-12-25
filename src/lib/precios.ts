import precios from '../data/precios.json';
import type { Espacios } from './configurador/cocina';
import { LINEAS_CUBIERTA, melamina, type Cubierta, type Tirador } from './materiales';

/** Solo precios de venta y factores. Los costos internos no viven en este repo. */
export type OpcionesCloset = {
  anchoCm: number;
  altoCm: number;
  fondoCm: number;
  puertas: 'batientes' | 'correderas';
  cajones: number;
  /** Melamina de las puertas (clave de MELAMINAS). */
  color: string;
  /** Melamina del cuerpo (costados e interior), si es distinta de la de las puertas. */
  colorCuerpo?: string;
  espesor: 15 | 18;
  tirador: Tirador;
};

export type OpcionesCocina = {
  forma: 'lineal' | 'L';
  muroACm: number;
  muroBCm: number;
  aereos: boolean;
  /** Melamina de las puertas (clave de MELAMINAS). */
  color: string;
  /** Melamina de las puertas de los aéreos y del cuerpo, si son distintas. */
  colorAereos?: string;
  colorCuerpo?: string;
  cubierta: Cubierta;
  tirador: Tirador;
  /** Espacios libres para el refrigerador y la cocina de pie (no llevan muebles). */
  espacios?: Espacios;
};

export type Rango = { min: number; max: number; ajustes: string[] };

export const LIMITES = {
  closet: { ancho: [60, 300], alto: [200, 260], fondo: [55, 60], cajones: [0, 6] },
  cocina: { muro: [120, 450] },
} as const;

/** Lleva un valor al rango permitido. Si no es un número o se sale, avisa. */
export function ajustar(
  valor: unknown,
  [minimo, maximo]: readonly [number, number],
  nombre: string,
  ajustes: string[],
  unidad = ' cm',
): number {
  const n = typeof valor === 'number' ? valor : Number.NaN;
  let final = n;
  if (!Number.isFinite(n) || n < minimo) final = minimo;
  else if (n > maximo) final = maximo;
  if (final !== n) ajustes.push(`${nombre} ajustado a ${final}${unidad}`);
  return final;
}

function aviso(que: string, clave: string): 1 {
  console.warn(`[precios] ${que} "${clave}" no existe; se usa factor 1.`);
  return 1;
}

/** Recargo de la melamina: el Blanco tiene el suyo y las demás, el de su familia (unicolor, madera o diseño). */
export function factorMelamina(clave: string): number {
  if (clave === 'blanco') return precios.melaminas.blanco;
  const m = melamina(clave);
  return m ? precios.melaminas[m.familia] : aviso('Melamina', clave);
}

/**
 * Recargo de los colores del mueble. Con más de un color se promedia: primero las puertas de abajo con las de
 * los aéreos, y después las puertas con el cuerpo. Con un solo color es el recargo de ese color.
 */
export function factorColores({ color, colorAereos, colorCuerpo }: { color: string; colorAereos?: string; colorCuerpo?: string }): number {
  let puertas = factorMelamina(color);
  if (colorAereos) puertas = (puertas + factorMelamina(colorAereos)) / 2;
  return colorCuerpo ? (puertas + factorMelamina(colorCuerpo)) / 2 : puertas;
}

/** Recargo de la cubierta según su material: las 4 líneas Fintop cuestan lo mismo; el cuarzo, más. */
export function factorCubierta(c: Cubierta): number {
  const linea = LINEAS_CUBIERTA.find((l) => l.clave === c.linea);
  return linea ? precios.cubiertas[linea.material] : aviso('Línea de cubierta', c.linea);
}

/** Recargo del tirador: por ahora todos cuestan lo mismo (porModelo queda para cuando Tania dé precios por modelo). */
export function factorTirador(t: Tirador): number {
  const porModelo: Record<string, number> = precios.tiradores.porModelo;
  return Object.hasOwn(porModelo, t.modelo) ? porModelo[t.modelo] : precios.tiradores.porDefecto;
}

function aRango(total: number, minimo: number, ajustes: string[]): Rango {
  const { bajo, alto, redondeo } = precios.rango;
  const redondear = (v: number) => Math.round(v / redondeo) * redondeo;
  const min = Math.max(redondear(total * bajo), minimo);
  const max = Math.max(redondear(total * alto), min);
  return { min, max, ajustes };
}

export function cotizarCloset(o: OpcionesCloset): Rango {
  const p = precios.closet;
  const ajustes: string[] = [];
  const ancho = ajustar(o.anchoCm, LIMITES.closet.ancho, 'ancho', ajustes);
  const alto = ajustar(o.altoCm, LIMITES.closet.alto, 'alto', ajustes);
  ajustar(o.fondoCm, LIMITES.closet.fondo, 'fondo', ajustes);
  const cajones = Math.round(ajustar(o.cajones, LIMITES.closet.cajones, 'número de cajones', ajustes, ''));

  const pasosAlto = Math.ceil(Math.max(0, alto - p.altoBaseCm) / 10);
  let mueble = p.porMetroAncho * (ancho / 100) * (1 + pasosAlto * p.recargoCada10cmSobreBase);
  if (o.puertas === 'correderas') mueble *= 1 + p.correderas;
  if (o.espesor === 18) mueble *= 1 + p.espesor18;
  const total =
    (mueble + cajones * p.porCajon) *
    factorColores(o) *
    factorTirador(o.tirador);

  return aRango(total, p.minimo, ajustes);
}

/**
 * `huecosCm`: centímetros del muro que quedan libres para el refrigerador y la cocina de pie.
 * Ahí no van muebles, así que no se cobran (los calcula `cotizar` en consulta.ts).
 */
export function cotizarCocina(o: OpcionesCocina, huecosCm = 0): Rango {
  const p = precios.cocina;
  const ajustes: string[] = [];
  const enL = o.forma === 'L';
  const muroA = ajustar(o.muroACm, LIMITES.cocina.muro, 'muro A', ajustes);
  const muroB = enL ? ajustar(o.muroBCm, LIMITES.cocina.muro, 'muro B', ajustes) : 0;

  const metros = Math.max(0, muroA + muroB - huecosCm) / 100;
  const porMetro = p.bajoPorMetro + (o.aereos ? p.aereoPorMetro : 0);
  const total =
    (porMetro * metros + (enL ? p.esquinaL : 0)) *
    factorColores(o.aereos ? o : { ...o, colorAereos: undefined }) *
    factorCubierta(o.cubierta) *
    factorTirador(o.tirador);

  return aRango(total, p.minimo, ajustes);
}
