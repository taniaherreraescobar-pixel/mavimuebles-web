import { DISENOS_CUBIERTA, LINEAS_CUBIERTA, melamina, textoTirador, type Cubierta } from '../materiales';
import { ARRIBAS, type Modulo, MODULOS, mueble } from './catalogo';
import { arribaDe, type Diseno, filasDe, largoDe, murosVentana, nombreMuro, nuevoDiseno, puntasDe } from './diseno';
import { armar } from './piezas';

/** El diseño en palabras: lo usan el resumen en pantalla, el mensaje de WhatsApp, la planilla y la imagen que se guarda. */

const nombreMelamina = (clave: string): string => melamina(clave)?.nombre ?? clave;

/** "Hickory Frida (Fintop+ 38 mm postformado)" o "Calacatta Soft (cuarzo)". */
export function textoCubierta(c: Cubierta): string {
  const linea = LINEAS_CUBIERTA.find((l) => l.clave === c.linea);
  const diseno = DISENOS_CUBIERTA.find((d) => d.clave === c.diseno)?.nombre ?? c.diseno;
  return linea ? `${diseno} (${linea.material === 'cuarzo' ? 'cuarzo' : linea.nombre})` : diseno;
}

const PLURAL: Record<string, string> = { cajón: 'cajones', repisa: 'repisas', 'fila de cajones': 'filas de cajones' };
const contar = (n: number, uno: string) => (n === 0 ? `sin ${PLURAL[uno]}` : `${n} ${n === 1 ? uno : PLURAL[uno]}`);

/** "3 cajones", "3 cajones y 4 repisas" o "sin repisas". */
export function textoCantidad(m: Modulo): string {
  const { cantidad, repisas } = MODULOS[m.tipo];
  return [cantidad && m.cantidad !== undefined && contar(m.cantidad, cantidad.uno), repisas && m.repisas !== undefined && contar(m.repisas, repisas.uno)]
    .filter(Boolean)
    .join(' y ');
}

/** "Cajonera de 45 cm, 3 cajones, con aéreo con puertas". */
export const textoModulo = (m: Modulo): string =>
  [`${MODULOS[m.tipo].nombre} de ${m.ancho} cm`, textoCantidad(m), m.arriba && `con ${ARRIBAS[m.arriba].texto}`].filter(Boolean).join(', ');

export function modulosDe(d: Diseno): { titulo: string; lineas: string[] }[] {
  const filas = filasDe(d);
  return filas.map((f) => {
    const lineas = d.filas[f]!.map((m, i) => textoModulo({ ...m, arriba: arribaDe(d, f, i) }));
    const puntas = puntasDe(d, f);
    if (puntas.izq) lineas.unshift('Esquinero');
    if (puntas.der) lineas.push('Esquinero');
    const nombre = mueble(d.tipo).filas.find((x) => x.id === f)!.nombre;
    return { titulo: `${filas.length > 1 ? `${nombre} (${largoDe(d, f)} cm)` : 'Módulos'}, de izquierda a derecha`, lineas };
  });
}

export function medidasDe(d: Diseno): string {
  const { alto, fondo } = d.medidas;
  const largo = filasDe(d).map((f) => largoDe(d, f));
  if (d.tipo === 'cocina-isla') return `muro de ${largo[0]} cm e isla de ${largo[1]} cm, aéreos y torres hasta ${alto} cm`;
  if (d.tipo === 'cocina-peninsula') return `muro de ${largo[0]} cm y península de ${largo[1]} cm, aéreos y torres hasta ${alto} cm`;
  if (d.tipo === 'cocina-paralela') return `${largo.join(' + ')} cm de largo, pasillo de ${fondo} cm, aéreos y torres hasta ${alto} cm`;
  if (mueble(d.tipo).cubierta) return `${largo.join(' + ')} cm de largo, aéreos y torres hasta ${alto} cm`;
  if (d.tipo === 'repisas') return `${largo[0]} cm de ancho y ${fondo} cm de fondo, una repisa cada ${alto} cm`;
  return `${largo.join(' + ')} × ${alto} × ${fondo} cm (ancho × alto × fondo)`;
}

/** 'modelo "3 m con torre"', o 'a partir del modelo …' si cambió algo más que los materiales. */
export function modeloDe(d: Diseno): string {
  const original = nuevoDiseno(d.tipo, d.modelo);
  const forma = (x: Diseno) => JSON.stringify([x.medidas.alto, x.medidas.fondo, Object.entries(x.opciones).sort(), filasDe(x).map((f) => x.filas[f]!.map((m) => [m.tipo, m.ancho, m.cantidad, m.arriba, m.repisas])), murosVentana(x).map((v) => x.ventanas?.[v] && Object.entries(x.ventanas[v]).sort())]);
  const nombre = mueble(d.tipo).modelos.find((m) => m.clave === d.modelo)!.nombre;
  return `${forma(original) === forma(d) ? '' : 'a partir del '}modelo "${nombre}"`;
}

/** Lo que no se ve en los módulos: puertas del clóset, melamina, panel, barra y ventanas. */
export function extrasDe(d: Diseno): string[] {
  const o = d.opciones;
  return [
    ...(o.puertas ? [`Puertas ${o.puertas}`] : []),
    ...(o.espesor ? [`Melamina de ${o.espesor} mm`] : []),
    ...(o.panel ? ['Panel de muro'] : []),
    ...(o.barra ? [`Barra para sentarse en la ${d.tipo === 'cocina-peninsula' ? 'península' : 'isla'}`] : []),
    ...murosVentana(d).flatMap((m) => {
      const v = d.ventanas?.[m];
      return v ? [`Ventana en ${nombreMuro(d, m)}: ${v.ancho} × ${v.alto} cm, a ${v.desde} cm del borde izquierdo y a ${v.piso} cm del piso`] : [];
    }),
  ];
}

export type ParteColor = 'frentes' | 'aereos' | 'cuerpo';

/** Qué partes del mueble se pueden pintar aparte, según las piezas que tiene. */
export function coloresDe(d: Diseno): { parte: ParteColor; nombre: string }[] {
  const { piezas } = armar(d);
  const hay = (...c: string[]) => piezas.some((p) => c.includes(p.color));
  return [
    ...(hay('frentes') ? [{ parte: 'frentes' as const, nombre: piezas.some((p) => p.color === 'frentes' && p.abre) ? 'Puertas y frentes' : 'Mueble' }] : []),
    ...(hay('aereos') ? [{ parte: 'aereos' as const, nombre: mueble(d.tipo).cubierta ? 'Aéreos' : 'Lo de arriba' }] : []),
    ...(hay('cuerpo') ? [{ parte: 'cuerpo' as const, nombre: d.tipo === 'escritorio' ? 'Cubierta y costados' : 'Interior y costados' }] : []),
  ];
}

export const tieneManillas = (d: Diseno): boolean => armar(d).piezas.some((p) => p.abre && !p.interior);

export function terminacionesDe(d: Diseno): { parte: string; nombre: string }[] {
  const { frentes, aereos, cuerpo, cubierta, tirador } = d.materiales;
  const partes = coloresDe(d).map((c) => c.parte);
  return [
    // Un escritorio sin cajones no tiene frentes: ahí manda el color del cuerpo.
    ...(partes.includes('frentes') || !cuerpo ? [{ parte: 'Color', nombre: nombreMelamina(frentes) }] : []),
    ...(aereos && partes.includes('aereos') ? [{ parte: mueble(d.tipo).cubierta ? 'Color de los aéreos' : 'Color de lo de arriba', nombre: nombreMelamina(aereos) }] : []),
    ...(cuerpo && partes.includes('cuerpo') ? [{ parte: 'Color del cuerpo', nombre: nombreMelamina(cuerpo) }] : []),
    ...(cubierta ? [{ parte: 'Cubierta', nombre: textoCubierta(cubierta) }] : []),
    ...(tieneManillas(d) ? [{ parte: 'Manillas', nombre: textoTirador(tirador) }] : []),
  ];
}

/** Las líneas al pie de la imagen que se guarda. */
export const resumenCorto = (d: Diseno): string[] => [
  `${mueble(d.tipo).nombre}: ${medidasDe(d).replace(' (ancho × alto × fondo)', '')}`,
  ...terminacionesDe(d).map((t) => (t.parte === 'Color' ? t.nombre : `${t.parte}: ${t.nombre}`)),
];
