import { melamina } from '../lib/materiales';

/**
 * Los 8 colores de melamina que se muestran en la web y en el configurador:
 * melaminas reales de la lista de Tania. Las claves son las de precios.json.
 * Los tonos son aproximados para la pantalla: el color real se elige con el muestrario.
 */
const CLAVES = ['blanco', 'lino', 'aluminio', 'pacifico', 'gris-grafito', 'negro', 'olmo-alpino', 'nogal-amazonico'];

export const COLORES: { clave: string; nombre: string; hex: string }[] = CLAVES.map((clave) => {
  const m = melamina(clave);
  if (!m?.hex) throw new Error(`Color sin melamina o sin tono: ${clave}`);
  return { clave, nombre: m.nombre, hex: m.hex };
});
