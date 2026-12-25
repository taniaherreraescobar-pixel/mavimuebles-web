/**
 * Las cocinas que se muestran en los renders: 8 distribuciones, cada una con una ventana distinta.
 * Todo va en centímetros. En planta, x crece hacia la derecha e y hacia el muro del fondo (N); quien mira está abajo (S).
 * Las alturas, los fondos y el reparto de puertas son los mismos del diseñador de la web.
 */
import {
  ALTO_BASE,
  ALTO_INFERIOR_AEREO,
  ALTO_SUPERIOR_AEREO,
  FONDO_AEREO,
  FONDO_BAJO,
  ZOCALO,
} from '../../src/lib/configurador/cocina';
import {
  ACABADOS_TIRADOR,
  type Cubierta,
  DISENOS_CUBIERTA,
  LINEAS_CUBIERTA,
  melamina,
  type Tirador,
} from '../../src/lib/materiales';

export type Bajo =
  | { tipo: 'puertas' | 'cajones' | 'lavaplatos' | 'refrigerador' | 'despensa' | 'torre-horno'; ancho: number }
  | { tipo: 'encimera'; ancho: number; horno?: boolean; gas?: boolean };
export type Aereo = { tipo: 'puertas' | 'campana' | 'abierto'; ancho: number };
export type Muro = 'N' | 'W' | 'E';

/** Una fila de muebles. En un muro, `desde` se mide de izquierda a derecha mirando ese muro. */
export type Tramo = {
  id: string;
  /** Muro en que se apoya, o su lugar y giro si está suelta (isla, península). */
  lugar: Muro | { x: number; y: number; giro: number };
  desde: number;
  bajos: Bajo[];
  aereosDesde?: number;
  aereos?: Aereo[];
  /** La cubierta sigue sobre la esquina: hasta el muro vecino o hasta topar con la otra cubierta. */
  cubierta?: { izq?: number; der?: number };
  /** Vuelo de la cubierta hacia atrás, para sentarse. */
  barra?: number;
  /** Cubierta que baja hasta el piso en los costados. */
  cascada?: boolean;
};

export type Ventana = { muro: Muro; desde: number; ancho: number; altura: number; alto: number; hojas?: number };
export type Objeto = { que: string; tramo: string; u: number; v?: number; z?: number; giro?: number; escala?: number };
export type Camara = { x: number; y: number; z: number; miraX: number; miraY: number; campo: number; sube: number };

export type Distribucion = {
  clave: string;
  nombre: string;
  ventana: string;
  sala: { ancho: number; fondo: number; alto: number; frente: number };
  ventanas: Ventana[];
  tramos: Tramo[];
  colores: { bajos: string; aereos: string; torres: string; cubierta: Cubierta; tirador: Tirador };
  piso: 'madera' | 'porcelanato' | 'porcelanato-claro';
  salpicadero: { tipo: 'metro' | 'metro-verde' | 'cubierta'; alto: number };
  marco: 'negro' | 'blanco';
  afuera: { imagen: string; giro: number };
  sol: { giro: number; alto: number; fuerza: number };
  /** Ajuste de luz de la foto, en pasos de cámara. */
  exposicion?: number;
  objetos: Objeto[];
  pisos: number[][];
  camara: { alta: Camara; ancha: Camara };
};

const gola = (acabado = 'negro-mate'): Tirador => ({ modelo: 'gola-j', acabado });
const barra = (acabado: string): Tirador => ({ modelo: 'barra-tubular', acabado });
const cuarzo = (diseno: string): Cubierta => ({ linea: 'cuarzo', diseno });

export const DISTRIBUCIONES: Distribucion[] = [
  {
    clave: 'compacta',
    nombre: 'Compacta',
    ventana: 'Ventana alargada entre los muebles',
    sala: { ancho: 240, fondo: 260, alto: 240, frente: 260 },
    ventanas: [{ muro: 'N', desde: 75, ancho: 100, altura: 99, alto: 45, hojas: 2 }],
    tramos: [
      {
        id: 'n',
        lugar: 'N',
        desde: 0,
        bajos: [
          { tipo: 'refrigerador', ancho: 70 },
          { tipo: 'lavaplatos', ancho: 60 },
          { tipo: 'cajones', ancho: 50 },
          { tipo: 'encimera', ancho: 60, horno: true },
        ],
        aereosDesde: 70,
        aereos: [
          { tipo: 'puertas', ancho: 55 },
          { tipo: 'puertas', ancho: 55 },
          { tipo: 'campana', ancho: 60 },
        ],
      },
    ],
    colores: { bajos: 'olmo-alpino', aereos: 'blanco', torres: 'olmo-alpino', cubierta: cuarzo('blanco-perla'), tirador: gola() },
    piso: 'porcelanato-claro',
    salpicadero: { tipo: 'cubierta', alto: 60 },
    marco: 'negro',
    afuera: { imagen: 'suburban_garden', giro: 50 },
    sol: { giro: 28, alto: 38, fuerza: 13 },
    exposicion: 0.8,
    objetos: [
      { que: 'planta-chica', tramo: 'n', u: 168, v: 16 },
      { que: 'tabla', tramo: 'n', u: 150, v: 34, giro: 12 },
      { que: 'limones', tramo: 'n', u: 150, v: 34 },
    ],
    pisos: [],
    camara: {
      alta: { x: 150, y: -150, z: 138, miraX: 122, miraY: 260, campo: 42, sube: 0.02 },
      ancha: { x: 165, y: -120, z: 138, miraX: 118, miraY: 260, campo: 62, sube: -0.03 },
    },
  },
  {
    clave: 'lineal',
    nombre: 'Lineal',
    ventana: 'Ventana sobre el lavaplatos',
    sala: { ancho: 360, fondo: 300, alto: 240, frente: 280 },
    ventanas: [{ muro: 'N', desde: 100, ancho: 115, altura: 108, alto: 100, hojas: 2 }],
    tramos: [
      {
        id: 'n',
        lugar: 'N',
        desde: 0,
        bajos: [
          { tipo: 'refrigerador', ancho: 75 },
          { tipo: 'puertas', ancho: 45 },
          { tipo: 'lavaplatos', ancho: 80 },
          { tipo: 'cajones', ancho: 60 },
          { tipo: 'encimera', ancho: 60, horno: true, gas: true },
          { tipo: 'puertas', ancho: 40 },
        ],
        aereosDesde: 220,
        aereos: [
          { tipo: 'puertas', ancho: 40 },
          { tipo: 'campana', ancho: 60 },
          { tipo: 'puertas', ancho: 40 },
        ],
      },
    ],
    colores: { bajos: 'gris-grafito', aereos: 'blanco', torres: 'gris-grafito', cubierta: cuarzo('blanco-perla'), tirador: gola() },
    piso: 'madera',
    salpicadero: { tipo: 'metro', alto: 60 },
    marco: 'negro',
    afuera: { imagen: 'suburban_garden', giro: 38 },
    sol: { giro: -32, alto: 40, fuerza: 13 },
    objetos: [
      { que: 'planta', tramo: 'n', u: 97, v: 20 },
      { que: 'tabla-parada', tramo: 'n', u: 238, v: 5 },
      { que: 'jarro', tramo: 'n', u: 218, v: 16 },
      { que: 'olla', tramo: 'n', u: 276, v: 20, z: 5 },
      { que: 'frutero', tramo: 'n', u: 341, v: 30 },
    ],
    pisos: [],
    camara: {
      alta: { x: 262, y: -190, z: 140, miraX: 180, miraY: 300, campo: 47, sube: 0.02 },
      ancha: { x: 285, y: -95, z: 140, miraX: 178, miraY: 300, campo: 62, sube: -0.03 },
    },
  },
  {
    clave: 'ele-lateral',
    nombre: 'En L',
    ventana: 'Ventana al costado',
    sala: { ancho: 330, fondo: 300, alto: 240, frente: 280 },
    ventanas: [{ muro: 'W', desde: 112, ancho: 116, altura: 106, alto: 104, hojas: 2 }],
    tramos: [
      {
        id: 'n',
        lugar: 'N',
        desde: 60,
        cubierta: { izq: 60 },
        bajos: [
          { tipo: 'puertas', ancho: 30 },
          { tipo: 'cajones', ancho: 60 },
          { tipo: 'encimera', ancho: 60, horno: true },
          { tipo: 'puertas', ancho: 45 },
          { tipo: 'refrigerador', ancho: 75 },
        ],
        aereosDesde: 0,
        aereos: [
          { tipo: 'puertas', ancho: 90 },
          { tipo: 'puertas', ancho: 60 },
          { tipo: 'campana', ancho: 60 },
          { tipo: 'puertas', ancho: 45 },
        ],
      },
      {
        id: 'w',
        lugar: 'W',
        desde: 80,
        cubierta: { der: -2 },
        bajos: [
          { tipo: 'puertas', ancho: 50 },
          { tipo: 'lavaplatos', ancho: 80 },
          { tipo: 'puertas', ancho: 30 },
        ],
      },
    ],
    colores: { bajos: 'verde-boreal', aereos: 'carvalo', torres: 'verde-boreal', cubierta: cuarzo('calacatta-soft'), tirador: barra('dorado-cepillado') },
    piso: 'madera',
    salpicadero: { tipo: 'cubierta', alto: 60 },
    marco: 'blanco',
    afuera: { imagen: 'suburban_garden', giro: 105 },
    sol: { giro: 58, alto: 36, fuerza: 13 },
    objetos: [
      { que: 'planta', tramo: 'w', u: 100, v: 22 },
      { que: 'tabla-parada', tramo: 'n', u: 108, v: 5 },
      { que: 'florero', tramo: 'n', u: 30, v: 26 },
      { que: 'frutero', tramo: 'n', u: 232, v: 28 },
    ],
    pisos: [],
    camara: {
      alta: { x: 304, y: -96, z: 142, miraX: 116, miraY: 300, campo: 56, sube: 0.02 },
      ancha: { x: 285, y: -80, z: 142, miraX: 142, miraY: 300, campo: 66, sube: -0.03 },
    },
  },
  {
    clave: 'ele-esquina',
    nombre: 'En L',
    ventana: 'Ventanas en la esquina',
    sala: { ancho: 320, fondo: 320, alto: 240, frente: 280 },
    ventanas: [
      { muro: 'N', desde: 14, ancho: 122, altura: 102, alto: 106, hojas: 2 },
      { muro: 'W', desde: 146, ancho: 160, altura: 102, alto: 106, hojas: 2 },
    ],
    tramos: [
      {
        id: 'n',
        lugar: 'N',
        desde: 60,
        cubierta: { izq: 60 },
        bajos: [
          { tipo: 'puertas', ancho: 30 },
          { tipo: 'cajones', ancho: 60 },
          { tipo: 'encimera', ancho: 60, horno: true },
          { tipo: 'puertas', ancho: 35 },
          { tipo: 'refrigerador', ancho: 75 },
        ],
        aereosDesde: 150,
        aereos: [
          { tipo: 'campana', ancho: 60 },
          { tipo: 'puertas', ancho: 35 },
        ],
      },
      {
        id: 'w',
        lugar: 'W',
        desde: 90,
        cubierta: { der: -2 },
        bajos: [
          { tipo: 'cajones', ancho: 60 },
          { tipo: 'lavaplatos', ancho: 80 },
          { tipo: 'puertas', ancho: 30 },
        ],
      },
    ],
    colores: { bajos: 'nogal-amazonico', aereos: 'blanco', torres: 'nogal-amazonico', cubierta: cuarzo('blanco-absoluto'), tirador: barra('negro-mate') },
    piso: 'porcelanato-claro',
    salpicadero: { tipo: 'metro', alto: 60 },
    marco: 'negro',
    afuera: { imagen: 'suburban_garden', giro: 103 },
    sol: { giro: 40, alto: 38, fuerza: 11 },
    exposicion: -0.1,
    objetos: [
      { que: 'planta-grande', tramo: 'n', u: 30, v: 28 },
      { que: 'frutero', tramo: 'w', u: 118, v: 30 },
      { que: 'tabla-parada', tramo: 'n', u: 226, v: 5 },
      { que: 'jarro', tramo: 'n', u: 122, v: 18 },
    ],
    pisos: [],
    camara: {
      alta: { x: 286, y: -62, z: 142, miraX: 112, miraY: 320, campo: 50, sube: 0.02 },
      ancha: { x: 285, y: -65, z: 142, miraX: 130, miraY: 320, campo: 66, sube: -0.03 },
    },
  },
  {
    clave: 'paralela',
    nombre: 'En paralelo',
    ventana: 'Ventana al fondo del pasillo',
    sala: { ancho: 250, fondo: 340, alto: 240, frente: 260 },
    ventanas: [{ muro: 'N', desde: 70, ancho: 110, altura: 88, alto: 122, hojas: 2 }],
    tramos: [
      {
        id: 'w',
        lugar: 'W',
        desde: 25,
        bajos: [
          { tipo: 'despensa', ancho: 60 },
          { tipo: 'refrigerador', ancho: 75 },
          { tipo: 'torre-horno', ancho: 60 },
          { tipo: 'despensa', ancho: 60 },
          { tipo: 'despensa', ancho: 60 },
        ],
      },
      {
        id: 'e',
        lugar: 'E',
        desde: 0,
        bajos: [
          { tipo: 'puertas', ancho: 45 },
          { tipo: 'lavaplatos', ancho: 80 },
          { tipo: 'cajones', ancho: 60 },
          { tipo: 'encimera', ancho: 60, gas: true },
          { tipo: 'cajones', ancho: 70 },
        ],
        aereosDesde: 0,
        aereos: [
          { tipo: 'puertas', ancho: 45 },
          { tipo: 'puertas', ancho: 80 },
          { tipo: 'puertas', ancho: 60 },
          { tipo: 'campana', ancho: 60 },
          { tipo: 'puertas', ancho: 70 },
        ],
      },
    ],
    colores: {
      bajos: 'blanco',
      aereos: 'blanco',
      torres: 'sahara',
      cubierta: { linea: 'fintop-plus-38', diseno: 'roble-amazona' },
      tirador: barra('negro-mate'),
    },
    piso: 'porcelanato',
    salpicadero: { tipo: 'metro', alto: 60 },
    marco: 'negro',
    afuera: { imagen: 'suburban_garden', giro: 193 },
    sol: { giro: 10, alto: 34, fuerza: 13 },
    objetos: [
      { que: 'planta', tramo: 'e', u: 24, v: 26 },
      { que: 'tabla-parada', tramo: 'e', u: 160, v: 5 },
      { que: 'frutero', tramo: 'e', u: 280, v: 30 },
      { que: 'jarro', tramo: 'e', u: 136, v: 16 },
    ],
    pisos: [],
    camara: {
      alta: { x: 112, y: -128, z: 142, miraX: 130, miraY: 340, campo: 42, sube: 0.02 },
      ancha: { x: 108, y: -110, z: 142, miraX: 130, miraY: 340, campo: 70, sube: -0.02 },
    },
  },
  {
    clave: 'u',
    nombre: 'En U',
    ventana: 'Ventana al centro',
    sala: { ancho: 280, fondo: 300, alto: 240, frente: 280 },
    ventanas: [{ muro: 'N', desde: 80, ancho: 120, altura: 106, alto: 104, hojas: 2 }],
    tramos: [
      {
        id: 'n',
        lugar: 'N',
        desde: 60,
        cubierta: { izq: 60, der: 60 },
        bajos: [
          { tipo: 'puertas', ancho: 30 },
          { tipo: 'lavaplatos', ancho: 100 },
          { tipo: 'puertas', ancho: 30 },
        ],
      },
      {
        id: 'w',
        lugar: 'W',
        desde: 90,
        cubierta: { der: -2 },
        bajos: [
          { tipo: 'cajones', ancho: 60 },
          { tipo: 'encimera', ancho: 60 },
          { tipo: 'puertas', ancho: 30 },
        ],
        aereosDesde: 90,
        aereos: [
          { tipo: 'puertas', ancho: 60 },
          { tipo: 'campana', ancho: 60 },
          { tipo: 'puertas', ancho: 90 },
        ],
      },
      {
        id: 'e',
        lugar: 'E',
        desde: 60,
        cubierta: { izq: -2 },
        bajos: [
          { tipo: 'puertas', ancho: 30 },
          { tipo: 'cajones', ancho: 60 },
          { tipo: 'torre-horno', ancho: 60 },
          { tipo: 'refrigerador', ancho: 75 },
        ],
        aereosDesde: 0,
        aereos: [
          { tipo: 'puertas', ancho: 90 },
          { tipo: 'puertas', ancho: 60 },
        ],
      },
    ],
    colores: {
      bajos: 'verde-glaciar',
      aereos: 'verde-glaciar',
      torres: 'verde-glaciar',
      cubierta: { linea: 'fintop-plus-38', diseno: 'roble-amazona' },
      tirador: barra('negro-mate'),
    },
    piso: 'porcelanato-claro',
    salpicadero: { tipo: 'metro', alto: 60 },
    marco: 'negro',
    afuera: { imagen: 'suburban_garden', giro: 154 },
    sol: { giro: -22, alto: 38, fuerza: 13 },
    objetos: [
      { que: 'planta', tramo: 'n', u: 215, v: 22 },
      { que: 'florero', tramo: 'n', u: 34, v: 30 },
      { que: 'frutero', tramo: 'w', u: 118, v: 30 },
      { que: 'tabla-parada', tramo: 'e', u: 120, v: 5 },
    ],
    pisos: [],
    camara: {
      alta: { x: 150, y: -120, z: 146, miraX: 136, miraY: 300, campo: 46, sube: 0.01 },
      ancha: { x: 152, y: -80, z: 146, miraX: 136, miraY: 300, campo: 72, sube: -0.03 },
    },
  },
  {
    clave: 'peninsula',
    nombre: 'Con península',
    ventana: 'Ventana amplia',
    sala: { ancho: 560, fondo: 340, alto: 240, frente: 300 },
    ventanas: [{ muro: 'N', desde: 202, ancho: 150, altura: 104, alto: 106, hojas: 3 }],
    tramos: [
      {
        id: 'n',
        lugar: 'N',
        desde: 0,
        cubierta: { der: 60 },
        bajos: [
          { tipo: 'refrigerador', ancho: 75 },
          { tipo: 'torre-horno', ancho: 60 },
          { tipo: 'encimera', ancho: 60 },
          { tipo: 'lavaplatos', ancho: 80 },
          { tipo: 'puertas', ancho: 35 },
        ],
        aereosDesde: 135,
        aereos: [{ tipo: 'campana', ancho: 60 }],
      },
      {
        id: 'p',
        lugar: { x: 370, y: 340, giro: -90 },
        desde: 60,
        cubierta: { izq: -2 },
        barra: 30,
        bajos: [
          { tipo: 'puertas', ancho: 30 },
          { tipo: 'cajones', ancho: 60 },
          { tipo: 'puertas', ancho: 60 },
        ],
      },
    ],
    colores: { bajos: 'terracota-charyn', aereos: 'blanco', torres: 'blanco', cubierta: cuarzo('blanco-perla'), tirador: barra('negro-mate') },
    piso: 'madera',
    salpicadero: { tipo: 'metro', alto: 60 },
    marco: 'negro',
    afuera: { imagen: 'suburban_garden', giro: 20 },
    sol: { giro: 24, alto: 36, fuerza: 13 },
    objetos: [
      { que: 'planta-grande', tramo: 'n', u: 342, v: 24 },
      { que: 'frutero', tramo: 'p', u: 150, v: 24 },
      { que: 'tabla-parada', tramo: 'n', u: 206, v: 5 },
    ],
    pisos: [
      [418, 252, 90],
      [418, 186, 90],
    ],
    camara: {
      alta: { x: 492, y: -92, z: 148, miraX: 270, miraY: 330, campo: 50, sube: 0.01 },
      ancha: { x: 530, y: -40, z: 148, miraX: 250, miraY: 320, campo: 70, sube: -0.03 },
    },
  },
  {
    clave: 'isla',
    nombre: 'Con isla',
    ventana: 'Ventanal al patio',
    sala: { ancho: 460, fondo: 440, alto: 250, frente: 260 },
    ventanas: [{ muro: 'E', desde: 78, ancho: 220, altura: 2, alto: 216, hojas: 2 }],
    tramos: [
      {
        id: 'n',
        lugar: 'N',
        desde: 35,
        bajos: [
          { tipo: 'despensa', ancho: 60 },
          { tipo: 'refrigerador', ancho: 75 },
          { tipo: 'torre-horno', ancho: 60 },
          { tipo: 'lavaplatos', ancho: 80 },
          { tipo: 'encimera', ancho: 60 },
          { tipo: 'cajones', ancho: 90 },
        ],
        aereosDesde: 230,
        aereos: [
          { tipo: 'puertas', ancho: 80 },
          { tipo: 'campana', ancho: 60 },
          { tipo: 'puertas', ancho: 90 },
        ],
      },
      {
        id: 'i',
        lugar: { x: 320, y: 205, giro: 180 },
        desde: 0,
        barra: 30,
        cascada: true,
        bajos: [
          { tipo: 'cajones', ancho: 60 },
          { tipo: 'puertas', ancho: 80 },
          { tipo: 'cajones', ancho: 60 },
        ],
      },
    ],
    colores: { bajos: 'gris-grafito', aereos: 'nogal-biloba', torres: 'gris-grafito', cubierta: cuarzo('calacatta-soft'), tirador: gola() },
    piso: 'madera',
    salpicadero: { tipo: 'cubierta', alto: 60 },
    marco: 'negro',
    afuera: { imagen: 'suburban_garden', giro: 207 },
    sol: { giro: -62, alto: 34, fuerza: 7 },
    exposicion: -0.1,
    objetos: [
      { que: 'planta', tramo: 'n', u: 432, v: 26 },
      { que: 'frutero', tramo: 'i', u: 30, v: 14 },
      { que: 'tabla-parada', tramo: 'n', u: 392, v: 5 },
      { que: 'jarro', tramo: 'n', u: 243, v: 18 },
    ],
    pisos: [
      [170, 158, 0],
      [220, 158, 0],
      [270, 158, 0],
    ],
    camara: {
      alta: { x: 48, y: -80, z: 150, miraX: 300, miraY: 330, campo: 56, sube: 0.0 },
      ancha: { x: 80, y: -50, z: 150, miraX: 262, miraY: 440, campo: 74, sube: -0.03 },
    },
  },
];

// Geometría en planta ------------------------------------------------------------------

const GIRO: Record<Muro, number> = { N: 0, W: 90, E: -90 };

/** Origen y giro de un tramo: u corre a lo largo del mueble y v sale del muro hacia quien lo usa. */
export function marco(d: Distribucion, lugar: Tramo['lugar']): { x: number; y: number; giro: number } {
  if (typeof lugar !== 'string') return lugar;
  const { ancho, fondo } = d.sala;
  return { N: { x: 0, y: fondo, giro: 0 }, W: { x: 0, y: 0, giro: GIRO.W }, E: { x: ancho, y: fondo, giro: GIRO.E } }[lugar];
}

/** De (u, v) de un tramo al plano de la pieza. */
export function alPlano(m: { x: number; y: number; giro: number }, u: number, v: number): [number, number] {
  const a = (m.giro * Math.PI) / 180;
  const [c, s] = [Math.round(Math.cos(a)), Math.round(Math.sin(a))];
  return [m.x + u * c + v * s, m.y + u * s - v * c];
}

export type Caja = { tramo: string; tipo: string; nivel: 'bajo' | 'alto' | 'torre'; x0: number; y0: number; x1: number; y1: number; u0: number; ancho: number };

const TORRES = ['refrigerador', 'despensa', 'torre-horno'];

/** Todos los módulos como rectángulos vistos desde arriba. */
export function cajas(d: Distribucion): Caja[] {
  return d.tramos.flatMap((t) => {
    const m = marco(d, t.lugar);
    const caja = (tipo: string, nivel: Caja['nivel'], u0: number, ancho: number, fondo: number): Caja => {
      const [ax, ay] = alPlano(m, u0, 0);
      const [bx, by] = alPlano(m, u0 + ancho, fondo);
      return { tramo: t.id, tipo, nivel, u0, ancho, x0: Math.min(ax, bx), x1: Math.max(ax, bx), y0: Math.min(ay, by), y1: Math.max(ay, by) };
    };
    let u = t.desde;
    const bajos = t.bajos.map((b) => {
      const c = caja(b.tipo, TORRES.includes(b.tipo) ? 'torre' : 'bajo', u, b.ancho, FONDO_BAJO);
      u += b.ancho;
      return c;
    });
    let ua = t.aereosDesde ?? 0;
    const altos = (t.aereos ?? []).map((b) => {
      const c = caja(b.tipo, 'alto', ua, b.ancho, FONDO_AEREO);
      ua += b.ancho;
      return c;
    });
    return [...bajos, ...altos];
  });
}

const cruza = (a: [number, number], b: [number, number]) => a[0] < b[1] - 0.01 && b[0] < a[1] - 0.01;

/** Revisa que la cocina se pueda fabricar y usar. Devuelve lo que está mal; vacío si todo calza. */
export function revisar(d: Distribucion): string[] {
  const mal: string[] = [];
  const todas = cajas(d);
  for (const c of todas) {
    if (c.ancho > 100) mal.push(`${c.tipo} mide ${c.ancho} cm: el máximo es 100`);
    if (c.tipo === 'lavaplatos' && c.ancho < 60) mal.push('el lavaplatos necesita 60 cm o más');
    if (c.x0 < -0.01 || c.y0 < -0.01 || c.x1 > d.sala.ancho + 0.01 || c.y1 > d.sala.fondo + 0.01) mal.push(`${c.tramo}/${c.tipo} se sale de la pieza`);
  }
  todas.forEach((a, i) =>
    todas.slice(i + 1).forEach((b) => {
      const juntos = a.nivel === b.nivel || a.nivel === 'torre' || b.nivel === 'torre';
      if (juntos && cruza([a.x0, a.x1], [b.x0, b.x1]) && cruza([a.y0, a.y1], [b.y0, b.y1])) mal.push(`${a.tramo}/${a.tipo} choca con ${b.tramo}/${b.tipo}`);
    }),
  );
  for (const v of d.ventanas) {
    const largo = v.muro === 'N' ? d.sala.ancho : d.sala.fondo;
    if (v.desde < 0 || v.desde + v.ancho > largo) mal.push(`la ventana ${v.muro} no cabe en su muro`);
    if (v.altura + v.alto > d.sala.alto - 10) mal.push(`la ventana ${v.muro} llega al cielo`);
    for (const t of d.tramos.filter((x) => x.lugar === v.muro)) {
      for (const c of todas.filter((x) => x.tramo === t.id)) {
        if (!cruza([c.u0, c.u0 + c.ancho], [v.desde, v.desde + v.ancho])) continue;
        const tapa: [number, number] = c.nivel === 'torre' ? [0, 220] : c.nivel === 'alto' ? [ALTO_INFERIOR_AEREO, ALTO_SUPERIOR_AEREO] : [0, ALTO_BASE];
        if (cruza(tapa, [v.altura, v.altura + v.alto])) mal.push(`${t.id}/${c.tipo} tapa la ventana ${v.muro}`);
      }
    }
    // Un mueble del muro vecino tampoco puede quedar delante de la ventana.
    const [p, q] = [alPlano(marco(d, v.muro), v.desde, 0), alPlano(marco(d, v.muro), v.desde + v.ancho, 3)];
    for (const c of todas) {
      if (d.tramos.find((t) => t.id === c.tramo)?.lugar === v.muro) continue;
      const base = c.nivel === 'torre' ? [0, 220] : c.nivel === 'alto' ? [ALTO_INFERIOR_AEREO, ALTO_SUPERIOR_AEREO] : [0, ALTO_BASE];
      if (
        cruza([c.x0, c.x1], [Math.min(p[0], q[0]), Math.max(p[0], q[0])]) &&
        cruza([c.y0, c.y1], [Math.min(p[1], q[1]), Math.max(p[1], q[1])]) &&
        cruza(base as [number, number], [v.altura, v.altura + v.alto])
      )
        mal.push(`${c.tramo}/${c.tipo} queda delante de la ventana ${v.muro}`);
    }
  }
  const pasillo = pasilloMinimo(d);
  if (pasillo !== null && pasillo < 90) mal.push(`el pasillo mide ${pasillo} cm: lo cómodo es 90 o más`);
  if (!todas.some((c) => c.tipo === 'lavaplatos')) mal.push('falta el lavaplatos');
  if (!todas.some((c) => c.tipo === 'encimera')) mal.push('falta la encimera');
  if (!todas.some((c) => c.tipo === 'refrigerador')) mal.push('falta el refrigerador');
  for (const e of todas.filter((c) => c.tipo === 'encimera')) {
    const encima = todas.some((c) => c.tipo === 'campana' && c.tramo === e.tramo && Math.abs(c.u0 + c.ancho / 2 - e.u0 - e.ancho / 2) < 1);
    if (!encima) mal.push(`${e.tramo}/encimera no tiene la campana encima`);
  }
  return mal;
}

/** Distancia menor entre dos frentes que se miran, o null si no hay frentes enfrentados. */
export function pasilloMinimo(d: Distribucion): number | null {
  const bajos = cajas(d).filter((c) => c.nivel !== 'alto');
  const mira = (c: Caja) => ((marco(d, d.tramos.find((t) => t.id === c.tramo)!.lugar).giro % 360) + 360) % 360;
  const luces: number[] = [];
  for (const a of bajos) {
    for (const b of bajos) {
      if (mira(a) === 90 && mira(b) === 270 && cruza([a.y0, a.y1], [b.y0, b.y1])) luces.push(b.x0 - a.x1);
      if (mira(a) === 0 && mira(b) === 180 && cruza([a.x0, a.x1], [b.x0, b.x1])) luces.push(a.y0 - b.y1);
    }
  }
  return luces.length ? Math.min(...luces) : null;
}

/** Lo que necesita render.py: medidas, tonos del catálogo y lugares ya calculados. */
export function paraRender(d: Distribucion) {
  const tono = (clave: string) => {
    const m = melamina(clave);
    if (!m?.hex) throw new Error(`La melamina ${clave} no existe o no tiene tono publicado`);
    return { clave, nombre: m.nombre, familia: m.familia, hex: m.hex };
  };
  const { linea, diseno } = d.colores.cubierta;
  const l = LINEAS_CUBIERTA.find((x) => x.clave === linea);
  const c = DISENOS_CUBIERTA.find((x) => x.clave === diseno);
  if (!l?.disenos.includes(diseno) || !c) throw new Error(`La cubierta ${linea}/${diseno} no está en el catálogo`);
  const acabado = ACABADOS_TIRADOR.find((a) => a.clave === d.colores.tirador.acabado);
  if (!acabado) throw new Error(`El acabado ${d.colores.tirador.acabado} no está en el catálogo`);
  return {
    ...d,
    alturas: { base: ALTO_BASE, zocalo: ZOCALO, aereo: [ALTO_INFERIOR_AEREO, ALTO_SUPERIOR_AEREO], fondoBajo: FONDO_BAJO, fondoAereo: FONDO_AEREO },
    tramos: d.tramos.map((t) => ({ ...t, marco: marco(d, t.lugar) })),
    ventanas: d.ventanas.map((v) => ({ ...v, marco: marco(d, v.muro) })),
    tonos: { bajos: tono(d.colores.bajos), aereos: tono(d.colores.aereos), torres: tono(d.colores.torres) },
    cubierta: { ...c, material: l.material, espesor: linea === 'cuarzo' ? 3 : 3.8 },
    tirador: { ...d.colores.tirador, ...acabado, modelo: d.colores.tirador.modelo },
    cajas: cajas(d),
  };
}
