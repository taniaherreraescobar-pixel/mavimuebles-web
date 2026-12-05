// Optimiza las fotos de proyectos para la web.
//
// Uso: node scripts/optimizar-fotos.mjs
//
// Lee las originales de fotos-originales/ (carpeta ignorada por git; se bajan
// del Drive de Tania) y escribe en src/assets/proyectos/<slug>/:
//  - endereza según la orientación de la cámara,
//  - recorta si hace falta (marcas de agua, objetos personales),
//  - lado mayor 1600 px, JPEG calidad 80 (baja si el archivo pasa de 400 KB),
//  - sin metadatos: sharp no copia EXIF ni GPS salvo que se le pida.
//
// Para agregar un proyecto: suma sus fotos a FOTOS y su ficha a
// src/data/proyectos.json.

import { mkdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

const ORIGEN = 'fotos-originales';
const DESTINO = 'src/assets/proyectos';
const LADO_MAYOR = 1600;
const MAX_BYTES = 400 * 1024;

/**
 * destino: ruta dentro de src/assets/proyectos.
 * recorte: fracciones de la foto ya enderezada (0 a 1).
 */
const FOTOS = [
  // Clóset blanco de 8 puertas (noviembre 2026), con su antes.
  { origen: '20261126_112739.jpg', destino: 'closet-ocho-puertas/antes.jpg' },
  { origen: '20261127_172711.jpg', destino: 'closet-ocho-puertas/1.jpg' },
  // Se recortan el escritorio y un canasto de ropa de la esquina.
  {
    origen: '20261129_181115.jpg',
    destino: 'closet-ocho-puertas/2.jpg',
    recorte: { left: 0.03, top: 0.04, width: 0.78, height: 0.8 },
  },
  { origen: '20261129_181030.jpg', destino: 'closet-ocho-puertas/3.jpg' },

  // Walk-in clóset con repisas iluminadas.
  { origen: 'IMG_4048.jpg', destino: 'walk-in-repisas-iluminadas/1.jpg' },
  { origen: 'IMG_4073.jpg', destino: 'walk-in-repisas-iluminadas/2.jpg' },

  // Clóset con altillo de puerta abatible.
  { origen: 'IMG_1641.jpg', destino: 'closet-con-altillo/1.jpg' },
  // Se recorta el borde derecho (pasillo de la casa).
  {
    origen: 'IMG_1636.jpg',
    destino: 'closet-con-altillo/2.jpg',
    recorte: { left: 0, top: 0, width: 0.88, height: 1 },
  },

  // Clóset de puertas correderas.
  { origen: 'IMG_3391.jpg', destino: 'closet-puertas-correderas/1.jpg' },

  // Clóset de dos puertas con cajonera.
  { origen: '20261122_142241.jpg', destino: 'closet-con-cajonera/1.jpg' },
  // Se recorta una aspiradora a la izquierda.
  {
    origen: '20261122_142205.jpg',
    destino: 'closet-con-cajonera/2.jpg',
    recorte: { left: 0.22, top: 0, width: 0.78, height: 1 },
  },

  // Cajonera con panel para TV dentro del clóset.
  { origen: '20261129_221532.jpg', destino: 'cajonera-panel-tv/1.jpg' },

  // Cocina con muebles bajos gris madera.
  { origen: '20261122_180026.jpg', destino: 'cocina-gris-madera/1.jpg' },
];

async function optimizar({ origen, destino, recorte }) {
  const entrada = join(ORIGEN, origen);
  const salida = join(DESTINO, destino);
  await mkdir(dirname(salida), { recursive: true });

  // Enderezar primero para que el recorte use la foto tal como se ve.
  const derecha = await sharp(entrada).rotate().toBuffer({ resolveWithObject: true });
  let imagen = sharp(derecha.data);
  if (recorte) {
    const { width, height } = derecha.info;
    imagen = imagen.extract({
      left: Math.round(recorte.left * width),
      top: Math.round(recorte.top * height),
      width: Math.round(recorte.width * width),
      height: Math.round(recorte.height * height),
    });
  }
  const base = await imagen
    .resize({ width: LADO_MAYOR, height: LADO_MAYOR, fit: 'inside', withoutEnlargement: true })
    .toBuffer();

  for (let calidad = 80; calidad >= 50; calidad -= 5) {
    await sharp(base).jpeg({ quality: calidad, mozjpeg: true }).toFile(salida);
    const { size } = await stat(salida);
    if (size <= MAX_BYTES) return { salida, size, calidad };
  }
  throw new Error(`${salida} sigue pesando más de 400 KB`);
}

for (const foto of FOTOS) {
  const { salida, size, calidad } = await optimizar(foto);
  console.log(`${salida}  ${Math.round(size / 1024)} KB  (calidad ${calidad})`);
}
