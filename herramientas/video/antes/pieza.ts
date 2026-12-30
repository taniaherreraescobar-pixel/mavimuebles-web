export type TipoPieza = 'casco' | 'puerta' | 'cajon' | 'repisa' | 'barra' | 'cubierta' | 'zocalo';

/**
 * Cómo se abre una pieza: `izq` o `der` es el lado de la bisagra mirando la puerta de frente,
 * `corre` es una hoja corredera y `tira` es un cajón.
 */
export type Apertura = 'izq' | 'der' | 'corre' | 'tira';

/**
 * Una pieza del mueble como una caja, en cm. El origen está abajo, a la izquierda y al frente:
 * x crece hacia la derecha, y hacia arriba y z hacia el fondo (el muro).
 * La escena 3D invierte z, porque en three.js el fondo queda en z negativo.
 */
export type Pieza = {
  id: string;
  tipo: TipoPieza;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  abre?: Apertura;
};

/** Espesor del fondo (trupán) de cascos y módulos. */
export const ESPESOR_FONDO = 0.3;

/** Separación entre puertas vecinas. */
export const LUZ_PUERTAS = 0.3;

/** Reparte un ancho en `n` puertas iguales, con una luz entre ellas. */
export function repartirPuertas(desde: number, ancho: number, n: number) {
  const w = (ancho - n * LUZ_PUERTAS) / n;
  return Array.from({ length: n }, (_, i) => ({
    x: desde + LUZ_PUERTAS / 2 + i * (w + LUZ_PUERTAS),
    w,
    abre: (n === 1 ? 'izq' : i % 2 === 0 ? 'izq' : 'der') as Apertura,
  }));
}

/** Cuerpos de 80 cm o más llevan 2 puertas batientes; los más angostos, 1. */
export const puertasPorAncho = (ancho: number) => (ancho >= 80 ? 2 : 1);
