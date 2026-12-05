/**
 * Datos de una propuesta por cliente (src/data/propuestas/<codigo>.json). La página
 * /propuesta/<codigo> solo lee este archivo; el modelo 3D y las imágenes van en
 * public/propuestas/<codigo>/.
 *
 * Coordenadas en cm, como en el levantamiento: x de muro A (0) a muro B (ancho);
 * y de muro D (0) a muro C (largo); z = altura desde el piso.
 */

export type Muro = 'A' | 'B' | 'C' | 'D';
export type GrupoTerminacion = 'frente' | 'cubierta' | 'tiradores';
export type Eleccion = Record<GrupoTerminacion, string>;
export type Rango = [number, number];

export type Imagen = {
  archivo: string;
  /** true si la imagen se generó con IA: se rotula como referencial. */
  ia: boolean;
  etiqueta: string;
  titulo: string;
  texto: string;
};

export type Modulo = {
  nombre: string;
  muro: string;
  /** Ancho, fondo y alto en cm (texto cuando la medida no es un número, como "45/58"). */
  medidas: [number | string, number | string, number | string];
  notas: string;
  /** Código a mostrar si no es la clave (por ejemplo "—" para un artefacto). */
  codigo?: string;
};

export type Opcion = {
  id: string;
  nombre: string;
  aspereza: number;
  metal?: number;
  color?: string;
  /** Madera: color base y color de la veta. */
  madera?: [string, string];
  /** Piedra: color base y colores del grano. */
  grano?: [string, string[]];
};

export type Terminacion = { titulo: string; material: string; inicial: string; opciones: Opcion[] };

export type Camara = { id: string; nombre: string; posicion: [number, number, number]; mira: [number, number, number] };

export type Vano = {
  nombre: string;
  tipo: 'puerta' | 'vano' | 'ventana';
  /** Tramo a lo largo del muro, medido como en el plano (x para C y D, y para A y B). */
  desde: number;
  hasta: number;
  abajo: number;
  arriba: number;
  /** Puertas: hacia dónde abre la hoja, dibujada en la planta. */
  abre?: 'afuera';
  nota?: string;
};

export type TipoElemento = 'refrigerador' | 'base' | 'cubierta' | 'artefacto' | 'artefacto-claro' | 'lavaplatos' | 'aereo' | 'trasera';

export type Elemento = {
  id?: string;
  tipo: TipoElemento;
  x: Rango;
  y: Rango;
  z: Rango;
  frente?: 'puerta' | 'puertas2' | 'cajones3' | 'abatible';
  /** Lado del tirador en puertas de una hoja (por defecto, derecha). */
  tirador?: 'izq';
  /** Se ve también en el recinto vacío (por ejemplo, el refrigerador existente). */
  siempre?: boolean;
  /** Alzados donde aparece aunque no toque el muro. */
  mostrarEn?: Muro[];
  /** Se dibuja en la planta aunque esté sobre la cubierta (encimera). */
  enPlanta?: boolean;
  /** Se dibuja en la planta como proyección punteada (aéreos, campana). */
  proyeccion?: boolean;
  /** Texto a mostrar en el alzado en lugar del id. */
  rotulo?: string;
};

/** Cota entre dos puntos, en cm. `propuesta`: solo se ve con los muebles. */
export type Cota = { de: [number, number]; a: [number, number]; texto: string; propuesta?: boolean };
export type Texto = {
  texto: string;
  x: number;
  y: number;
  clase?: 'titulo' | 'suave' | 'normal' | 'refrigerador';
  propuesta?: boolean;
  /** Alinea el texto a la izquierda del punto (por defecto, centrado). */
  inicio?: boolean;
};

export type Propuesta = {
  codigo: string;
  titulo: string;
  descripcion: string;
  cajetin: [string, string][];
  galeria: Imagen[];
  modelo: string;
  camaras: Camara[];
  /** Puertas, cajones y abatibles del modelo: giro (radianes) o desplazamiento (m) al abrir. */
  movimientos: Record<string, { ry?: number; rz?: number; px?: number }>;
  /** Qué nodos del modelo forman cada módulo: [expresión regular, módulo]. */
  grupos: [string, string][];
  terminaciones: Record<GrupoTerminacion, Terminacion>;
  modulos: Record<string, Modulo>;
  orden: string[];
  recinto: { ancho: number; largo: number; alto: number; muro: number };
  muros: Record<Muro, { largo: number; nombre: string; vista: string }>;
  vanos: Partial<Record<Muro, Vano>>;
  elementos: Elemento[];
  planta: {
    cotas: Cota[];
    textos: Texto[];
    etiquetas: [string, number, number][];
    /** Quemadores y desagüe: [x, y, radio en px, 'claro' | 'tinta']. */
    circulos: [number, number, number, 'claro' | 'tinta'][];
    letras: [Muro, number, number][];
  };
  alzados: Partial<Record<Muro, { cotas: Cota[] }>>;
  cotas3d: { recinto: [number[], number[], string][]; propuesta: [number[], number[], string][]; etiquetas: [string, number[]][] };
  notas: { titulo: string; items: string[] }[];
  despieceNota: string;
  medidasRecinto: [string, string, string][];
  pie: string;
};

const GRUPOS: GrupoTerminacion[] = ['frente', 'cubierta', 'tiradores'];
const ROTULO_IA = 'Imagen IA · referencial';

/** Revisa que la propuesta se pueda mostrar sin errores. Devuelve la lista de problemas. */
export function validarPropuesta(p: Propuesta): string[] {
  const problemas: string[] = [];
  for (const g of p.galeria) {
    if (g.ia && !g.etiqueta.includes(ROTULO_IA)) {
      problemas.push(`La imagen ${g.archivo} es IA y su etiqueta no dice "${ROTULO_IA}".`);
    }
  }
  for (const k of p.orden) {
    if (!p.modulos[k]) problemas.push(`El despiece nombra el módulo ${k}, que no está en "modulos".`);
  }
  for (const grupo of GRUPOS) {
    const t = p.terminaciones[grupo];
    if (!t) {
      problemas.push(`Falta la terminación ${grupo}.`);
      continue;
    }
    if (!t.opciones.some((o) => o.id === t.inicial)) {
      problemas.push(`La terminación inicial "${t.inicial}" de ${grupo} no está entre sus opciones.`);
    }
  }
  for (const [, modulo] of p.grupos) {
    if (!p.modulos[modulo]) problemas.push(`El grupo del modelo apunta al módulo ${modulo}, que no está en "modulos".`);
  }
  if (p.camaras.length === 0) problemas.push('Falta al menos una cámara.');
  return problemas;
}

export function eleccionInicial(p: Propuesta): Eleccion {
  return { frente: p.terminaciones.frente.inicial, cubierta: p.terminaciones.cubierta.inicial, tiradores: p.terminaciones.tiradores.inicial };
}

export function nombreOpcion(p: Propuesta, grupo: GrupoTerminacion, id: string): string {
  return p.terminaciones[grupo].opciones.find((o) => o.id === id)?.nombre ?? id;
}

/** Mensaje de WhatsApp para confirmar la propuesta con las terminaciones elegidas. */
export function mensajePropuesta(p: Propuesta, eleccion: Eleccion): string {
  const mueble = p.titulo.charAt(0).toLowerCase() + p.titulo.slice(1);
  return [
    `Hola, revisé la propuesta de mi ${mueble} y quiero confirmarla.`,
    '',
    ...GRUPOS.map((g) => `${p.terminaciones[g].titulo}: ${nombreOpcion(p, g, eleccion[g])}`),
    '',
    `Código: ${p.codigo}`,
  ].join('\n');
}
