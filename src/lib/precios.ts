import precios from '../data/precios.json';
import type { Espacios } from './configurador/cocina';

/** Solo precios de venta y factores. Los costos internos no viven en este repo. */
export type OpcionesCloset = {
  anchoCm: number;
  altoCm: number;
  fondoCm: number;
  puertas: 'batientes' | 'correderas';
  cajones: number;
  color: string;
  espesor: 15 | 18;
  tirador: string;
};

export type OpcionesCocina = {
  forma: 'lineal' | 'L';
  muroACm: number;
  muroBCm: number;
  aereos: boolean;
  color: string;
  cubierta: string;
  tirador: string;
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

function factor(tabla: Record<string, number>, clave: string, que: string): number {
  const f = tabla[clave];
  if (typeof f !== 'number' || !Number.isFinite(f)) {
    console.warn(`[precios] ${que} "${clave}" no está en precios.json; se usa factor 1.`);
    return 1;
  }
  return f;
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
    factor(precios.colores, o.color, 'Color') *
    factor(precios.tiradores, o.tirador, 'Tirador');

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
    factor(precios.colores, o.color, 'Color') *
    factor(precios.cubiertas, o.cubierta, 'Cubierta') *
    factor(precios.tiradores, o.tirador, 'Tirador');

  return aRango(total, p.minimo, ajustes);
}
