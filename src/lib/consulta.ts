import { mueble } from './disenador/catalogo';
import type { Diseno } from './disenador/diseno';
import { codificar, decodificar, desdeOpciones } from './disenador/enlace';
import { extrasDe, medidasDe, modeloDe, modulosDe, terminacionesDe } from './disenador/texto';

export type Consulta = {
  codigo: string;
  fecha: string;
  origen: string;
  nombre: string;
  telefono: string;
  comuna: string;
  diseno: Diseno;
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

/**
 * El diseño llega escrito como en el enlace "Mi diseño". Una página abierta desde antes de esta versión todavía
 * manda `mueble` y `opciones`: también se acepta. Solo pasan claves conocidas, nunca texto suelto.
 */
function leerDiseno(o: Record<string, unknown>): Diseno | null {
  if (typeof o.diseno === 'string') return decodificar(o.diseno);
  return o.mueble === 'closet' || o.mueble === 'cocina' ? desdeOpciones(o.mueble, o.opciones) : null;
}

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

  const diseno = leerDiseno(o);
  if (!diseno) return { ok: false, error: 'Faltan las medidas o las terminaciones del mueble.' };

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
      diseno,
    },
  };
}

/** El enlace que abre el diseñador con este mueble. No lleva datos de la persona. */
export const enlaceMiDiseno = (d: Diseno, sitio: string): string => `${new URL('/disena-tu-mueble/', sitio)}#d=${codificar(d)}`;

/** Qué incluye el mueble, con sus módulos numerados y sus terminaciones. */
export function detalleDiseno(d: Diseno): string[] {
  const grupos = modulosDe(d);
  return [
    `${mueble(d.tipo).nombre}, ${modeloDe(d)}`,
    `Medidas: ${medidasDe(d)}`,
    ...extrasDe(d),
    ...grupos.flatMap((g) => ['', `${g.titulo}:`, ...g.lineas.map((l, i) => `${i + 1}. ${l}`)]),
    '',
    ...terminacionesDe(d).map((t) => `${t.parte}: ${t.nombre}`),
  ];
}

export function mensajeWhatsApp(c: Consulta, sitio: string): string {
  return [
    `Hola, quiero cotizar ${mueble(c.diseno.tipo).articulo} a medida.`,
    '',
    `Mi diseño: ${enlaceMiDiseno(c.diseno, sitio)}`,
    '',
    ...detalleDiseno(c.diseno),
    '',
    `Nombre: ${c.nombre}`,
    `Comuna: ${c.comuna}`,
    `Código: ${c.codigo}`,
  ].join('\n');
}
