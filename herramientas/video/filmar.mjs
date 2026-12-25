/**
 * Filma el video: pide cada cuadro a la página y los une con ffmpeg.
 *   node herramientas/video/filmar.mjs --salida <carpeta> [--formato 9x16|16x9] [--escala 1] [--tomas 10]
 *        [--cuadros 0:750 | --lista 0,30,60] [--paginas 4] [--video archivo.mp4] [--portada]
 * Con --portada, los cuadros salen con el título de la portada en lugar del guion.
 * Los cuadros quedan en la carpeta; si se corta, al repetir la orden sigue donde iba.
 */
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('@playwright/test');
const dato = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const salida = dato('salida');
const [formato, escala, tomas, paginas] = [dato('formato', '9x16'), dato('escala', '1'), dato('tomas', '10'), Number(dato('paginas', '4'))];
mkdirSync(salida, { recursive: true });
const raiz = new URL('../../', import.meta.url).pathname;
const vite = await createServer({ root: raiz, configFile: false, logLevel: 'error', server: { port: Number(process.env.PUERTO ?? 4600), hmr: false, watch: null } });
await vite.listen();
const url = `${vite.resolvedUrls.local[0]}herramientas/video/index.html?formato=${formato}&escala=${escala}&tomas=${tomas}`;

async function abrir() {
  const navegador = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const pagina = await navegador.newPage();
  pagina.on('pageerror', (e) => console.error('ERROR', e.message));
  pagina.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|parameter 'side'/i.test(m.text()) && console.error('consola:', m.text().slice(0, 400)));
  await pagina.goto(url);
  await pagina.waitForFunction(() => 'seek' in window, null, { timeout: 120_000 });
  return { navegador, pagina };
}

const primera = await abrir();
const ficha = await primera.pagina.evaluate(() => window.ficha);
writeFileSync(join(salida, 'ficha.json'), JSON.stringify(ficha));
const [desde, hasta] = dato('cuadros', `0:${ficha.cuadros}`).split(':').map(Number);
const todos = dato('lista') ? dato('lista').split(',').map(Number) : Array.from({ length: hasta - desde }, (_, i) => desde + i);
const nombre = (n) => join(salida, `${String(n).padStart(5, '0')}.jpg`);
const cola = todos.filter((n) => process.argv.includes('--de-nuevo') || !existsSync(nombre(n)));
const total = cola.length;
const inicio = Date.now();
let hechos = 0;
const equipos = [primera, ...(await Promise.all(Array.from({ length: Math.min(paginas, total) - 1 }, abrir)))];
// Cada página toma cuadros seguidos de a pocos: así aprovecha lo que ya tiene armado.
await Promise.all(
  equipos.map(async ({ pagina }) => {
    for (let lote = cola.splice(0, 6); lote.length; lote = cola.splice(0, 6)) {
      for (const n of lote) {
        const datos = await pagina.evaluate(([x, portada]) => window.seek(x, 0.97, portada), [n, process.argv.includes('--portada')]);
        writeFileSync(`${nombre(n)}.tmp`, Buffer.from(datos, 'base64'));
        renameSync(`${nombre(n)}.tmp`, nombre(n));
        hechos += 1;
        if (hechos % 25 === 0 || hechos === total) console.log(`${hechos}/${total} cuadros, ${((Date.now() - inicio) / 1000 / hechos).toFixed(2)} s por cuadro`);
      }
    }
  }),
);
await Promise.all(equipos.map((e) => e.navegador.close()));
await vite.close();

const video = dato('video');
if (video) {
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(ficha.porSegundo), '-i', join(salida, '%05d.jpg'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709', '-movflags', '+faststart', video], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
