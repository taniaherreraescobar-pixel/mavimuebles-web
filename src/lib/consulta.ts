import { colorActual, cubiertaActual, tiradorActual } from './claves-antiguas';
import { huecosCocina } from './configurador/cocina';
import { DISENOS_CUBIERTA, LINEAS_CUBIERTA, melamina, textoTirador, type Cubierta } from './materiales';
import { AVISO_PRECIO } from './contacto';
import {
  ajustar,
  cotizarCloset,
  cotizarCocina,
  LIMITES,
  type OpcionesCloset,
  type OpcionesCocina,
  type Rango,
} from './precios';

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

/** Espacios libres que de verdad caben en el muro (los que no caben no se dibujan ni se descuentan). */
function espaciosQueCaben(o: OpcionesCocina): ('refrigerador' | 'cocina')[] {
  const tipos = huecosCocina(o, o.espacios ?? {}).map((h) => h.tipo);
  return (['refrigerador', 'cocina'] as const).filter((t) => tipos.includes(t));
}

/** "con espacio para refrigerador y cocina", o '' si no deja espacios. */
export function textoEspacios(o: OpcionesCocina): string {
  const e = espaciosQueCaben(o);
  return e.length ? `con espacio para ${e.join(' y ')}` : '';
}

/** Rango de precio del mueble. En la cocina no se cobran los espacios del refrigerador y la cocina. */
export function cotizar(mueble: 'closet' | 'cocina', opciones: OpcionesCloset | OpcionesCocina): Rango {
  if (mueble === 'closet') return cotizarCloset(opciones as OpcionesCloset);
  const o = opciones as OpcionesCocina;
  const libres = huecosCocina(o, o.espacios ?? {}).reduce((suma, h) => suma + h.w, 0);
  return cotizarCocina(o, libres);
}

/**
 * Arma las opciones solo con los campos conocidos y valores permitidos: lo que llega a la planilla y
 * al correo de Tania no puede traer texto suelto. Las medidas se llevan a sus límites.
 */
function limpiarOpciones(mueble: 'closet' | 'cocina', v: unknown): OpcionesCloset | OpcionesCocina | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const descartados: string[] = [];
  // Un enlace o consulta antigua puede traer claves que ya no existen: se traducen a su reemplazo.
  const color = typeof o.color === 'string' ? colorActual(o.color) : null;
  if (!color || !melamina(color)) return null;
  const tirador = tiradorActual(o.tirador);
  if (!tirador) return null;
  const conAereos = mueble === 'cocina' && o.aereos === true;
  const extras: { colorAereos?: string; colorCuerpo?: string } = {};
  for (const parte of ['colorAereos', 'colorCuerpo'] as const) {
    const clave = o[parte];
    if (clave === undefined || clave === null) continue;
    if (typeof clave !== 'string' || !melamina(colorActual(clave))) return null;
    if (parte === 'colorCuerpo' || conAereos) extras[parte] = colorActual(clave);
  }
  // Un color repetido no agrega nada: el cuerpo sigue a las puertas, y los aéreos a los muebles bajos.
  if (extras.colorAereos === color) delete extras.colorAereos;
  if (extras.colorCuerpo === color && !extras.colorAereos) delete extras.colorCuerpo;

  if (mueble === 'closet') {
    const { ancho, alto, fondo, cajones } = LIMITES.closet;
    if (![o.anchoCm, o.altoCm, o.fondoCm, o.cajones].every(esNumero)) return null;
    if (o.puertas !== 'batientes' && o.puertas !== 'correderas') return null;
    if (o.espesor !== 15 && o.espesor !== 18) return null;
    return {
      anchoCm: ajustar(o.anchoCm, ancho, 'ancho', descartados),
      altoCm: ajustar(o.altoCm, alto, 'alto', descartados),
      fondoCm: ajustar(o.fondoCm, fondo, 'fondo', descartados),
      puertas: o.puertas,
      cajones: Math.round(ajustar(o.cajones, cajones, 'cajones', descartados, '')),
      color,
      ...extras,
      espesor: o.espesor,
      tirador,
    };
  }

  const { muro } = LIMITES.cocina;
  if (![o.muroACm, o.muroBCm].every(esNumero) || typeof o.aereos !== 'boolean') return null;
  if (o.forma !== 'lineal' && o.forma !== 'L') return null;
  const cubierta = cubiertaActual(o.cubierta);
  if (!cubierta) return null;
  const e = (o.espacios ?? {}) as Record<string, unknown>;
  if (typeof e !== 'object' || ![e.refrigerador, e.cocina].every((x) => x === undefined || typeof x === 'boolean')) {
    return null;
  }
  return {
    forma: o.forma,
    muroACm: ajustar(o.muroACm, muro, 'muro A', descartados),
    muroBCm: ajustar(o.muroBCm, muro, 'muro B', descartados),
    aereos: o.aereos,
    color,
    ...extras,
    cubierta,
    tirador,
    espacios: { refrigerador: e.refrigerador === true, cocina: e.cocina === true },
  };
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

  if (o.mueble !== 'closet' && o.mueble !== 'cocina')
    return { ok: false, error: 'Elige si es un clóset o una cocina.' };
  const opciones = limpiarOpciones(o.mueble, o.opciones);
  if (!opciones) return { ok: false, error: 'Faltan las medidas o las terminaciones del mueble.' };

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
      opciones,
      // El rango se recalcula con precios.json: no se confía en el que manda el navegador.
      rango: cotizar(o.mueble, opciones),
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

/** Nombre de la melamina tal como lo escribe Masisa ("Nogal Amazónico"); si no es una melamina, sale de la clave. */
export const nombreMelamina = (clave: string): string => melamina(clave)?.nombre ?? nombreOpcion(clave);

/** Los colores que se suman al de las puertas, con la parte del mueble donde van. */
export function coloresExtra(o: { colorAereos?: string; colorCuerpo?: string }): { parte: 'aéreos' | 'cuerpo'; nombre: string }[] {
  return [
    ...(o.colorAereos ? [{ parte: 'aéreos' as const, nombre: nombreMelamina(o.colorAereos) }] : []),
    ...(o.colorCuerpo ? [{ parte: 'cuerpo' as const, nombre: nombreMelamina(o.colorCuerpo) }] : []),
  ];
}

const lineasColor = (o: OpcionesCloset | OpcionesCocina): string[] => [
  `Color: ${nombreMelamina(o.color)}`,
  ...coloresExtra(o).map((c) => `Color ${c.parte === 'aéreos' ? 'de los aéreos' : 'del cuerpo'}: ${c.nombre}`),
];

/** "Hickory Frida (Fintop+ 38 mm postformado)" o "Calacatta Soft (cuarzo)". */
export function textoCubierta(c: Cubierta): string {
  const linea = LINEAS_CUBIERTA.find((l) => l.clave === c.linea);
  const diseno = DISENOS_CUBIERTA.find((d) => d.clave === c.diseno)?.nombre ?? nombreOpcion(c.diseno);
  if (!linea) return diseno;
  return `${diseno} (${linea.material === 'cuarzo' ? 'cuarzo' : linea.nombre})`;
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
      ...lineasColor(o),
      `Tiradores: ${textoTirador(o.tirador)}`,
    );
  } else {
    const o = c.opciones as OpcionesCocina;
    const medidas = o.forma === 'L' ? `${o.muroACm} cm + ${o.muroBCm} cm` : `${o.muroACm} cm`;
    lineas.push(
      'Hola, quiero cotizar una cocina a medida.',
      '',
      `Cocina ${o.forma === 'L' ? 'en L' : 'lineal'}: ${medidas}`,
      o.aereos ? 'Con muebles aéreos' : 'Sin muebles aéreos',
      ...(textoEspacios(o) ? [nombreOpcion(textoEspacios(o))] : []),
      ...lineasColor(o),
      `Cubierta: ${textoCubierta(o.cubierta)}`,
      `Tiradores: ${textoTirador(o.tirador)}`,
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
