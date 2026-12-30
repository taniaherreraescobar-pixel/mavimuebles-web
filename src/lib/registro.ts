import { mensajeWhatsApp, validarConsulta, type Consulta } from './consulta';
import { mueble } from './disenador/catalogo';
import { extrasDe, medidasDe, modulosDe, terminacionesDe } from './disenador/texto';
import { urlDelSitio } from './sitio';

type Dependencias = {
  /** URL de la app web de Google Apps Script (variable CONSULTAS_WEBHOOK_URL). */
  webhook: string | undefined;
  /** Dirección de la web, para el enlace "Mi diseño" del correo. */
  sitio?: string;
  fetch?: typeof fetch;
  /** Reloj del servidor: la fecha de la planilla no depende de la hora del celular. */
  ahora?: () => Date;
};

const json = (cuerpo: unknown, status: number) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

/** Medidas y módulos en una sola celda. */
function medidas(c: Consulta): string {
  const modulos = modulosDe(c.diseno).map((g) => `${g.titulo}: ${g.lineas.map((l, i) => `${i + 1}) ${l}`).join('; ')}`);
  return [medidasDe(c.diseno), ...extrasDe(c.diseno), ...modulos].join('. ');
}

/** Fila de la planilla "Consultas MaviMuebles", en el orden de sus columnas. */
export function filaPlanilla(c: Consulta): (string | number)[] {
  return [
    c.fecha,
    c.codigo,
    c.origen,
    c.nombre,
    c.telefono,
    c.comuna,
    mueble(c.diseno.tipo).nombre,
    medidas(c),
    terminacionesDe(c.diseno).map((t) => (t.parte === 'Color' ? t.nombre : `${t.parte}: ${t.nombre}`)).join(', '),
    // El precio se conversa con cada cliente: las columnas Desde y Hasta quedan vacías para que Tania las llene.
    '',
    '',
    'nueva',
  ];
}

/** Texto del correo de aviso a Tania. */
export function resumenCorreo(c: Consulta, sitio: string): string {
  const responder = `https://wa.me/${c.telefono.replace('+', '')}`;
  return [
    `Nueva consulta ${c.codigo} desde ${c.origen}.`,
    '',
    mensajeWhatsApp(c, sitio),
    '',
    `Teléfono: ${c.telefono}`,
    `Responder por WhatsApp: ${responder}`,
  ].join('\n');
}

/**
 * Recibe la consulta del diseñador, la valida y la reenvía a la planilla.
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
      body: JSON.stringify({ fila: filaPlanilla(c), resumen: resumenCorreo(c, deps.sitio ?? urlDelSitio({})), codigo: c.codigo }),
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
