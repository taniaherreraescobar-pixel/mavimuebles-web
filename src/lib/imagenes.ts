import type { ImageMetadata } from 'astro';

// Todas las fotos de proyectos, para que Astro las optimice al construir.
const PROYECTOS = import.meta.glob<{ default: ImageMetadata }>('/src/assets/proyectos/**/*.jpg', {
  eager: true,
});
const TESTIMONIOS = import.meta.glob<{ default: ImageMetadata }>('/src/assets/testimonios/**/*.{jpg,png}', {
  eager: true,
});

function buscar(mapa: Record<string, { default: ImageMetadata }>, carpeta: string, ruta: string) {
  const m = mapa[`/src/assets/${carpeta}/${ruta}`];
  if (!m) throw new Error(`No existe la foto src/assets/${carpeta}/${ruta}`);
  return m.default;
}

/** Foto de un proyecto, con la ruta de proyectos.json (relativa a src/assets/proyectos). */
export const fotoProyecto = (ruta: string) => buscar(PROYECTOS, 'proyectos', ruta);

/** Foto de un testimonio (relativa a src/assets/testimonios). */
export const fotoTestimonio = (ruta: string) => buscar(TESTIMONIOS, 'testimonios', ruta);
