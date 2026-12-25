/**
 * Medición: eventos que interesan al negocio y el origen de cada visita.
 * Los eventos van a Vercel Web Analytics y, si está configurado, al píxel de Meta.
 * Nunca llevan datos personales: solo el mueble o desde dónde se hizo clic.
 */
import { track } from '@vercel/analytics';
import { origenDesdeUrl } from './consulta';

export type NombreEvento = 'clic_whatsapp' | 'configurador_usado' | 'render_visto' | 'consulta_enviada';
export const EVENTOS: readonly NombreEvento[] = ['clic_whatsapp', 'configurador_usado', 'render_visto', 'consulta_enviada'];

type Datos = Record<string, string>;
export type Destinos = {
  vercel?: (nombre: string, datos: Datos) => void;
  meta?: (...args: unknown[]) => void;
};

/** Evento estándar de Meta que corresponde, para que la publicidad optimice por contactos. */
const ESTANDAR_META: Record<NombreEvento, string | null> = {
  clic_whatsapp: 'Contact',
  configurador_usado: null,
  render_visto: null,
  consulta_enviada: 'Lead',
};

function destinosDelNavegador(): Destinos {
  const w = window as unknown as { fbq?: (...args: unknown[]) => void };
  return { vercel: (nombre, datos) => track(nombre, datos), meta: w.fbq };
}

export function evento(nombre: NombreEvento, datos: Datos = {}, destinos: Destinos = destinosDelNavegador()) {
  try {
    destinos.vercel?.(nombre, datos);
  } catch {
    // Un bloqueador de anuncios no debe romper la página.
  }
  try {
    if (!destinos.meta) return;
    destinos.meta('trackCustom', nombre, datos);
    const estandar = ESTANDAR_META[nombre];
    if (estandar) destinos.meta('track', estandar, datos);
  } catch {
    // Ídem.
  }
}

const CLAVE_ORIGEN = 'mv-origen';
type Almacen = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * Guarda de dónde llegó la visita (utm_source) para toda la sesión: así la consulta enviada
 * desde otra página igual dice si vino de Instagram, Marketplace o publicidad.
 */
export function guardarOrigen(url: URL, almacen: Almacen) {
  try {
    const nuevo = origenDesdeUrl(url);
    const guardado = almacen.getItem(CLAVE_ORIGEN);
    if (!guardado || (guardado === 'directo' && nuevo !== 'directo')) almacen.setItem(CLAVE_ORIGEN, nuevo);
  } catch {
    // Almacenamiento bloqueado: la consulta usa la URL actual.
  }
}

/** Un solo escucha para todos los enlaces con data-evento (botones de WhatsApp). */
export function enlazarEventos(documento: Document) {
  documento.addEventListener('click', (e) => {
    const el = (e.target as Element | null)?.closest<HTMLElement>('[data-evento]');
    const nombre = el?.dataset.evento as NombreEvento | undefined;
    if (!el || !nombre || !EVENTOS.includes(nombre)) return;
    evento(nombre, { origen: el.dataset.origen ?? '' });
  });
}
