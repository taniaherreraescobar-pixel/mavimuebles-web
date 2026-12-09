import melaminas from '../data/materiales/melaminas.json';

/**
 * Catálogos de materiales reales de MaviMuebles (lista de Tania, 9 dic 2026). Los tonos son
 * referenciales: salen de las cartas públicas de Masisa y Finsa (scripts/tonos) y el color exacto
 * se elige con el muestrario.
 */
export type Familia = 'unicolor' | 'madera' | 'diseno';

export type Melamina = {
  clave: string;
  nombre: string;
  familia: Familia;
  /** null: Masisa no publica una muestra; en pantalla sale "tono por confirmar". */
  hex: string | null;
  fuente: string | null;
};

export const MELAMINAS = melaminas as Melamina[];

/** Tono que se usa en el 3D cuando una melamina no tiene muestra pública. */
export const TONO_NEUTRO = '#cfcac2';

export const melamina = (clave: string): Melamina | undefined => MELAMINAS.find((m) => m.clave === clave);

/** 'Ciprés Dorado' → 'cipres-dorado'. */
export function claveDe(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-');
}

/** Oscurece un color: multiplica cada canal por 1 − cuánto (sirve para la veta de las maderas en el 3D). */
export function oscurecer(hex: string, cuanto: number): string {
  const canal = (i: number) =>
    Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - cuanto))
      .toString(16)
      .padStart(2, '0');
  return `#${canal(1)}${canal(3)}${canal(5)}`;
}
