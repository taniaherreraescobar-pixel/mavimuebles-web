// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// Mientras no haya dominio propio, la web vive en *.vercel.app.
// SITE_URL se define en Vercel cuando exista la URL definitiva.
const site = process.env.SITE_URL ?? 'https://mavimuebles.vercel.app';

export default defineConfig({
  site,
  output: 'static',
  adapter: vercel(),
});
