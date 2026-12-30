import datos from '../data/proyectos.json';

export type TipoProyecto = 'cocina' | 'closet' | 'otro';

/**
 * Un trabajo real de MaviMuebles. Las rutas de `fotos` y `antes` son
 * relativas a src/assets/proyectos (las genera herramientas/fotos/limpiar.py).
 */
export type Proyecto = {
  slug: string;
  titulo: string;
  tipo: TipoProyecto;
  comuna?: string;
  fotos: string[];
  antes?: string;
  destacado: boolean;
};

export const PROYECTOS = datos as Proyecto[];

/** Los mejores trabajos: son los que van en el inicio. */
export const destacados = () => PROYECTOS.filter((p) => p.destacado);

export const porTipo = (tipo: TipoProyecto) => PROYECTOS.filter((p) => p.tipo === tipo);

/** Para las otras páginas: primero los trabajos que no están en el inicio. */
export const otrosPrimero = (lista: Proyecto[]) => [
  ...lista.filter((p) => !p.destacado),
  ...lista.filter((p) => p.destacado),
];

/** Texto alternativo de una foto: el título, y cuál es si hay varias. */
export function altFoto(p: Proyecto, indice: number): string {
  return p.fotos.length > 1 ? `${p.titulo}, foto ${indice + 1} de ${p.fotos.length}` : p.titulo;
}

const NOMBRES_TIPO: { tipo: TipoProyecto; texto: string }[] = [
  { tipo: 'cocina', texto: 'Cocinas' },
  { tipo: 'closet', texto: 'Clósets' },
  { tipo: 'otro', texto: 'Otros' },
];

/** Filtros de la galería: solo los tipos presentes. Con un solo tipo no hay filtros. */
export function filtrosDisponibles(lista: Proyecto[]) {
  const presentes = NOMBRES_TIPO.filter((n) => lista.some((p) => p.tipo === n.tipo));
  return presentes.length > 1 ? presentes : [];
}
