import datos from '../data/proyectos.json';

export type TipoProyecto = 'cocina' | 'closet' | 'otro';

/**
 * Un trabajo real de MaviMuebles. Las rutas de `fotos` y `antes` son
 * relativas a src/assets/proyectos (las genera scripts/optimizar-fotos.mjs).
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

export const destacados = () => PROYECTOS.filter((p) => p.destacado);

export const porTipo = (tipo: TipoProyecto) => PROYECTOS.filter((p) => p.tipo === tipo);
