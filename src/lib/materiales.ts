import cubiertas from '../data/materiales/cubiertas.json';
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

/** Cubierta elegida: primero la línea y después el diseño, que tiene que estar en esa línea. */
export type Cubierta = { linea: string; diseno: string };
export type LineaCubierta = { clave: string; nombre: string; material: 'fintop' | 'cuarzo'; disenos: string[] };
export type DisenoCubierta = {
  clave: string;
  nombre: string;
  /** Código de la carta Finsa; null en los cuarzos. */
  codigo: string | null;
  aspecto: 'madera' | 'piedra' | 'liso';
  /** Mármoles y travertinos: el 3D les dibuja vetas. */
  vetas: boolean;
  hex: string;
  /** De dónde sale el tono: la carta pública de Finsa, o "aproximado por el nombre" en los cuarzos. */
  fuente: string;
};

/** Las 4 líneas Fintop y el cuarzo, en el orden del diseño aprobado. */
export const LINEAS_CUBIERTA = cubiertas.lineas as LineaCubierta[];
export const DISENOS_CUBIERTA = cubiertas.disenos as DisenoCubierta[];
/** Fintop+ 38 mm postformado, con el diseño más parecido a la cubierta postformada que la web mostraba antes. */
export const CUBIERTA_POR_DEFECTO: Cubierta = cubiertas.porDefecto;

/** El diseño si está en la línea; si no (por ejemplo, al cambiar de línea), el primero de la línea. */
export function disenoValido(linea: string, diseno: string): string {
  const l = LINEAS_CUBIERTA.find((x) => x.clave === linea) ?? LINEAS_CUBIERTA[0];
  return l.disenos.includes(diseno) ? diseno : l.disenos[0];
}
