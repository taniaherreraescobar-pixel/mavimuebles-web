/** Escribe cocinas.json con las 8 distribuciones ya calculadas:  node herramientas/cocinas/exportar.mjs <carpeta> */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';

const salida = process.argv[2];
if (!salida) throw new Error('Falta la carpeta de salida');
const raiz = new URL('../../', import.meta.url).pathname;
const vite = await createServer({ root: raiz, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } });
const { DISTRIBUCIONES, paraRender, revisar } = await vite.ssrLoadModule('/herramientas/cocinas/distribuciones.ts');
for (const d of DISTRIBUCIONES) for (const m of revisar(d)) throw new Error(`${d.clave}: ${m}`);
mkdirSync(salida, { recursive: true });
writeFileSync(join(salida, 'cocinas.json'), JSON.stringify(DISTRIBUCIONES.map(paraRender), null, 1));
console.log(`${DISTRIBUCIONES.length} cocinas en ${join(salida, 'cocinas.json')}`);
await vite.close();
