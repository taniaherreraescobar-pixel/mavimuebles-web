import { formatoPesos } from '../../lib/consulta';
import type { Espacios } from '../../lib/configurador/cocina';
import { cotizarCloset, cotizarCocina, type OpcionesCloset, type OpcionesCocina, type Rango } from '../../lib/precios';

export type Mueble = 'closet' | 'cocina';
export type Vista = 'frente' | 'lateral' | 'aerea';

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
  },
  cocina: {
    forma: 'lineal',
    muroACm: 300,
    muroBCm: 200,
    aereos: true,
    color: 'blanco',
    cubierta: 'postformada',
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

export const rangoDe = (e: Estado): Rango =>
  e.mueble === 'closet' ? cotizarCloset(e.closet) : cotizarCocina(e.cocina);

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
    opciones: e.mueble === 'closet' ? e.closet : e.cocina,
    rango: rangoDe(e),
  };
}
