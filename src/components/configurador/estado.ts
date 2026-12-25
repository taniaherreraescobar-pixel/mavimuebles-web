import { cotizar, formatoPesos } from '../../lib/consulta';
import { CUBIERTA_POR_DEFECTO, TIRADOR_POR_DEFECTO } from '../../lib/materiales';
import type { Espacios } from '../../lib/configurador/cocina';
import type { OpcionesCloset, OpcionesCocina, Rango } from '../../lib/precios';

export type Mueble = 'closet' | 'cocina';
export type Vista = 'frente' | 'lateral' | 'aerea' | 'manilla';

export type Estado = {
  mueble: Mueble;
  closet: OpcionesCloset;
  cocina: OpcionesCocina;
  espacios: Required<Espacios>;
};

export const ESTADO_INICIAL: Estado = {
  mueble: 'closet',
  closet: {
    anchoCm: 200,
    altoCm: 240,
    fondoCm: 60,
    puertas: 'batientes',
    cajones: 2,
    color: 'blanco',
    espesor: 15,
    tirador: { ...TIRADOR_POR_DEFECTO },
  },
  cocina: {
    forma: 'lineal',
    muroACm: 300,
    muroBCm: 200,
    aereos: true,
    color: 'blanco',
    cubierta: { ...CUBIERTA_POR_DEFECTO },
    tirador: { ...TIRADOR_POR_DEFECTO },
  },
  espacios: { refrigerador: true, cocina: true },
};

/** Lleva una medida escrita a mano al rango permitido, a medio centímetro, y explica el ajuste. */
export function ajustarMedida(
  nombre: string,
  pedido: number,
  [min, max]: readonly [number, number],
): { valor: number; aviso: string | null } {
  if (!Number.isFinite(pedido) || pedido < min) {
    return { valor: min, aviso: `${nombre} ajustado a ${min} cm: es la medida mínima.` };
  }
  if (pedido > max) return { valor: max, aviso: `${nombre} ajustado a ${max} cm: es la medida máxima.` };
  return { valor: Math.round(pedido * 2) / 2, aviso: null };
}

/** Las opciones del mueble elegido; la cocina lleva sus espacios para el refrigerador y la cocina. */
export const opcionesDe = (e: Estado): OpcionesCloset | OpcionesCocina =>
  e.mueble === 'closet' ? e.closet : { ...e.cocina, espacios: { ...e.espacios } };

export const rangoDe = (e: Estado): Rango => cotizar(e.mueble, opcionesDe(e));

export const textoRango = (r: Rango) => `${formatoPesos(r.min)} – ${formatoPesos(r.max)}`;

/** Lo que se manda a /api/consulta y al mensaje de WhatsApp (se valida con validarConsulta). */
export function datosConsulta(
  e: Estado,
  persona: { nombre: string; comuna: string; telefono: string },
  meta: { codigo: string; fecha: string; origen: string },
) {
  return {
    ...meta,
    ...persona,
    mueble: e.mueble,
    opciones: opcionesDe(e),
    rango: rangoDe(e),
  };
}
