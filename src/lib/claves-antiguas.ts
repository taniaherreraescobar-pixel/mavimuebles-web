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
