import type { Arriba, TipoModulo, TipoMueble } from '../../lib/disenador/catalogo';

/** El mismo módulo se dibuja distinto según el mueble: una cajonera de cocina no es la de un escritorio. */
export const GRUPO: Record<TipoMueble, string> = {
  'cocina-lineal': 'cocina',
  'cocina-l': 'cocina',
  'cocina-u': 'cocina',
  'cocina-paralela': 'cocina',
  'cocina-peninsula': 'cocina',
  'cocina-isla': 'cocina',
  'torre-despensa': 'cocina',
  closet: 'ropa',
  'walk-in': 'ropa',
  escritorio: 'escritorio',
  'mueble-tv': 'bajo',
  recibidor: 'bajo',
  repisas: 'repisas',
};

/** Dibujos hechos con el mismo visor 3D (herramientas/renders). */
const ruta = (nombre: string) => `/img/disenador/${nombre}.webp`;
export const imagenModelo = (modelo: string) => ruta(`modelo-${modelo}`);
export const imagenArriba = (mueble: TipoMueble, a: Arriba) => ruta(`arriba-${GRUPO[mueble]}-${a}`);
/** El espacio libre no tiene dibujo: la tarjeta muestra un hueco. */
export const imagenModulo = (mueble: TipoMueble, t: TipoModulo) => (t === 'libre' ? null : ruta(`modulo-${GRUPO[mueble]}-${t}`));
