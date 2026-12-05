import type { OpcionesCloset, OpcionesCocina, Rango } from './precios';
import { AVISO_PRECIO } from './contacto';

export type Consulta = {
  codigo: string;
  fecha: string;
  origen: string;
  nombre: string;
  telefono: string;
  comuna: string;
  mueble: 'closet' | 'cocina';
  opciones: OpcionesCloset | OpcionesCocina;
  rango: Rango;
};

/** Deja un celular chileno como +569XXXXXXXX. Devuelve null si no lo es. */
export function normalizarTelefono(t: string): string | null {
  let d = String(t ?? '').replace(/\D/g, '');
  if (d.startsWith('56')) d = d.slice(2);
  return /^9\d{8}$/.test(d) ? `+56${d}` : null;
}

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Código corto para identificar la consulta: MV-AAMMDD-XXXX (fecha de Chile). */
export function codigoConsulta(fecha: Date, azar: () => number = Math.random): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha);
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '00';
  let sufijo = '';
  for (let i = 0; i < 4; i++) sufijo += ALFABETO[Math.floor(azar() * ALFABETO.length)];
  return `MV-${parte('year')}${parte('month')}${parte('day')}-${sufijo}`;
}

/** De dónde viene la visita: utm_source de la publicidad o de la bio, o "directo". */
export function origenDesdeUrl(url: URL): string {
  const fuente = (url.searchParams.get('utm_source') ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 40);
  return fuente || 'directo';
}

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const esNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function validarConsulta(
  c: unknown,
): { ok: true; consulta: Consulta } | { ok: false; error: string } {
  if (!c || typeof c !== 'object') return { ok: false, error: 'La consulta llegó vacía.' };
  const o = c as Record<string, unknown>;

  const nombre = texto(o.nombre, 80);
  if (!nombre) return { ok: false, error: 'Escribe tu nombre.' };
  const comuna = texto(o.comuna, 60);
  if (!comuna) return { ok: false, error: 'Escribe tu comuna.' };
  const telefono = normalizarTelefono(texto(o.telefono, 30));
  if (!telefono)
    return { ok: false, error: 'Revisa tu teléfono: debe ser un celular chileno, como 9 1234 5678.' };

  if (o.mueble !== 'closet' && o.mueble !== 'cocina')
    return { ok: false, error: 'Elige si es un clóset o una cocina.' };
  if (!o.opciones || typeof o.opciones !== 'object')
    return { ok: false, error: 'Faltan las medidas del mueble.' };
  const rango = o.rango as Rango | undefined;
  if (!rango || !esNumero(rango.min) || !esNumero(rango.max) || rango.min <= 0)
    return { ok: false, error: 'Falta el rango de precio.' };

  const codigo = texto(o.codigo, 20);
  if (!/^MV-\d{6}-[A-Z0-9]{4}$/.test(codigo))
    return { ok: false, error: 'El código de la consulta no es válido.' };

  const fecha = texto(o.fecha, 40);
  return {
    ok: true,
    consulta: {
      codigo,
      fecha: fecha && !Number.isNaN(Date.parse(fecha)) ? fecha : new Date().toISOString(),
      origen: texto(o.origen, 40) || 'directo',
      nombre,
      telefono,
      comuna,
      mueble: o.mueble,
      opciones: o.opciones as OpcionesCloset | OpcionesCocina,
      rango: {
        min: rango.min,
        max: rango.max,
        ajustes: Array.isArray(rango.ajustes) ? rango.ajustes : [],
      },
    },
  };
}

const pesos = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
export const formatoPesos = (v: number) => '$' + pesos.format(v);

/** "gris-humo" → "Gris humo". */
export function nombreOpcion(clave: string): string {
  const t = clave.split('-').join(' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function mensajeWhatsApp(c: Consulta): string {
  const lineas: string[] = [];
  if (c.mueble === 'closet') {
    const o = c.opciones as OpcionesCloset;
    lineas.push(
      'Hola, quiero cotizar un clóset a medida.',
      '',
      `Clóset: ${o.anchoCm} × ${o.altoCm} × ${o.fondoCm} cm (ancho × alto × fondo)`,
      `Puertas ${o.puertas}, ${o.cajones} ${o.cajones === 1 ? 'cajón' : 'cajones'}, melamina de ${o.espesor} mm`,
      `Color: ${nombreOpcion(o.color)}`,
    );
  } else {
    const o = c.opciones as OpcionesCocina;
    const medidas = o.forma === 'L' ? `${o.muroACm} cm + ${o.muroBCm} cm` : `${o.muroACm} cm`;
    lineas.push(
      'Hola, quiero cotizar una cocina a medida.',
      '',
      `Cocina ${o.forma === 'L' ? 'en L' : 'lineal'}: ${medidas}`,
      o.aereos ? 'Con muebles aéreos' : 'Sin muebles aéreos',
      `Color: ${nombreOpcion(o.color)}`,
      `Cubierta: ${nombreOpcion(o.cubierta)}`,
    );
  }
  lineas.push(
    `Rango referencial: ${formatoPesos(c.rango.min)} – ${formatoPesos(c.rango.max)}`,
    `(${AVISO_PRECIO})`,
    '',
    `Nombre: ${c.nombre}`,
    `Comuna: ${c.comuna}`,
    `Código: ${c.codigo}`,
  );
  return lineas.join('\n');
}
