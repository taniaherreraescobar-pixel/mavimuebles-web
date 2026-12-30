/**
 * Saca imágenes fijas del visor 3D.
 *   node herramientas/renders/sacar.mjs <carpeta de salida> <pedidos.json>
 *   node herramientas/renders/sacar.mjs <carpeta de salida> --web [parte del nombre]   las imágenes que usa la web
 * pedidos.json: { "nombre": { tipo, modelo, materiales, vista, ancho, alto, tomas… }, … } (ver renders.ts)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('@playwright/test');
const [salida, archivo, filtro = ''] = process.argv.slice(2);
const raiz = new URL('../../', import.meta.url).pathname;
mkdirSync(salida, { recursive: true });

const vite = await createServer({ root: raiz, configFile: false, logLevel: 'error', server: { port: Number(process.env.PUERTO ?? 4500), hmr: false } });
await vite.listen();
const url = `${vite.resolvedUrls.local[0]}herramientas/renders/index.html`;
const navegador = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const abrir = async () => {
  const pagina = await navegador.newPage({ reducedMotion: 'reduce' });
  pagina.on('pageerror', (e) => console.error('ERROR', e.message));
  pagina.on('console', (m) => m.type() === 'error' && console.error('consola:', m.text().slice(0, 300)));
  await pagina.goto(url);
  await pagina.waitForFunction(() => 'render' in window);
  return pagina;
};
const primera = await abrir();
const pedidos = Object.entries(archivo === '--web' ? await primera.evaluate(() => window.pedidos()) : JSON.parse(readFileSync(archivo, 'utf8'))).filter(([nombre]) =>
  nombre.includes(filtro),
);
// Varias páginas a la vez: cada una dibuja con un núcleo.
const cola = [...pedidos];
await Promise.all(
  Array.from({ length: Math.min(Number(process.env.PAGINAS ?? 3), cola.length) }, async (_, i) => {
    const pagina = i === 0 ? primera : await abrir();
    for (let p = cola.shift(); p; p = cola.shift()) {
      const inicio = Date.now();
      const datos = await pagina.evaluate((x) => (x.mascara ? window.mascara(x.mascara) : window.render(x)), p[1]);
      writeFileSync(join(salida, `${p[0]}.png`), Buffer.from(datos.split(',')[1], 'base64'));
      console.log(`${p[0]} listo en ${((Date.now() - inicio) / 1000).toFixed(1)} s`);
    }
  }),
);
await navegador.close();
await vite.close();
