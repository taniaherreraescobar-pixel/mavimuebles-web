import {
  ACABADOS_TIRADOR,
  CUBIERTA_POR_DEFECTO,
  DISENOS_CUBIERTA,
  disenoValido,
  LINEAS_CUBIERTA,
  MODELOS_TIRADOR,
  type Cubierta,
  type Tirador,
} from './materiales';

/**
 * Claves de opciones que la web usó antes y ya no existen. Una consulta o un enlace
 * antiguo que todavía las traiga se traduce a la opción que las reemplazó.
 */

/** 9 dic 2026: los 4 colores que no eran reales pasan al más parecido de la lista de Tania; Grafito se llama Gris Grafito. */
export const COLORES_ANTIGUOS: Record<string, string> = {
  'gris-humo': 'aluminio',
  cemento: 'pacifico',
  grafito: 'gris-grafito',
  'roble-claro': 'olmo-alpino',
  nogal: 'nogal-amazonico',
};

/** La clave de color vigente: la nueva si la clave es antigua, o la misma. */
export function colorActual(clave: string): string {
  return Object.hasOwn(COLORES_ANTIGUOS, clave) ? COLORES_ANTIGUOS[clave] : clave;
}

const esTexto = (v: unknown): v is string => typeof v === 'string';

/** Los 3 tiradores de antes. "Sin tirador" pasa a Tirador oculto, que sí está en la lista de Tania. */
const TIRADORES_ANTIGUOS: Record<string, Tirador> = {
  'barra-acero': { modelo: 'barra-tubular', acabado: 'acero-inoxidable' },
  'barra-negra': { modelo: 'barra-tubular', acabado: 'negro-mate' },
  'sin-tirador': { modelo: 'tirador-oculto', acabado: 'negro-mate' },
};

/** El tirador vigente: traduce un texto de antes o acepta { modelo, acabado } si ambos existen; si no, null. */
export function tiradorActual(v: unknown): Tirador | null {
  if (esTexto(v)) return Object.hasOwn(TIRADORES_ANTIGUOS, v) ? { ...TIRADORES_ANTIGUOS[v] } : null;
  if (!v || typeof v !== 'object') return null;
  const { modelo, acabado } = v as Record<string, unknown>;
  if (!esTexto(modelo) || !MODELOS_TIRADOR.some((m) => m.clave === modelo)) return null;
  if (!esTexto(acabado) || !ACABADOS_TIRADOR.some((a) => a.clave === acabado)) return null;
  return { modelo, acabado };
}

/** La cubierta vigente: traduce un texto de antes o acepta { linea, diseno } si ambos existen; si no, null. */
export function cubiertaActual(v: unknown): Cubierta | null {
  if (v === 'postformada') return { ...CUBIERTA_POR_DEFECTO };
  if (v === 'cuarzo-referencial') return { linea: 'cuarzo', diseno: 'blanco-absoluto' };
  if (!v || typeof v !== 'object') return null;
  const { linea, diseno } = v as Record<string, unknown>;
  if (!esTexto(linea) || !LINEAS_CUBIERTA.some((l) => l.clave === linea)) return null;
  if (!esTexto(diseno) || !DISENOS_CUBIERTA.some((d) => d.clave === diseno)) return null;
  // Un diseño que existe pero no está en esa línea (por ejemplo, al cambiar de línea) pasa al primero de la línea.
  return { linea, diseno: disenoValido(linea, diseno) };
}
