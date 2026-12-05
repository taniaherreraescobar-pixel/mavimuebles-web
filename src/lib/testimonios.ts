import datos from '../data/testimonios.json';

/**
 * Testimonios reales, publicados con permiso del cliente.
 * Se agregan en src/data/testimonios.json. Ejemplo de una entrada:
 *
 *   { "nombre": "Carolina", "comuna": "Puente Alto",
 *     "texto": "Quedó tal como en el diseño y lo instalaron en el día.",
 *     "foto": "carolina-closet.jpg" }
 *
 * "foto" es opcional y va en src/assets/testimonios/ (sin caras ni datos personales).
 * Mientras la lista esté vacía, la sección de testimonios no aparece.
 */
export type Testimonio = { nombre: string; comuna: string; texto: string; foto?: string };

export const TESTIMONIOS = datos as Testimonio[];
export const hayTestimonios = TESTIMONIOS.length > 0;
