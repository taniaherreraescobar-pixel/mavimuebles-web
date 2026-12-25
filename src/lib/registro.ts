import { coloresExtra, mensajeWhatsApp, nombreMelamina, textoCubierta, textoEspacios, validarConsulta, type Consulta } from './consulta';
import { MODELOS_TIRADOR, textoTirador, type Tirador } from './materiales';
import type { OpcionesCloset, OpcionesCocina } from './precios';

type Dependencias = {
  /** URL de la app web de Google Apps Script (variable CONSULTAS_WEBHOOK_URL). */
  webhook: string | undefined;
  fetch?: typeof fetch;
  /** Reloj del servidor: la fecha de la planilla no depende de la hora del celular. */
  ahora?: () => Date;
};

const json = (cuerpo: unknown, status: number) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

/** "tirador Barra tubular en Negro mate", o "tirador oculto". */
function tiradores(t: Tirador): string {
  const oculto = MODELOS_TIRADOR.find((m) => m.clave === t.modelo)?.forma === 'oculto';
  return oculto ? 'tirador oculto' : `tirador ${textoTirador(t)}`;
}

function medidas(c: Consulta): string {
  if (c.mueble === 'closet') {
    const o = c.opciones as OpcionesCloset;
    return `${o.anchoCm} × ${o.altoCm} × ${o.fondoCm} cm, ${o.puertas}, ${o.cajones} ${o.cajones === 1 ? 'cajón' : 'cajones'}, ${o.espesor} mm, ${tiradores(o.tirador)}`;
  }
  const o = c.opciones as OpcionesCocina;
  const muros = o.forma === 'L' ? `en L ${o.muroACm} + ${o.muroBCm} cm` : `lineal ${o.muroACm} cm`;
  return [
    muros,
    `${o.aereos ? 'con' : 'sin'} aéreos`,
    textoEspacios(o),
    `cubierta ${textoCubierta(o.cubierta)}`,
    tiradores(o.tirador),
  ]
    .filter(Boolean)
    .join(', ');
}

/** Fila de la planilla "Consultas MaviMuebles", en el orden de sus columnas. */
export function filaPlanilla(c: Consulta): (string | number)[] {
  const color = [nombreMelamina(c.opciones.color), ...coloresExtra(c.opciones).map((x) => `${x.parte} ${x.nombre}`)].join(', ');
  return [
    c.fecha,
    c.codigo,
    c.origen,
    c.nombre,
    c.telefono,
    c.comuna,
    c.mueble === 'closet' ? 'Clóset' : 'Cocina',
    medidas(c),
    color,
    c.rango.min,
    c.rango.max,
    'nueva',
  ];
}

/** Texto del correo de aviso a Tania. */
export function resumenCorreo(c: Consulta): string {
  const responder = `https://wa.me/${c.telefono.replace('+', '')}`;
  return [
    `Nueva consulta ${c.codigo} desde ${c.origen}.`,
    '',
    mensajeWhatsApp(c),
    '',
    `Teléfono: ${c.telefono}`,
    `Responder por WhatsApp: ${responder}`,
  ].join('\n');
}

/**
 * Recibe la consulta del configurador, la valida y la reenvía a la planilla.
 * Si la planilla falla, responde 200 igual: el cliente ya va camino a WhatsApp.
 */
export async function registrarConsulta(request: Request, deps: Dependencias): Promise<Response> {
  let cuerpo: unknown;
  try {
    cuerpo = JSON.parse(await request.text());
  } catch {
    return json({ ok: false, error: 'La consulta no llegó en un formato válido.' }, 400);
  }

  const r = validarConsulta(cuerpo);
  if (!r.ok) return json({ ok: false, error: r.error }, 400);
  const c: Consulta = { ...r.consulta, fecha: (deps.ahora ?? (() => new Date()))().toISOString() };

  if (!deps.webhook) {
    console.error(`[consulta] Falta CONSULTAS_WEBHOOK_URL; ${c.codigo} no quedó en la planilla.`);
    return json({ ok: true, codigo: c.codigo }, 200);
  }

  try {
    const respuesta = await (deps.fetch ?? fetch)(deps.webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fila: filaPlanilla(c), resumen: resumenCorreo(c), codigo: c.codigo }),
      signal: AbortSignal.timeout(8000),
    });
    if (!respuesta.ok) {
      console.error(`[consulta] La planilla respondió ${respuesta.status} para ${c.codigo}.`);
    }
  } catch (e) {
    console.error(`[consulta] No se pudo registrar ${c.codigo} en la planilla:`, e);
  }
  return json({ ok: true, codigo: c.codigo }, 200);
}
