import { colorActual, cubiertaActual, tiradorActual } from '../claves-antiguas';
import { CUBIERTA_POR_DEFECTO, melamina } from '../materiales';
import {
  type Arriba, arribasPara, type DefFila, type IdFila, type Materiales, type Modulo, MODULOS, mueble, MUEBLES, type Muro, type Opciones, type TipoModulo, type TipoMueble,
  type Ventana, type Ventanas,
} from './catalogo';

/** Un mueble armado por el cliente. No lleva datos personales: es lo que viaja en el enlace "Mi diseño". */
export type Diseno = {
  tipo: TipoMueble;
  /** Modelo listo del que partió. */
  modelo: string;
  medidas: { alto: number; fondo: number };
  opciones: Opciones;
  materiales: Materiales;
  filas: Partial<Record<IdFila, Modulo[]>>;
  /** Una ventana por muro, solo en las cocinas. */
  ventanas?: Ventanas;
};

const MAX_MODULOS = 15;
/** Lo que ocupa el esquinero por cada muro en la cocina en L. */
export const ESQUINA_COCINA = 90;
/** Alto del frente de un cajón de clóset. */
export const ALTO_CAJON = 20;
/** En el walk-in, lo que se abre la esquina por cada lado para alcanzar sus repisas. */
const ACCESO_ESQUINA = 30;

const limitar = (v: unknown, [min, max]: readonly [number, number], normal = min) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : normal;
const suma = (lista: number[]) => lista.reduce((a, b) => a + b, 0);

/** De qué lados dobla el muro del fondo: ahí va un esquinero. */
export function ladosDe({ tipo, opciones }: Pick<Diseno, 'tipo' | 'opciones'>): { izq: boolean; der: boolean } {
  if (tipo === 'cocina-u') return { izq: true, der: true };
  if (tipo === 'walk-in') return { izq: opciones.enL === true, der: false };
  return { izq: opciones.lado === 'izq', der: opciones.lado === 'der' };
}

/** Las filas que tiene este diseño: en una L, solo el lado hacia el que dobla. */
export const filasDe = (d: Pick<Diseno, 'tipo' | 'opciones'>): IdFila[] => {
  const lados = ladosDe(d);
  return mueble(d.tipo).filas.map((f) => f.id).filter((id) => d.tipo === 'cocina-paralela' || (id === 'b' ? lados.izq : id === 'c' ? lados.der : true));
};

/** Muebles que no van contra un muro: su espalda queda a la vista. */
export const esSuelta = (tipo: TipoMueble, fila: IdFila): boolean => fila === 'isla' || (tipo === 'cocina-peninsula' && fila !== 'a');

export const defFila = (tipo: TipoMueble, fila: IdFila): DefFila => mueble(tipo).filas.find((f) => f.id === fila)!;

type Forma = Pick<Diseno, 'tipo' | 'opciones' | 'medidas'>;
/** Centímetros que se lleva un esquinero en cada muro. */
export const ladoEsquina = (d: Forma): number => (d.tipo === 'walk-in' ? d.medidas.fondo + ACCESO_ESQUINA : ESQUINA_COCINA);

/** Las puntas de esa fila que terminan en un esquinero, mirándola de frente. */
export function puntasDe(d: Pick<Diseno, 'tipo' | 'opciones'>, fila: IdFila): { izq: boolean; der: boolean } {
  const lados = ladosDe(d);
  if (fila === 'a') return lados;
  return { izq: fila === 'c' && lados.der, der: fila === 'b' && lados.izq };
}

/** Centímetros de esa fila que se llevan sus esquinas. */
export function esquinaDe(d: Forma, fila: IdFila): number {
  const { izq, der } = puntasDe(d, fila);
  return (Number(izq) + Number(der)) * ladoEsquina(d);
}

/** Dónde empieza el primer módulo de la fila. */
export const inicioDe = (d: Forma, fila: IdFila): number => (puntasDe(d, fila).izq ? ladoEsquina(d) : 0);

/** Largo total sobre el muro (o de la isla), con la esquina. */
export const largoDe = (d: Diseno, fila: IdFila): number => suma((d.filas[fila] ?? []).map((m) => m.ancho)) + esquinaDe(d, fila);

/** Entre qué largos se puede mover esa fila. */
export function limitesLargo(d: Diseno, fila: IdFila): [number, number] {
  const def = defFila(d.tipo, fila);
  const esquina = esquinaDe(d, fila);
  return [Math.max(def.largo[0], esquina + (esquina ? MODULOS[def.relleno].ancho[0] : 0)), def.largo[1]];
}

export function crearModulo(def: DefFila, tipo: TipoModulo, ancho = MODULOS[tipo].normal, arriba?: Arriba, cantidad?: number, repisas?: number): Modulo {
  const x = MODULOS[tipo];
  return {
    tipo,
    ancho: limitar(ancho, x.ancho, x.normal),
    ...(x.cantidad ? { cantidad: limitar(cantidad, x.cantidad.limites, x.cantidad.normal) } : {}),
    ...(x.repisas ? { repisas: limitar(repisas, x.repisas.limites, x.repisas.normal) } : {}),
    ...(arriba && arribasPara(def, tipo).includes(arriba) ? { arriba } : {}),
  };
}

type Rango = [number, number];
/** Entre qué anchos se puede mover cada módulo; los equipos quedan fijos, salvo que no haya otra forma. */
const rangos = (fila: Modulo[], equiposFijos: boolean): Rango[] =>
  fila.map((m) => (equiposFijos && MODULOS[m.tipo].equipo ? [m.ancho, m.ancho] : [...MODULOS[m.tipo].ancho]));
const cabe = (r: Rango[], total: number) => suma(r.map((x) => x[0])) <= total && total <= suma(r.map((x) => x[1]));

/** Estira o achica los módulos en proporción hasta sumar justo `total`. */
function repartir(fila: Modulo[], r: Rango[], total: number): Modulo[] {
  const movibles = r.flatMap(([min, max], i) => (max > min ? [i] : []));
  const fijo = suma(fila.map((m, i) => (movibles.includes(i) ? 0 : m.ancho)));
  const movil = suma(movibles.map((i) => fila[i].ancho));
  const anchos = fila.map((m, i) => (movibles.includes(i) ? limitar((m.ancho * (total - fijo)) / movil, r[i]) : m.ancho));
  let falta = total - suma(anchos);
  for (let k = 0; falta !== 0; k++) {
    const i = movibles[k % movibles.length];
    const paso = Math.sign(falta);
    if (anchos[i] + paso < r[i][0] || anchos[i] + paso > r[i][1]) continue;
    anchos[i] += paso;
    falta -= paso;
  }
  return fila.map((m, i) => (m.ancho === anchos[i] ? m : { ...m, ancho: anchos[i] }));
}

const esEquipo = (m: Modulo) => MODULOS[m.tipo].equipo === true;
const ultimo = (fila: Modulo[], si: (m: Modulo) => boolean) => fila.reduce((p, m, i) => (si(m) ? i : p), -1);

/** Deja la fila en `total` cm: estira o achica, y si no alcanza agrega o quita módulos. */
function llevarA(def: DefFila, inicial: Modulo[], total: number): Modulo[] {
  let fila = inicial;
  for (;;) {
    const r = rangos(fila, true);
    if (cabe(r, total)) return repartir(fila, r, total);
    if (total < suma(r.map((x) => x[0]))) {
      if (fila.length === 1) fila = [crearModulo(def, def.relleno, MODULOS[def.relleno].ancho[0], fila[0].arriba)];
      else {
        const movil = ultimo(fila, (m) => !esEquipo(m));
        const sale = movil >= 0 ? movil : fila.length - 1;
        fila = fila.filter((_, i) => i !== sale);
      }
      continue;
    }
    // Falta mueble: uno nuevo junto al último que no es un equipo, si cabe.
    const lugar = ultimo(fila, (m) => !esEquipo(m));
    const nuevo = crearModulo(def, def.relleno, undefined, fila[lugar]?.arriba);
    const conUno = lugar < 0 ? [...fila, nuevo] : [...fila.slice(0, lugar + 1), nuevo, ...fila.slice(lugar + 1)];
    if (fila.length < MAX_MODULOS && suma(rangos(conUno, true).map((x) => x[0])) <= total) fila = conUno;
    else return repartir(fila, rangos(fila, false), total);
  }
}

/** Cuántos cajones, repisas o barras admite un módulo. Las repisas de muro no pasan de 2,3 m de alto. */
export function limitesCantidad(d: Pick<Diseno, 'tipo' | 'medidas'>, m: Modulo): readonly [number, number] | null {
  const c = MODULOS[m.tipo].cantidad;
  if (!c) return null;
  return d.tipo === 'repisas' ? [c.limites[0], Math.min(c.limites[1], Math.floor(200 / d.medidas.alto) + 1)] : c.limites;
}

/** Cuántas repisas caben sobre los cajones, con unos 18 cm libres entre una y otra. */
export function limitesRepisas(d: Pick<Diseno, 'medidas'>, m: Modulo): readonly [number, number] | null {
  const r = MODULOS[m.tipo].repisas;
  if (!r) return null;
  const libre = d.medidas.alto - 15 - m.cantidad! * ALTO_CAJON;
  return [r.limites[0], Math.max(r.limites[0], Math.min(r.limites[1], Math.floor(libre / 20) - 1))];
}

/** El módulo con lo que de verdad cabe, o el mismo si no sobra nada. */
function recortar(d: Diseno, m: Modulo): Modulo {
  const [cantidad, repisas] = [limitesCantidad(d, m)?.[1], limitesRepisas(d, m)?.[1]];
  const sobra = (n: number | undefined, max: number | undefined) => n !== undefined && max !== undefined && n > max;
  if (!sobra(m.cantidad, cantidad) && !sobra(m.repisas, repisas)) return m;
  return { ...m, ...(sobra(m.cantidad, cantidad) ? { cantidad } : {}), ...(sobra(m.repisas, repisas) ? { repisas } : {}) };
}

const conFila = (d: Diseno, fila: IdFila, modulos: Modulo[]): Diseno => ({ ...d, filas: { ...d.filas, [fila]: modulos } });

export function ajustarLargo(d: Diseno, fila: IdFila, largo: number): Diseno {
  const total = limitar(largo, limitesLargo(d, fila));
  return total === largoDe(d, fila) ? d : encajarVentanas(conFila(d, fila, llevarA(defFila(d.tipo, fila), d.filas[fila]!, total - esquinaDe(d, fila))));
}

/** Después de un cambio, lleva cada fila a sus límites de largo y de cantidad. */
const encajar = (d: Diseno): Diseno => encajarVentanas(
  filasDe(d).reduce((x, f) => {
    const [min, max] = limitesLargo(x, f);
    const y = ajustarLargo(x, f, Math.min(max, Math.max(min, largoDe(x, f))));
    const modulos = y.filas[f]!.map((m) => recortar(y, m));
    return modulos.some((m, i) => m !== y.filas[f]![i]) ? conFila(y, f, modulos) : y;
  }, d),
);

// Ventanas ----------------------------------------------------------------------------

/** Desde qué altura cuelgan los aéreos de cocina. */
export const DESDE_AEREO = 150;

/** Los muros que pueden llevar ventana. En la cocina de dos muros, también el del fondo del pasillo. */
export function murosVentana(d: Pick<Diseno, 'tipo' | 'opciones'>): Muro[] {
  if (!mueble(d.tipo).ventanas) return [];
  if (d.tipo === 'cocina-paralela') return ['b', 'a', 'c'];
  return filasDe(d).filter((f): f is Muro => !esSuelta(d.tipo, f));
}

/** Cómo se llama un muro, con su artículo: "el muro izquierdo". */
export const nombreMuro = (d: Pick<Diseno, 'tipo'>, muro: Muro): string =>
  `el ${(mueble(d.tipo).filas.find((f) => f.id === muro)?.nombre ?? 'Muro del fondo').toLowerCase()}`;

export const largoMuro = (d: Diseno, muro: Muro): number => (d.tipo === 'cocina-paralela' && muro === 'a' ? 2 * 60 + d.medidas.fondo : largoDe(d, muro));

type LimitesVentana = Record<keyof Ventana, [number, number]>;
export function limitesVentana(d: Diseno, muro: Muro, v: Pick<Ventana, 'ancho' | 'piso'>): LimitesVentana {
  const largo = largoMuro(d, muro);
  return { ancho: [40, Math.min(250, largo)], desde: [0, largo - v.ancho], piso: [95, 160], alto: [40, Math.min(140, 245 - v.piso)] };
}

function ajustarVentana(d: Diseno, muro: Muro, v: Ventana): Ventana {
  const base = { ancho: 100, piso: 105 };
  const ancho = limitar(v.ancho, limitesVentana(d, muro, base).ancho, base.ancho);
  const piso = limitar(v.piso, limitesVentana(d, muro, base).piso, base.piso);
  const l = limitesVentana(d, muro, { ancho, piso });
  return { desde: limitar(v.desde, l.desde), ancho, piso, alto: limitar(v.alto, l.alto, 100) };
}

function conVentanas(d: Diseno, ventanas: Ventanas): Diseno {
  const { ventanas: _, ...resto } = d;
  return Object.keys(ventanas).length ? { ...resto, ventanas } : resto;
}

/** Bota las ventanas de los muros que ya no están y mete las demás en su muro. */
function encajarVentanas(d: Diseno): Diseno {
  if (!d.ventanas) return d;
  const ventanas: Ventanas = {};
  for (const muro of murosVentana(d)) if (d.ventanas[muro]) ventanas[muro] = ajustarVentana(d, muro, d.ventanas[muro]);
  const igual = Object.keys(ventanas).length === Object.keys(d.ventanas).length &&
    (Object.keys(ventanas) as Muro[]).every((k) => (['desde', 'ancho', 'piso', 'alto'] as const).every((c) => ventanas[k]![c] === d.ventanas![k]![c]));
  return igual ? d : conVentanas(d, ventanas);
}

/** Una ventana nueva va sobre el lavaplatos, donde casi siempre está; si no hay, al centro del muro. */
function ventanaNormal(d: Diseno, muro: Muro): Ventana {
  const modulos = d.filas[muro] ?? [];
  const i = modulos.findIndex((m) => m.tipo === 'lavaplatos');
  if (i >= 0) return { desde: inicioDe(d, muro) + suma(modulos.slice(0, i).map((m) => m.ancho)), ancho: modulos[i].ancho, piso: 105, alto: 100 };
  const ancho = Math.min(100, largoMuro(d, muro));
  return { desde: Math.round((largoMuro(d, muro) - ancho) / 2), ancho, piso: 105, alto: 100 };
}

/** Pone o cambia la ventana de un muro; null la saca. */
export function ponerVentana(d: Diseno, muro: Muro, cambio: Partial<Ventana> | null): Diseno {
  if (!murosVentana(d).includes(muro)) return d;
  if (cambio) return encajarVentanas({ ...d, ventanas: { ...d.ventanas, [muro]: { ...(d.ventanas?.[muro] ?? ventanaNormal(d, muro)), ...cambio } } });
  const { [muro]: _, ...resto } = d.ventanas ?? {};
  return conVentanas(d, resto);
}

/** Si un tramo de muro (en cm desde su borde izquierdo) queda delante de su ventana, desde la altura `y` hacia arriba. */
export function tapaVentana(d: Diseno, fila: IdFila, desde: number, ancho: number, y = DESDE_AEREO): boolean {
  const v = fila === 'isla' ? undefined : d.ventanas?.[fila];
  return v !== undefined && v.piso + v.alto > y && desde < v.desde + v.ancho && desde + ancho > v.desde;
}

const tramoDe = (d: Diseno, fila: IdFila, i: number): [number, number] => [
  inicioDe(d, fila) + suma(d.filas[fila]!.slice(0, i).map((m) => m.ancho)),
  d.filas[fila]![i].ancho,
];

/** Lo que de verdad va arriba de un módulo: delante de una ventana no se cuelga nada. */
export function arribaDe(d: Diseno, fila: IdFila, i: number): Arriba | undefined {
  const { arriba } = d.filas[fila]![i];
  return arriba && !tapaVentana(d, fila, ...tramoDe(d, fila, i)) ? arriba : undefined;
}

/** Un mueble alto o un refrigerador puesto delante de la ventana. */
export const altoTapaVentana = (d: Diseno, fila: IdFila, i: number): boolean =>
  /^(torre|refrigerador)/.test(d.filas[fila]![i].tipo) && tapaVentana(d, fila, ...tramoDe(d, fila, i), 0);

/** Achica los módulos para que la fila quepa en el máximo, sin quitar ninguno. null si no hay caso. */
function apretar(d: Diseno, fila: IdFila): Diseno | null {
  const max = limitesLargo(d, fila)[1];
  if (largoDe(d, fila) <= max) return encajar(d);
  const modulos = d.filas[fila]!;
  const r = rangos(modulos, true);
  const total = max - esquinaDe(d, fila);
  return cabe(r, total) ? encajar(conFila(d, fila, repartir(modulos, r, total))) : null;
}

/** Agrega un módulo a la derecha del número `despuesDe`. Si no cabe, devuelve el mismo diseño. */
export function agregar(d: Diseno, fila: IdFila, tipo: TipoModulo, despuesDe: number): Diseno {
  const def = defFila(d.tipo, fila);
  const modulos = d.filas[fila]!;
  if (!def.modulos.includes(tipo) || modulos.length >= MAX_MODULOS) return d;
  const espacio = limitesLargo(d, fila)[1] - largoDe(d, fila);
  const [min] = MODULOS[tipo].ancho;
  const ancho = espacio >= min ? Math.min(MODULOS[tipo].normal, espacio) : MODULOS[tipo].normal;
  const i = Math.min(Math.max(despuesDe + 1, 0), modulos.length);
  const nuevo = crearModulo(def, tipo, ancho, modulos[Math.max(0, i - 1)]?.arriba);
  return apretar(conFila(d, fila, [...modulos.slice(0, i), nuevo, ...modulos.slice(i)]), fila) ?? d;
}

export function quitar(d: Diseno, fila: IdFila, i: number): Diseno {
  const modulos = d.filas[fila]!;
  if (modulos.length < 2 || !modulos[i]) return d;
  return encajar(conFila(d, fila, modulos.filter((_, k) => k !== i)));
}

export function mover(d: Diseno, fila: IdFila, i: number, paso: 1 | -1): Diseno {
  const modulos = [...d.filas[fila]!];
  if (!modulos[i] || !modulos[i + paso]) return d;
  [modulos[i], modulos[i + paso]] = [modulos[i + paso], modulos[i]];
  return conFila(d, fila, modulos);
}

const conModulo = (d: Diseno, fila: IdFila, i: number, m: Modulo): Diseno => conFila(d, fila, d.filas[fila]!.map((x, k) => (k === i ? m : x)));

/** Ancho de un módulo: cambia el largo total, sin pasar los límites del mueble. */
export function cambiarAncho(d: Diseno, fila: IdFila, i: number, ancho: number): Diseno {
  const m = d.filas[fila]![i];
  if (!m) return d;
  const [min, max] = limitesLargo(d, fila);
  const resto = largoDe(d, fila) - m.ancho;
  const [amin, amax] = MODULOS[m.tipo].ancho;
  const nuevo = limitar(ancho, [Math.max(amin, min - resto), Math.min(amax, max - resto)]);
  return nuevo === m.ancho ? d : encajarVentanas(conModulo(d, fila, i, { ...m, ancho: nuevo }));
}

export function cambiarTipo(d: Diseno, fila: IdFila, i: number, tipo: TipoModulo): Diseno {
  const def = defFila(d.tipo, fila);
  const m = d.filas[fila]![i];
  if (!m || m.tipo === tipo || !def.modulos.includes(tipo)) return d;
  // Un equipo y el nicho de la TV parten con su ancho normal; un mueble conserva el que tenía.
  const ancho = tipo === 'tv' || MODULOS[tipo].equipo || MODULOS[m.tipo].equipo ? MODULOS[tipo].normal : m.ancho;
  return apretar(conModulo(d, fila, i, crearModulo(def, tipo, ancho, m.arriba)), fila) ?? d;
}

export function cambiarCantidad(d: Diseno, fila: IdFila, i: number, cantidad: number): Diseno {
  const m = d.filas[fila]![i];
  const limites = m && limitesCantidad(d, m);
  return limites ? encajar(conModulo(d, fila, i, { ...m, cantidad: limitar(cantidad, limites) })) : d;
}

export function cambiarRepisas(d: Diseno, fila: IdFila, i: number, repisas: number): Diseno {
  const m = d.filas[fila]![i];
  const limites = m && limitesRepisas(d, m);
  return limites ? conModulo(d, fila, i, { ...m, repisas: limitar(repisas, limites) }) : d;
}

export function cambiarArriba(d: Diseno, fila: IdFila, i: number, arriba: Arriba | undefined): Diseno {
  const m = d.filas[fila]![i];
  if (!m || m.arriba === arriba || (arriba && !arribasPara(defFila(d.tipo, fila), m.tipo).includes(arriba))) return d;
  const { arriba: _, ...resto } = m;
  return conModulo(d, fila, i, arriba ? { ...resto, arriba } : resto);
}

export function cambiarMedida(d: Diseno, cual: 'alto' | 'fondo', valor: number): Diseno {
  return encajar({ ...d, medidas: { ...d.medidas, [cual]: limitar(valor, mueble(d.tipo)[cual].limites) } });
}

/** Deja solo las opciones que tiene ese mueble, con su valor normal si falta o no sirve. */
function limpiarOpciones(tipo: TipoMueble, v: Record<string, unknown>): Opciones {
  const base = mueble(tipo).opciones;
  const o: Opciones = {};
  if (base.puertas) o.puertas = v.puertas === 'correderas' || v.puertas === 'batientes' ? v.puertas : base.puertas;
  if (base.espesor) o.espesor = v.espesor === 15 || v.espesor === 18 ? v.espesor : base.espesor;
  if (base.lado) o.lado = v.lado === 'izq' || v.lado === 'der' ? v.lado : base.lado;
  for (const k of ['panel', 'barra', 'enL'] as const) if (base[k] !== undefined) o[k] = typeof v[k] === 'boolean' ? v[k] : base[k];
  return o;
}

/** La fila que falta (por ejemplo, el muro lateral al pasar el walk-in a L) sale de los modelos listos. */
function filaNormal(tipo: TipoMueble, fila: IdFila): Modulo[] {
  return structuredClone(mueble(tipo).modelos.map((x) => x.filas[fila]).find(Boolean)!);
}

/** El mismo diseño visto en un espejo: la esquina o la península pasa al otro lado, con todo lo demás. */
function espejar(d: Diseno): Diseno {
  const otro: Record<IdFila, IdFila> = { a: 'a', b: 'c', c: 'b', isla: 'isla' };
  const filas: Diseno['filas'] = {};
  for (const f of filasDe(d)) filas[otro[f]] = [...d.filas[f]!].reverse();
  const ventanas: Ventanas = {};
  for (const muro of murosVentana(d)) {
    const v = d.ventanas?.[muro];
    if (v) ventanas[otro[muro] as Muro] = { ...v, desde: largoMuro(d, muro) - v.desde - v.ancho };
  }
  return conVentanas({ ...d, opciones: { ...d.opciones, lado: d.opciones.lado === 'izq' ? 'der' : 'izq' }, filas }, ventanas);
}

export function ponerOpcion(antes: Diseno, cambio: Opciones): Diseno {
  const opciones = limpiarOpciones(antes.tipo, { ...antes.opciones, ...cambio });
  const d = opciones.lado === antes.opciones.lado ? antes : espejar(antes);
  const filas: Diseno['filas'] = {};
  for (const f of filasDe({ tipo: d.tipo, opciones })) filas[f] = d.filas[f] ?? filaNormal(d.tipo, f);
  return encajar({ ...d, opciones, filas });
}

/** Parte de un modelo listo; sin indicar cuál, del primero. */
export function nuevoDiseno(tipo: TipoMueble, modelo?: string, materiales?: Materiales): Diseno {
  const def = mueble(tipo);
  const x = def.modelos.find((y) => y.clave === modelo) ?? def.modelos[0];
  return encajar({
    tipo,
    modelo: x.clave,
    medidas: { alto: x.alto ?? def.alto.normal, fondo: x.fondo ?? def.fondo.normal },
    opciones: { ...def.opciones, ...x.opciones },
    materiales: structuredClone(materiales ?? def.materiales),
    filas: structuredClone(x.filas),
    ...(x.ventanas ? { ventanas: structuredClone(x.ventanas) } : {}),
  });
}

const objeto = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' ? (v as Record<string, unknown>) : null);

function limpiarMateriales(tipo: TipoMueble, v: unknown): Materiales | null {
  const o = objeto(v);
  if (!o) return null;
  const color = (x: unknown): string | null => (typeof x === 'string' && melamina(colorActual(x)) ? colorActual(x) : null);
  const frentes = color(o.frentes);
  const tirador = tiradorActual(o.tirador);
  if (!frentes || !tirador) return null;
  const r: Materiales = { frentes, tirador };
  const def = mueble(tipo);
  for (const parte of ['aereos', 'cuerpo'] as const) {
    if (o[parte] === undefined || o[parte] === null || o[parte] === '') continue;
    const c = color(o[parte]);
    if (!c) return null;
    r[parte] = c;
  }
  // Un color repetido no agrega nada: los aéreos siguen a los frentes, y el cuerpo también.
  if (r.aereos === frentes || !def.filas.some((f) => f.arriba.includes('aereo'))) delete r.aereos;
  if (r.cuerpo === frentes && !r.aereos) delete r.cuerpo;
  if (def.cubierta) {
    const c = cubiertaActual(o.cubierta ?? CUBIERTA_POR_DEFECTO);
    if (!c) return null;
    r.cubierta = c;
  }
  return r;
}

function limpiarVentanas(d: Pick<Diseno, 'tipo' | 'opciones'>, v: unknown): Ventanas {
  const o = objeto(v);
  const r: Ventanas = {};
  for (const muro of o ? murosVentana(d) : []) {
    const x = objeto(o![muro]);
    if (x && [x.desde, x.ancho, x.piso, x.alto].every(Number.isFinite)) r[muro] = { desde: x.desde, ancho: x.ancho, piso: x.piso, alto: x.alto } as Ventana;
  }
  return r;
}

/**
 * Revisa un diseño que llega de afuera (un enlace o la consulta al servidor): solo pasan claves de los catálogos,
 * las medidas se llevan a sus límites y lo demás se bota. null si no es un diseño.
 */
export function sanear(v: unknown): Diseno | null {
  const o = objeto(v);
  const def = o && MUEBLES.find((x) => x.clave === o.tipo);
  if (!o || !def) return null;
  const materiales = limpiarMateriales(def.clave, o.materiales);
  const filas = objeto(o.filas);
  if (!materiales || !filas) return null;
  const opciones = limpiarOpciones(def.clave, objeto(o.opciones) ?? {});
  const limpias: Diseno['filas'] = {};
  for (const f of filasDe({ tipo: def.clave, opciones })) {
    const fila = filas[f];
    const df = defFila(def.clave, f);
    if (!Array.isArray(fila) || !fila.length || fila.length > MAX_MODULOS) return null;
    const modulos = fila.map((x) => {
      const m = objeto(x);
      const tipo = df.modulos.find((t) => t === m?.tipo);
      return m && tipo ? crearModulo(df, tipo, m.ancho as number, m.arriba as Arriba, m.cantidad as number, m.repisas as number) : null;
    });
    if (modulos.some((m) => !m)) return null;
    limpias[f] = modulos as Modulo[];
  }
  const medidas = objeto(o.medidas) ?? {};
  const ventanas = limpiarVentanas({ tipo: def.clave, opciones }, o.ventanas);
  return encajar({
    tipo: def.clave,
    modelo: def.modelos.find((x) => x.clave === o.modelo)?.clave ?? def.modelos[0].clave,
    medidas: { alto: limitar(medidas.alto, def.alto.limites, def.alto.normal), fondo: limitar(medidas.fondo, def.fondo.limites, def.fondo.normal) },
    opciones,
    materiales,
    filas: limpias,
    ...(Object.keys(ventanas).length ? { ventanas } : {}),
  });
}
