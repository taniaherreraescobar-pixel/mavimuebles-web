import type { Cubierta, Tirador } from '../materiales';

/**
 * Los muebles del diseñador, sus módulos y sus modelos listos (diseño aprobado por Tania el 9 dic 2026, Anexo B; las
 * cocinas en U, de dos muros y con península, y las ventanas, las pidió el 25 dic 2026).
 * Medidas en cm. Son medidas estándar propuestas: cuando Víctor corrija una, se cambia aquí y en ninguna otra parte.
 */

type Limites = readonly [number, number];

export type TipoModulo =
  | 'base' | 'cajonera' | 'lavaplatos' | 'encimera' | 'abierto' | 'cocina' | 'refrigerador'
  | 'torre' | 'torre-horno' | 'torre-refri' | 'libre'
  | 'colgador' | 'doble-barra' | 'estantes' | 'cajones' | 'cajones-repisas' | 'tv'
  | 'puesto' | 'flotantes' | 'columna';

/** Lo que va arriba de un módulo, colgado del muro. */
export type Arriba = 'aereo' | 'aereo-abierto' | 'campana' | 'repisa';

type Contable = { nombre: string; uno: string; limites: Limites; normal: number };

export type DefModulo = {
  nombre: string;
  /** Una línea para la tarjeta. */
  detalle: string;
  ancho: Limites;
  normal: number;
  cantidad?: Contable;
  /** Lo segundo que se cuenta, en los módulos que llevan cajones y también repisas. */
  repisas?: Contable;
  /** Equipo de pie: conserva su ancho cuando el mueble se ajusta al muro. */
  equipo?: true;
};

const cajones = (max: number, normal: number, min = 2) => ({ nombre: 'Cajones', uno: 'cajón', limites: [min, max] as const, normal });
const repisas = (min: number, max: number, normal: number) => ({ nombre: 'Repisas', uno: 'repisa', limites: [min, max] as const, normal });

export const MODULOS: Record<TipoModulo, DefModulo> = {
  base: { nombre: 'Con puertas', detalle: 'Puertas y una repisa adentro', ancho: [30, 100], normal: 60 },
  cajonera: { nombre: 'Cajonera', detalle: 'De 2 a 4 cajones', ancho: [40, 90], normal: 60, cantidad: cajones(4, 3) },
  lavaplatos: { nombre: 'Para lavaplatos', detalle: 'Puertas, con el lavaplatos encima', ancho: [60, 100], normal: 80 },
  encimera: { nombre: 'Para encimera', detalle: 'Puertas, con la encimera encima', ancho: [60, 90], normal: 60 },
  abierto: { nombre: 'Abierto', detalle: 'Repisas a la vista, sin puertas', ancho: [30, 100], normal: 60, cantidad: repisas(0, 3, 1) },
  cocina: { nombre: 'Espacio para cocina', detalle: 'Hueco para la cocina de pie', ancho: [50, 90], normal: 60, equipo: true },
  refrigerador: { nombre: 'Espacio para refrigerador', detalle: 'Hueco libre hasta arriba', ancho: [60, 100], normal: 70, equipo: true },
  torre: { nombre: 'Despensa', detalle: 'Torre con puertas y repisas', ancho: [40, 100], normal: 60, cantidad: repisas(3, 7, 5) },
  'torre-horno': { nombre: 'Torre para horno', detalle: 'Horno, microondas y guardado', ancho: [60, 90], normal: 60 },
  'torre-refri': { nombre: 'Torre para refrigerador', detalle: 'Costados y altillo con puertas', ancho: [70, 100], normal: 80 },
  libre: { nombre: 'Espacio libre', detalle: 'Un hueco sin mueble', ancho: [10, 200], normal: 40 },
  colgador: { nombre: 'Para colgar', detalle: 'Una barra, para ropa larga', ancho: [40, 100], normal: 80 },
  'doble-barra': { nombre: 'Doble barra', detalle: 'Dos barras, para camisas y pantalones', ancho: [40, 100], normal: 80 },
  estantes: { nombre: 'Repisas', detalle: 'Para ropa doblada, zapatos o cajas', ancho: [40, 100], normal: 60, cantidad: repisas(3, 8, 5) },
  cajones: { nombre: 'Cajones y barra', detalle: 'Cajones abajo y colgar arriba', ancho: [40, 100], normal: 80, cantidad: cajones(6, 3, 1) },
  'cajones-repisas': { nombre: 'Cajones y repisas', detalle: 'Cajones abajo y repisas arriba', ancho: [40, 100], normal: 80, cantidad: cajones(6, 3, 1), repisas: repisas(1, 6, 4) },
  tv: {
    nombre: 'Espacio para TV', detalle: 'Nicho a la vista, con cajones y altillo', ancho: [80, 140], normal: 120,
    cantidad: { nombre: 'Filas de cajones', uno: 'fila de cajones', limites: [1, 4], normal: 3 },
  },
  puesto: { nombre: 'Puesto para sentarse', detalle: 'Espacio libre bajo la cubierta', ancho: [50, 100], normal: 80 },
  flotantes: { nombre: 'Repisas de muro', detalle: 'Sin costados, a la vista', ancho: [30, 100], normal: 80, cantidad: repisas(1, 6, 3) },
  columna: { nombre: 'Columna de repisas', detalle: 'Con costados y fondo', ancho: [30, 100], normal: 60, cantidad: repisas(2, 6, 4) },
};

export const ARRIBAS: Record<Arriba, { nombre: string; texto: string }> = {
  aereo: { nombre: 'Aéreo con puertas', texto: 'aéreo con puertas' },
  'aereo-abierto': { nombre: 'Aéreo abierto', texto: 'aéreo abierto' },
  campana: { nombre: 'Espacio para campana', texto: 'espacio para campana' },
  repisa: { nombre: 'Repisa de muro', texto: 'repisa de muro' },
};

const SIN_ARRIBA: TipoModulo[] = ['torre', 'torre-horno', 'torre-refri', 'refrigerador'];
const CON_CAMPANA: TipoModulo[] = ['cocina', 'encimera'];

export type Opciones = {
  puertas?: 'batientes' | 'correderas';
  espesor?: 15 | 18;
  panel?: boolean;
  barra?: boolean;
  enL?: boolean;
  /** Hacia dónde dobla una cocina en L, o de qué lado va la península. */
  lado?: 'izq' | 'der';
};

export type Modulo = { tipo: TipoModulo; ancho: number; cantidad?: number; repisas?: number; arriba?: Arriba };
export type Materiales = { frentes: string; aereos?: string; cuerpo?: string; cubierta?: Cubierta; tirador: Tirador };
/** 'a' es el muro del fondo; 'b', lo que va a la izquierda; 'c', lo que va a la derecha. */
export type IdFila = 'a' | 'b' | 'c' | 'isla';
export type Muro = Exclude<IdFila, 'isla'>;
/** Una ventana, en cm: `desde` se cuenta desde el borde izquierdo del muro, mirándolo de frente. */
export type Ventana = { desde: number; ancho: number; piso: number; alto: number };
export type Ventanas = Partial<Record<Muro, Ventana>>;

export type DefFila = {
  id: IdFila;
  nombre: string;
  largo: Limites;
  modulos: TipoModulo[];
  /** El módulo que se agrega solo cuando el muro crece. */
  relleno: TipoModulo;
  arriba: Arriba[];
};

type Medida = { nombre: string; limites: Limites; normal: number };

export type DefMueble = {
  clave: TipoMueble;
  nombre: string;
  /** Con su artículo, para el mensaje: "quiero cotizar {articulo} a medida". */
  articulo: string;
  ambiente: 'Cocina' | 'Dormitorio' | 'Living' | 'Entrada';
  filas: DefFila[];
  alto: Medida;
  fondo: Medida;
  opciones: Opciones;
  cubierta: boolean;
  /** Sus muros pueden llevar ventana. */
  ventanas?: true;
  materiales: Materiales;
  modelos: { clave: string; nombre: string; filas: Partial<Record<IdFila, Modulo[]>>; ventanas?: Ventanas; opciones?: Opciones; alto?: number; fondo?: number }[];
};

export type TipoMueble =
  | 'cocina-lineal' | 'cocina-l' | 'cocina-u' | 'cocina-paralela' | 'cocina-peninsula' | 'cocina-isla' | 'torre-despensa'
  | 'closet' | 'walk-in' | 'escritorio' | 'mueble-tv' | 'repisas' | 'recibidor';

/** Atajo para escribir los modelos: m('base', 60, 'aereo'). */
const m = (tipo: TipoModulo, ancho: number, arriba?: Arriba, cantidad = MODULOS[tipo].cantidad?.normal): Modulo => ({
  tipo,
  ancho,
  ...(cantidad !== undefined ? { cantidad } : {}),
  ...(MODULOS[tipo].repisas ? { repisas: MODULOS[tipo].repisas.normal } : {}),
  ...(arriba ? { arriba } : {}),
});

const MODULOS_COCINA: TipoModulo[] = [
  'base', 'cajonera', 'lavaplatos', 'encimera', 'abierto', 'cocina', 'refrigerador', 'torre', 'torre-horno', 'torre-refri', 'libre',
];
const muroCocina = (id: IdFila, nombre: string, largo: Limites = [120, 450]): DefFila => ({
  id, nombre, largo, modulos: MODULOS_COCINA, relleno: 'base', arriba: ['aereo', 'aereo-abierto', 'campana'],
});
const MODULOS_ISLA: TipoModulo[] = ['base', 'cajonera', 'abierto', 'lavaplatos', 'encimera'];
const peninsula = (id: IdFila): DefFila => ({ id, nombre: 'Península', largo: [120, 330], modulos: MODULOS_ISLA, relleno: 'base', arriba: [] });
/** La ventana de los modelos listos: sobre la cubierta y hasta la altura de una puerta. */
const ventana = (desde: number, ancho: number): Ventana => ({ desde, ancho, piso: 105, alto: 100 });
const ALTO_COCINA: Medida = { nombre: 'Alto de aéreos y torres', limites: [200, 240], normal: 220 };
const FONDO_COCINA: Medida = { nombre: 'Fondo', limites: [60, 60], normal: 60 };

const MODULOS_ROPA: TipoModulo[] = ['colgador', 'doble-barra', 'estantes', 'cajones', 'cajones-repisas', 'tv'];

export const MUEBLES: DefMueble[] = [
  {
    clave: 'cocina-lineal', nombre: 'Cocina lineal', articulo: 'una cocina lineal', ambiente: 'Cocina',
    filas: [muroCocina('a', 'Muro')],
    alto: ALTO_COCINA, fondo: FONDO_COCINA, opciones: {}, cubierta: true, ventanas: true,
    materiales: { frentes: 'verde-boreal', aereos: 'roble-santana', cubierta: { linea: 'cuarzo', diseno: 'calacatta-soft' }, tirador: { modelo: 'barra-tubular', acabado: 'dorado-cepillado' } },
    modelos: [
      { clave: 'lineal-3m', nombre: '3 m con refrigerador y cocina', filas: { a: [m('cajonera', 45, 'aereo'), m('lavaplatos', 80, 'aereo'), m('cocina', 60, 'campana'), m('base', 45, 'aereo'), m('refrigerador', 70)] } },
      { clave: 'lineal-torre', nombre: '3 m con torre', filas: { a: [m('torre', 60), m('lavaplatos', 80, 'aereo'), m('cajonera', 80, 'aereo-abierto'), m('encimera', 80, 'campana')] } },
      { clave: 'lineal-chica', nombre: '2 m, compacta', filas: { a: [m('lavaplatos', 80, 'aereo'), m('cocina', 60, 'campana'), m('cajonera', 60, 'aereo')] } },
      { clave: 'lineal-ventana', nombre: '3,1 m con ventana', filas: { a: [m('refrigerador', 70), m('cajonera', 45, 'aereo'), m('lavaplatos', 90), m('encimera', 60, 'campana'), m('base', 45, 'aereo')] }, ventanas: { a: ventana(115, 90) } },
    ],
  },
  {
    clave: 'cocina-l', nombre: 'Cocina en L', articulo: 'una cocina en L', ambiente: 'Cocina',
    filas: [muroCocina('a', 'Muro principal'), muroCocina('b', 'Muro lateral'), muroCocina('c', 'Muro lateral')],
    alto: ALTO_COCINA, fondo: FONDO_COCINA, opciones: { lado: 'izq' }, cubierta: true, ventanas: true,
    materiales: { frentes: 'gris-grafito', aereos: 'blanco', cubierta: { linea: 'cuarzo', diseno: 'blanco-absoluto' }, tirador: { modelo: 'perfil-j', acabado: 'negro-mate' } },
    modelos: [
      { clave: 'l-3x2', nombre: '3 × 2 m', filas: { a: [m('base', 45, 'aereo'), m('cocina', 60, 'campana'), m('cajonera', 45, 'aereo', 3), m('libre', 60)], b: [m('base', 30, 'aereo'), m('lavaplatos', 80, 'aereo')] } },
      { clave: 'l-torre', nombre: '3,4 × 2,4 m con torre', filas: { a: [m('cajonera', 60, 'aereo'), m('cocina', 60, 'campana'), m('base', 70, 'aereo'), m('torre', 60)], b: [m('base', 70, 'aereo'), m('lavaplatos', 80, 'aereo')] } },
      { clave: 'l-ventana', nombre: '2,8 × 2,2 m con ventana', filas: { a: [m('cajonera', 60, 'aereo'), m('encimera', 60, 'campana'), m('refrigerador', 70)], b: [m('base', 50), m('lavaplatos', 80)] }, ventanas: { b: ventana(50, 80) } },
      { clave: 'l-derecha', nombre: '3 × 2 m, esquina a la derecha', opciones: { lado: 'der' }, filas: { a: [m('refrigerador', 70), m('cajonera', 80, 'aereo'), m('cocina', 60, 'campana')], c: [m('lavaplatos', 80), m('base', 30)] }, ventanas: { c: ventana(90, 80) } },
    ],
  },
  {
    clave: 'cocina-u', nombre: 'Cocina en U', articulo: 'una cocina en U', ambiente: 'Cocina',
    filas: [muroCocina('a', 'Muro del fondo', [210, 450]), muroCocina('b', 'Muro izquierdo'), muroCocina('c', 'Muro derecho')],
    alto: ALTO_COCINA, fondo: FONDO_COCINA, opciones: {}, cubierta: true, ventanas: true,
    materiales: { frentes: 'verde-boreal', aereos: 'blanco', cubierta: { linea: 'cuarzo', diseno: 'calacatta-soft' }, tirador: { modelo: 'barra-tubular', acabado: 'negro-mate' } },
    modelos: [
      { clave: 'u-torre', nombre: '3,6 × 2,7 m con torre de horno', filas: { a: [m('base', 45, 'aereo'), m('lavaplatos', 90), m('base', 45, 'aereo')], b: [m('torre-refri', 80), m('torre-horno', 60), m('base', 40, 'aereo')], c: [m('encimera', 90, 'campana'), m('cajonera', 90, 'aereo')] }, ventanas: { a: ventana(135, 90) } },
      { clave: 'u-ventana', nombre: '2,6 × 2,4 m con ventana', filas: { a: [m('lavaplatos', 80)], b: [m('refrigerador', 70), m('cajonera', 80, 'aereo')], c: [m('encimera', 60, 'campana'), m('cajonera', 90, 'aereo')] }, ventanas: { a: ventana(90, 80) } },
    ],
  },
  {
    clave: 'cocina-paralela', nombre: 'Cocina de dos muros', articulo: 'una cocina de dos muros enfrentados', ambiente: 'Cocina',
    filas: [muroCocina('b', 'Muro izquierdo'), muroCocina('c', 'Muro derecho')],
    alto: ALTO_COCINA, fondo: { nombre: 'Ancho del pasillo', limites: [90, 160], normal: 110 }, opciones: {}, cubierta: true, ventanas: true,
    materiales: { frentes: 'blanco', aereos: 'roble-santana', cubierta: { linea: 'cuarzo', diseno: 'blanco-absoluto' }, tirador: { modelo: 'barra-cuadrada', acabado: 'negro-mate' } },
    modelos: [
      { clave: 'paralela-ventana', nombre: '2,6 m por lado, ventana al fondo', filas: { b: [m('base', 60, 'aereo'), m('encimera', 60, 'campana'), m('cajonera', 60, 'aereo'), m('torre-refri', 80)], c: [m('base', 60, 'aereo'), m('lavaplatos', 80, 'aereo'), m('cajonera', 60, 'aereo'), m('base', 60, 'aereo')] }, ventanas: { a: ventana(65, 100) } },
      { clave: 'paralela-angosta', nombre: '2 m por lado, pasillo de 90 cm', fondo: 90, filas: { b: [m('base', 50, 'aereo'), m('lavaplatos', 80, 'aereo'), m('refrigerador', 70)], c: [m('cajonera', 70, 'aereo'), m('cocina', 60, 'campana'), m('base', 70, 'aereo')] } },
    ],
  },
  {
    clave: 'cocina-peninsula', nombre: 'Cocina con península', articulo: 'una cocina con península', ambiente: 'Cocina',
    filas: [muroCocina('a', 'Muro'), peninsula('b'), peninsula('c')],
    alto: ALTO_COCINA, fondo: FONDO_COCINA, opciones: { lado: 'der', barra: false }, cubierta: true, ventanas: true,
    materiales: { frentes: 'gris-grafito', aereos: 'roble-santana', cubierta: { linea: 'cuarzo', diseno: 'calacatta-soft' }, tirador: { modelo: 'perfil-j', acabado: 'negro-mate' } },
    modelos: [
      { clave: 'peninsula-barra', nombre: '3 m con barra', opciones: { barra: true }, filas: { a: [m('refrigerador', 70), m('cajonera', 50, 'aereo'), m('encimera', 60, 'campana'), m('base', 30, 'aereo')], c: [m('base', 60), m('cajonera', 60)] } },
      { clave: 'peninsula-ventana', nombre: '3,3 m con ventana', filas: { a: [m('torre', 60), m('encimera', 60, 'campana'), m('cajonera', 40, 'aereo'), m('lavaplatos', 80)], c: [m('cajonera', 60), m('abierto', 40)] }, ventanas: { a: ventana(160, 80) } },
      { clave: 'peninsula-lavaplatos', nombre: 'A la izquierda, con lavaplatos', opciones: { lado: 'izq', barra: true }, filas: { a: [m('base', 45, 'aereo'), m('cocina', 60, 'campana'), m('cajonera', 45, 'aereo'), m('refrigerador', 70)], b: [m('base', 50), m('lavaplatos', 80)] } },
    ],
  },
  {
    clave: 'cocina-isla', nombre: 'Cocina con isla', articulo: 'una cocina con isla', ambiente: 'Cocina',
    filas: [
      muroCocina('a', 'Muro'),
      { id: 'isla', nombre: 'Isla', largo: [120, 300], modulos: MODULOS_ISLA, relleno: 'base', arriba: [] },
    ],
    alto: ALTO_COCINA, fondo: FONDO_COCINA, opciones: { barra: false }, cubierta: true, ventanas: true,
    materiales: { frentes: 'blanco', aereos: 'roble-santana', cubierta: { linea: 'cuarzo', diseno: 'calacatta-soft' }, tirador: { modelo: 'barra-cuadrada', acabado: 'negro-mate' } },
    modelos: [
      { clave: 'isla-180', nombre: '3 m con isla de 1,8 m', filas: { a: [m('torre', 60), m('cajonera', 45, 'aereo'), m('encimera', 80, 'campana'), m('base', 45, 'aereo'), m('refrigerador', 70)], isla: [m('cajonera', 50), m('lavaplatos', 80), m('cajonera', 50)] } },
      { clave: 'isla-barra', nombre: 'Isla con barra', opciones: { barra: true }, filas: { a: [m('base', 60, 'aereo'), m('lavaplatos', 80, 'aereo'), m('cocina', 60, 'campana'), m('cajonera', 70, 'aereo'), m('refrigerador', 70)], isla: [m('cajonera', 60), m('base', 80), m('abierto', 60)] } },
      { clave: 'isla-ventana', nombre: 'Isla con ventana', opciones: { barra: true }, filas: { a: [m('refrigerador', 70), m('cajonera', 60, 'aereo'), m('lavaplatos', 90), m('base', 40, 'aereo'), m('torre-horno', 60)], isla: [m('cajonera', 50), m('encimera', 80), m('cajonera', 50)] }, ventanas: { a: ventana(130, 90) } },
    ],
  },
  {
    clave: 'torre-despensa', nombre: 'Torre o despensa', articulo: 'una torre o despensa', ambiente: 'Cocina',
    filas: [{ id: 'a', nombre: 'Muro', largo: [40, 300], modulos: ['torre', 'torre-horno', 'torre-refri', 'libre'], relleno: 'torre', arriba: [] }],
    alto: { nombre: 'Alto', limites: [200, 240], normal: 220 }, fondo: { nombre: 'Fondo', limites: [40, 60], normal: 60 }, opciones: {}, cubierta: false,
    materiales: { frentes: 'olmo-alpino', tirador: { modelo: 'barra-cuadrada', acabado: 'negro-mate' } },
    modelos: [
      { clave: 'despensa-60', nombre: 'Despensa de 60 cm', filas: { a: [m('torre', 60)] } },
      { clave: 'torre-horno', nombre: 'Horno y microondas', filas: { a: [m('torre-horno', 60), m('torre', 60)] } },
      { clave: 'torre-refrigerador', nombre: 'Para refrigerador', filas: { a: [m('torre-refri', 80), m('torre', 60)] } },
    ],
  },
  {
    clave: 'closet', nombre: 'Clóset con puertas', articulo: 'un clóset', ambiente: 'Dormitorio',
    filas: [{ id: 'a', nombre: 'Muro', largo: [60, 300], modulos: MODULOS_ROPA, relleno: 'colgador', arriba: [] }],
    alto: { nombre: 'Alto', limites: [200, 260], normal: 240 }, fondo: { nombre: 'Fondo', limites: [55, 60], normal: 60 },
    opciones: { puertas: 'batientes', espesor: 15 }, cubierta: false,
    materiales: { frentes: 'blanco', tirador: { modelo: 'barra-tubular', acabado: 'negro-mate' } },
    modelos: [
      { clave: 'closet-2m', nombre: '2 cuerpos, 2 m', filas: { a: [m('cajones', 100, undefined, 2), m('colgador', 100)] } },
      { clave: 'closet-3-cuerpos', nombre: '3 cuerpos con cajonera', filas: { a: [m('colgador', 90), m('cajones', 80, undefined, 4), m('estantes', 90)] } },
      { clave: 'closet-correderas', nombre: 'Correderas, 2,4 m', opciones: { puertas: 'correderas' }, filas: { a: [m('colgador', 80), m('cajones', 80), m('estantes', 80)] } },
      { clave: 'closet-tv', nombre: 'Muro a muro con TV, 3 m', filas: { a: [m('doble-barra', 90), m('tv', 120), m('cajones-repisas', 90)] } },
    ],
  },
  {
    clave: 'walk-in', nombre: 'Walk-in clóset', articulo: 'un walk-in clóset', ambiente: 'Dormitorio',
    filas: [
      { id: 'a', nombre: 'Muro principal', largo: [60, 400], modulos: MODULOS_ROPA, relleno: 'colgador', arriba: [] },
      { id: 'b', nombre: 'Muro lateral', largo: [130, 400], modulos: MODULOS_ROPA, relleno: 'colgador', arriba: [] },
    ],
    alto: { nombre: 'Alto', limites: [200, 260], normal: 240 }, fondo: { nombre: 'Fondo', limites: [45, 60], normal: 50 },
    opciones: { enL: false, espesor: 18 }, cubierta: false,
    materiales: { frentes: 'blanco', cuerpo: 'roble-santana', tirador: { modelo: 'barra-tubular', acabado: 'negro-mate' } },
    modelos: [
      { clave: 'walk-in-muro', nombre: 'Un muro, 2,4 m', filas: { a: [m('doble-barra', 90), m('cajones', 80), m('estantes', 70)] } },
      { clave: 'walk-in-l', nombre: 'En L', opciones: { enL: true }, filas: { a: [m('colgador', 90), m('cajones', 90)], b: [m('estantes', 60), m('doble-barra', 90)] } },
    ],
  },
  {
    clave: 'escritorio', nombre: 'Escritorio', articulo: 'un escritorio', ambiente: 'Dormitorio',
    filas: [{ id: 'a', nombre: 'Ancho', largo: [80, 200], modulos: ['puesto', 'cajonera', 'base', 'abierto'], relleno: 'puesto', arriba: ['repisa', 'aereo', 'aereo-abierto'] }],
    alto: { nombre: 'Alto', limites: [75, 75], normal: 75 }, fondo: { nombre: 'Fondo', limites: [50, 70], normal: 60 }, opciones: {}, cubierta: false,
    materiales: { frentes: 'blanco', cuerpo: 'olmo-alpino', tirador: { modelo: 'boton-redondo', acabado: 'negro-mate' } },
    modelos: [
      { clave: 'escritorio-120', nombre: '1,2 m con cajonera', filas: { a: [m('puesto', 80), m('cajonera', 40)] } },
      { clave: 'escritorio-repisas', nombre: '1,4 m con repisas', filas: { a: [m('puesto', 90, 'repisa'), m('cajonera', 50, 'repisa')] } },
    ],
  },
  {
    clave: 'mueble-tv', nombre: 'Mueble de TV', articulo: 'un mueble de TV', ambiente: 'Living',
    filas: [{ id: 'a', nombre: 'Ancho', largo: [100, 300], modulos: ['base', 'cajonera', 'abierto', 'libre'], relleno: 'base', arriba: ['aereo', 'aereo-abierto', 'repisa'] }],
    alto: { nombre: 'Alto', limites: [40, 60], normal: 50 }, fondo: { nombre: 'Fondo', limites: [35, 45], normal: 40 }, opciones: { panel: false }, cubierta: false,
    materiales: { frentes: 'nogal-amazonico', cuerpo: 'gris-grafito', tirador: { modelo: 'tirador-oculto', acabado: 'negro-mate' } },
    modelos: [
      { clave: 'tv-rack', nombre: 'Rack de 1,8 m', filas: { a: [m('cajonera', 60, undefined, 2), m('abierto', 60), m('cajonera', 60, undefined, 2)] } },
      { clave: 'tv-panel', nombre: '2,4 m con panel', opciones: { panel: true }, filas: { a: [m('base', 80), m('abierto', 80), m('base', 80)] } },
    ],
  },
  {
    clave: 'repisas', nombre: 'Repisas', articulo: 'unas repisas', ambiente: 'Living',
    filas: [{ id: 'a', nombre: 'Ancho', largo: [30, 300], modulos: ['flotantes', 'columna', 'libre'], relleno: 'flotantes', arriba: [] }],
    alto: { nombre: 'Separación entre repisas', limites: [25, 50], normal: 35 }, fondo: { nombre: 'Fondo', limites: [20, 30], normal: 25 }, opciones: {}, cubierta: false,
    materiales: { frentes: 'roble-santana', tirador: { modelo: 'tirador-oculto', acabado: 'negro-mate' } },
    modelos: [
      { clave: 'repisas-3', nombre: '3 repisas de 80 cm', filas: { a: [m('flotantes', 80)] } },
      { clave: 'repisas-columnas', nombre: '2 columnas', filas: { a: [m('columna', 40), m('flotantes', 80), m('columna', 40)] } },
    ],
  },
  {
    clave: 'recibidor', nombre: 'Recibidor', articulo: 'un recibidor', ambiente: 'Entrada',
    filas: [{ id: 'a', nombre: 'Ancho', largo: [60, 200], modulos: ['cajonera', 'base', 'abierto', 'libre'], relleno: 'base', arriba: ['repisa'] }],
    alto: { nombre: 'Alto', limites: [75, 100], normal: 85 }, fondo: { nombre: 'Fondo', limites: [30, 40], normal: 35 }, opciones: { panel: false }, cubierta: false,
    materiales: { frentes: 'uyuni', cuerpo: 'roble-santana', tirador: { modelo: 'boton-redondo', acabado: 'negro-mate' } },
    modelos: [
      { clave: 'recibidor-cajones', nombre: '1 m con cajones', filas: { a: [m('cajonera', 50, undefined, 2), m('abierto', 50)] } },
      { clave: 'recibidor-panel', nombre: '1,2 m con panel y repisa', opciones: { panel: true }, filas: { a: [m('base', 60, 'repisa'), m('cajonera', 60, 'repisa')] } },
    ],
  },
];

export const mueble = (clave: TipoMueble): DefMueble => MUEBLES.find((x) => x.clave === clave)!;

/** Lo que puede llevar arriba un módulo de esa fila. */
export function arribasPara(fila: DefFila, tipo: TipoModulo): Arriba[] {
  if (SIN_ARRIBA.includes(tipo)) return [];
  return fila.arriba.filter((a) => a !== 'campana' || CON_CAMPANA.includes(tipo));
}
