/**
 * Fotografía el diseñador real de la web en un celular (390 × 844) para la escena del teléfono.
 *   npm run build && node e2e/servidor.mjs &   y después   node herramientas/video/pantallas.mjs
 * a: el clóset blanco; b: el mismo en verde; c: la consulta lista para enviar. `toques` dice dónde va el dedo.
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const base = process.env.WEB ?? 'http://localhost:4322';
const carpeta = new URL('./pantallas/', import.meta.url).pathname;
/** La franja de arriba del teléfono, donde va la cámara: la página parte debajo. */
const FRANJA = 48;
const navegador = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const p = await navegador.newPage({ viewport: { width: 390, height: 844 - FRANJA }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-CL', reducedMotion: 'reduce' });
const hoja = await navegador.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const foto = async (nombre) => {
  const imagen = (await p.screenshot()).toString('base64');
  await hoja.setContent(`<body style="margin:0;background:#fff;padding-top:${FRANJA}px"><img style="display:block;width:390px" src="data:image/png;base64,${imagen}">`);
  await hoja.screenshot({ path: `${carpeta}${nombre}.png` });
};
const toques = [];
const tocar = async (loc) => {
  const c = await loc.boundingBox();
  toques.push([(c.x + c.width / 2) * 2, (c.y + c.height / 2 + FRANJA) * 2]);
};
await p.goto(`${base}/disena-tu-mueble/`);
await p.addStyleTag({ content: '.wa-flotante { display: none !important } html { scroll-behavior: auto !important }' });
await p.locator('[data-mueble="closet"]').click();
await p.locator('canvas:visible').first().waitFor({ timeout: 20_000 });
const color = (clave) => p.locator(`[data-seccion=colores] label:has(input[name=color][value="${clave}"])`).first();
await p.locator('[data-tab=colores]').click();
await color('blanco').click();
await p.evaluate(() => (document.querySelector('[data-panel]').scrollTop = 330));
await p.waitForTimeout(3500);
await foto('a');
await tocar(color('verde-boreal').locator('span, img, i').first());
await color('verde-boreal').click();
await p.waitForTimeout(3500);
await foto('b');
await p.locator('[data-accion=resumen]').click();
await p.evaluate(() => { const c = document.querySelector('.resumen__cuerpo'); c.scrollTop = c.scrollHeight; });
await p.waitForTimeout(500);
await foto('c');
await tocar(p.locator('[data-formulario] button[type=submit]'));
writeFileSync(`${carpeta}toques.json`, JSON.stringify(toques));
console.log(toques);
await navegador.close();
