// Servidor estático mínimo para las pruebas de humo: sirve el resultado de `npm run build`
// (.vercel/output/static) igual que Vercel: carpeta → index.html y 404.html para lo que no existe.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const raiz = new URL('../.vercel/output/static/', import.meta.url).pathname;
const puerto = Number(process.env.PUERTO ?? 4322);
const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.glb': 'model/gltf-binary',
};

function archivo(ruta) {
  const limpia = normalize(decodeURIComponent(ruta)).replace(/^(\.\.[/\\])+/, '');
  const base = join(raiz, limpia);
  for (const c of [base, join(base, 'index.html'), `${base}.html`]) {
    if (c.startsWith(raiz) && existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

createServer((req, res) => {
  const ruta = new URL(req.url ?? '/', 'http://localhost').pathname;
  const encontrado = archivo(ruta);
  const servido = encontrado ?? join(raiz, '404.html');
  res.writeHead(encontrado ? 200 : 404, { 'content-type': tipos[extname(servido)] ?? 'application/octet-stream' });
  createReadStream(servido).pipe(res);
}).listen(puerto, () => console.log(`Sirviendo ${raiz} en http://localhost:${puerto}`));
