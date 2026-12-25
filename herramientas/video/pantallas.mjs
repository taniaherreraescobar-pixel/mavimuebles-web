/**
 * Fotografía el diseñador real de la web en un celular (390 × 844) para la escena del teléfono.
 *   npm run build && node e2e/servidor.mjs &   y después   node herramientas/video/pantallas.mjs
 * El rango de precio se tapa en la foto: el video dura más que los precios.
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const base = process.env.WEB ?? 'http://localhost:4322';
const carpeta = new URL('./pantallas/', import.meta.url).pathname;
const navegador = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const p = await navegador.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-CL', reducedMotion: 'reduce' });
await p.goto(`${base}/disena-tu-mueble/?mueble=closet&anchoCm=270&altoCm=240&colorCloset=blanco&modeloTirador=barra-tubular&acabadoTirador=dorado-cepillado`);
await p.waitForSelector('.visor canvas', { timeout: 20_000 });
await p.addStyleTag({ content: '.escenario .rango, .escenario [data-rango], .escenario .precio { display: none !important } .flotante, [class*=flotante] { display: none !important } html { scroll-behavior: auto !important }' });
const toques = [];
const alto = await p.evaluate(() => document.querySelector('.escenario').getBoundingClientRect().height);
const irA = async (loc, desde) => {
  const y = await loc.evaluate((e) => e.getBoundingClientRect().top + scrollY);
  await p.evaluate((v) => scrollTo(0, v), y - desde);
};
const verde = p.locator('label:visible', { hasText: 'Verde Boreal' }).first();
await irA(verde, alto + 122);
await p.waitForTimeout(3500);
await p.screenshot({ path: `${carpeta}a.png` });
let c = await verde.boundingBox();
toques.push([(c.x + c.width / 2) * 2, (c.y + 26) * 2]);
await verde.tap();
await p.waitForTimeout(3500);
await p.screenshot({ path: `${carpeta}b.png` });
const boton = p.locator('button:visible', { hasText: 'Enviar por WhatsApp' }).first();
await irA(boton, 560);
await p.waitForTimeout(2500);
await p.screenshot({ path: `${carpeta}c.png` });
c = await boton.boundingBox();
toques.push([(c.x + c.width / 2) * 2, (c.y + c.height / 2) * 2]);
writeFileSync(`${carpeta}toques.json`, JSON.stringify(toques));
console.log(toques, 'alto fijo', alto);
await navegador.close();
