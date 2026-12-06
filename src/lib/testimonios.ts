import datos from '../data/testimonios.json';

/** Por dónde llegó la opinión. */
export type Canal = 'whatsapp' | 'instagram' | 'comentario-instagram';

/**
 * Testimonios reales, publicados con permiso del cliente.
 * Se agregan en src/data/testimonios.json. Ejemplo de una entrada:
 *
 *   { "texto": "Quedó tal como en el diseño.", "canal": "whatsapp",
 *     "nombre": "Carolina Pérez", "comuna": "Puente Alto", "foto": "carolina-closet.jpg" }
 *
 * Regla de Tania: el nombre se publica solo si es nombre y apellido; si no, va
 * sin nombre y se dice por dónde llegó la opinión. "comuna" y "foto" son
 * opcionales; la foto va en src/assets/testimonios/ (sin caras ni datos personales).
 * Mientras la lista esté vacía, la sección de testimonios no aparece.
 */
export type Testimonio = { texto: string; canal?: Canal; nombre?: string; comuna?: string; foto?: string };

export const TESTIMONIOS = datos as Testimonio[];
export const hayTestimonios = TESTIMONIOS.length > 0;

const SIN_NOMBRE: Record<Canal, string> = {
  whatsapp: 'Cliente por WhatsApp',
  instagram: 'Cliente por Instagram',
  'comentario-instagram': 'Comentario en Instagram',
};

/** Quién lo dice: nombre (y comuna) si los hay; si no, por dónde llegó. */
export function firma(t: Testimonio): string {
  if (t.nombre) return t.comuna ? `${t.nombre}, ${t.comuna}` : t.nombre;
  return t.canal ? SIN_NOMBRE[t.canal] : 'Cliente de MaviMuebles';
}

/** Texto alternativo de la foto del trabajo de un testimonio. */
export function altFotoTestimonio(t: Testimonio): string {
  if (!t.nombre) return 'Trabajo de un cliente de MaviMuebles';
  return t.comuna ? `Trabajo de ${t.nombre} en ${t.comuna}` : `Trabajo de ${t.nombre}`;
}
