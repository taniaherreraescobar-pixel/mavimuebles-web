// @ts-check
import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

import { urlDelSitio } from './src/lib/sitio.ts';

// Mientras no haya dominio propio, la web vive en *.vercel.app (la dirección que asigna Vercel).
// SITE_URL se define en Vercel cuando exista el dominio definitivo.
const site = urlDelSitio(process.env);

// Páginas que no van al sitemap: las propuestas privadas de cada cliente, la 404
// y /opiniones mientras no haya testimonios (esa página queda con noindex).
const testimonios = JSON.parse(readFileSync(new URL('./src/data/testimonios.json', import.meta.url), 'utf8'));
const fueraDelSitemap = ['/propuesta/', '/404'];
if (testimonios.length === 0) fueraDelSitemap.push('/opiniones');

export default defineConfig({
  site,
  output: 'static',
  adapter: vercel(),
  integrations: [
    sitemap({
      filter: (pagina) => !fueraDelSitemap.some((ruta) => new URL(pagina).pathname.startsWith(ruta)),
    }),
  ],
  vite: {
    // three.js pesa ~600 kB sin comprimir (~150 kB comprimido). Solo se descarga cuando un
    // visor 3D aparece en pantalla, así que el aviso de "chunk grande" no aplica.
    build: { chunkSizeWarningLimit: 700 },
  },
});
