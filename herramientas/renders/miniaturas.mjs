/**
 * Escribe los pedidos de las miniaturas de manillas, de las texturas de las muestras y de las combinaciones
 * de la portada, y convierte las imágenes al formato de la web. "convertir" usa solo las que encuentre.
 *   node herramientas/renders/miniaturas.mjs pedidos <pedidos.json>
 *   node herramientas/renders/sacar.mjs <carpeta> <pedidos.json>
 *   node herramientas/renders/miniaturas.mjs convertir <carpeta>
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const [, , orden, ruta] = process.argv;
const raiz = new URL('../../', import.meta.url).pathname;
const { modelos } = JSON.parse(readFileSync(`${raiz}src/data/materiales/tiradores.json`, 'utf8'));
const combinaciones = JSON.parse(readFileSync(`${raiz}src/data/combinaciones.json`, 'utf8'));

if (orden === 'pedidos') {
  const pedidos = Object.fromEntries(
    modelos.map((m) => [
      `manilla-${m.clave}`,
      {
        mueble: 'cocina',
        opciones: { muroACm: 240, color: 'blanco', aereos: false, tirador: { modelo: m.clave, acabado: 'negro-mate' } },
        espacios: { refrigerador: false, cocina: false },
        vista: 'manilla',
        ancho: 320,
        alto: 240,
        tomas: 48,
      },
    ]),
  );
  const escenas = Object.fromEntries(
    combinaciones.map((c) => [
      `combinacion-${c.clave}`,
      { mueble: c.mueble, opciones: c.opciones, abrir: c.abierto, ancho: 1600, alto: 1200, tomas: 40 },
    ]),
  );
  writeFileSync(ruta, JSON.stringify({ ...pedidos, ...escenas, 'mascara-madera': { mascara: 'madera' }, 'mascara-marmol': { mascara: 'marmol' } }));
} else {
  mkdirSync(`${raiz}public/img/manillas`, { recursive: true });
  mkdirSync(`${raiz}src/assets/combinaciones`, { recursive: true });
  for (const { clave } of combinaciones) {
    const png = `${ruta}/combinacion-${clave}.png`;
    if (existsSync(png)) await sharp(png).jpeg({ quality: 90, mozjpeg: true }).toFile(`${raiz}src/assets/combinaciones/${clave}.jpg`);
  }
  // Lo que se ve en el diseñador si el navegador no puede mostrar 3D.
  const respaldo = `${ruta}/combinacion-verde-y-roble.png`;
  if (existsSync(respaldo)) await sharp(respaldo).resize(1200).jpeg({ quality: 76, mozjpeg: true }).toFile(`${raiz}public/img/configurador-fallback.jpg`);
  for (const m of modelos.filter((x) => existsSync(`${ruta}/manilla-${x.clave}.png`))) await sharp(`${ruta}/manilla-${m.clave}.png`).webp({ quality: 80 }).toFile(`${raiz}public/img/manillas/${m.clave}.webp`);

  // Madera: aclara u oscurece alrededor de la media, para no mover el tono de la muestra.
  const pixeles = async (nombre, lado) =>
    sharp(`${ruta}/mascara-${nombre}.png`).resize(lado, lado).extractChannel('red').raw().toBuffer();
  const guardar = async (nombre, lado, pintar) => {
    if (!existsSync(`${ruta}/mascara-${nombre}.png`)) return;
    const r = await pixeles(nombre, lado);
    const media = r.reduce((a, b) => a + b, 0) / r.length;
    const salida = Buffer.alloc(lado * lado * 4);
    r.forEach((v, i) => salida.set(pintar(v, media), i * 4));
    await sharp(salida, { raw: { width: lado, height: lado, channels: 4 } }).webp({ quality: 70, alphaQuality: 70 }).toFile(`${raiz}public/img/${nombre}.webp`);
  };
  await guardar('madera', 200, (v, media) => (v > media ? [0, 0, 0, (v - media) * 0.42] : [255, 255, 255, (media - v) * 0.3]));
  await guardar('marmol', 200, (v) => [0, 0, 0, v]);
}
