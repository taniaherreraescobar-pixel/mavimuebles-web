// Optimiza las fotos de proyectos para la web.
//
// Uso: node scripts/optimizar-fotos.mjs
//
// Lee las originales de fotos-originales/ (carpeta ignorada por git; se bajan
// del Drive de Tania) y escribe en src/assets/proyectos/<slug>/:
//  - endereza según la orientación de la cámara,
//  - recorta si hace falta (marcas de agua, objetos personales),
//  - lado mayor 2000 px,
//  - les da más luz con scripts/aclarar.mjs (sin cambiar el color),
//  - JPEG calidad 86 (baja si el archivo pasa de 600 KB),
//  - sin metadatos: sharp no copia EXIF ni GPS salvo que se le pida.
//
// sharp no lee HEIC: las fotos HEIC del iPhone y los PNG del Drive se pasan
// antes a JPG (calidad 95) con el mismo nombre. Las PNG del Drive quedan
// como drive_<inicio del id>.jpg.
//
// Para agregar un proyecto: suma sus fotos a FOTOS y su ficha a
// src/data/proyectos.json.

import { mkdir, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { aclarar } from './aclarar.mjs';

const ORIGEN = 'fotos-originales';
const DESTINO = 'src/assets/proyectos';
const LADO_MAYOR = 2000;
const MAX_BYTES = 600 * 1024;
/** Fotos con LED o de noche: se aclaran menos para no perder el ambiente. */
const LUZ_LED = { objetivo: 0.5, refuerzo: 0.95 };

/**
 * destino: ruta dentro de src/assets/proyectos.
 * recorte: fracciones de la foto ya enderezada (0 a 1).
 * luz: opciones de scripts/aclarar.mjs. Sin luz se aclara en modo normal.
 */
const FOTOS = [
  // ---------- Clósets ----------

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

  // Walk-in con perfiles LED y zapatero extraíble.
  { origen: 'IMG_6740.jpg', destino: 'walk-in-led-zapatero/1.jpg', luz: LUZ_LED },
  { origen: 'IMG_6715.jpg', destino: 'walk-in-led-zapatero/2.jpg', luz: LUZ_LED },
  { origen: 'IMG_6727.jpg', destino: 'walk-in-led-zapatero/3.jpg', luz: LUZ_LED },
  { origen: 'IMG_6716.jpg', destino: 'walk-in-led-zapatero/4.jpg', luz: LUZ_LED },
  { origen: 'IMG_6708.jpg', destino: 'walk-in-led-zapatero/5.jpg', luz: LUZ_LED },

  // Walk-in blanco con LED y piso de mármol.
  { origen: 'IMG_5741.jpg', destino: 'walk-in-led-marmol/1.jpg', luz: LUZ_LED },
  // Se recorta el borde de un colchón a la izquierda.
  {
    origen: 'IMG_5805.jpg',
    destino: 'walk-in-led-marmol/2.jpg',
    luz: LUZ_LED,
    recorte: { left: 0.09, top: 0, width: 0.91, height: 1 },
  },
  // Se recortan un colchón (abajo a la izquierda) y el baño de la derecha.
  {
    origen: 'IMG_5701.jpg',
    destino: 'walk-in-led-marmol/3.jpg',
    luz: LUZ_LED,
    recorte: { left: 0.08, top: 0, width: 0.62, height: 0.82 },
  },

  // Clóset muro a muro con nicho para TV.
  { origen: 'IMG_7273.jpg', destino: 'closet-nicho-tv/1.jpg' },
  { origen: 'IMG_7290.jpg', destino: 'closet-nicho-tv/2.jpg' },
  { origen: 'IMG_7278.jpg', destino: 'closet-nicho-tv/3.jpg' },

  // Walk-in clóset con repisas iluminadas.
  { origen: 'IMG_4048.jpg', destino: 'walk-in-repisas-iluminadas/1.jpg', luz: LUZ_LED },
  { origen: 'IMG_4073.jpg', destino: 'walk-in-repisas-iluminadas/2.jpg', luz: LUZ_LED },

  // Clóset de diez puertas color fresno. Se recorta la pieza de al lado.
  {
    origen: 'IMG_0241.jpg',
    destino: 'closet-fresno-diez-puertas/1.jpg',
    recorte: { left: 0.11, top: 0.12, width: 0.89, height: 0.76 },
  },
  {
    origen: 'IMG_0234.jpg',
    destino: 'closet-fresno-diez-puertas/2.jpg',
    recorte: { left: 0, top: 0.15, width: 1, height: 0.65 },
  },

  // Clóset abierto con LED (misma casa que el walk-in de mármol).
  { origen: 'IMG_5592.jpg', destino: 'closet-abierto-led/1.jpg', luz: LUZ_LED },
  // Se recortan materiales de obra a la izquierda.
  {
    origen: 'IMG_5588.jpg',
    destino: 'closet-abierto-led/2.jpg',
    luz: LUZ_LED,
    recorte: { left: 0.14, top: 0, width: 0.86, height: 1 },
  },

  // Clóset blanco sin tiradores con LED en el costado (se ve el brillo en el
  // muro). Se recortan la cama, la TV y el logo de la esquina.
  {
    origen: '4CEFC6AD.jpg',
    destino: 'closet-blanco-led-lateral/1.jpg',
    luz: LUZ_LED,
    recorte: { left: 0.22, top: 0.14, width: 0.64, height: 0.7 },
  },

  // Walk-in abierto bajo techo de madera, con luz natural.
  { origen: 'IMG_9708.jpg', destino: 'walk-in-techo-madera/1.jpg' },
  { origen: 'IMG_9726.jpg', destino: 'walk-in-techo-madera/2.jpg' },
  { origen: 'IMG_9699.jpg', destino: 'walk-in-techo-madera/3.jpg' },
  { origen: 'IMG_9729.jpg', destino: 'walk-in-techo-madera/4.jpg' },

  // Clóset grafito.
  { origen: 'IMG_0906.jpg', destino: 'closet-grafito/1.jpg' },
  { origen: 'IMG_0915.jpg', destino: 'closet-grafito/2.jpg' },
  { origen: 'IMG_0900.jpg', destino: 'closet-grafito/3.jpg' },

  // Clóset color madera clara con cajonera.
  { origen: 'IMG_1121.jpg', destino: 'closet-madera-clara/1.jpg' },
  { origen: 'IMG_1106.jpg', destino: 'closet-madera-clara/2.jpg' },

  // Walk-in tipo pasillo.
  { origen: 'IMG_8704.jpg', destino: 'walk-in-pasillo/1.jpg' },

  // Walk-in esquinero con puerta corredera.
  { origen: 'IMG_8658.jpg', destino: 'walk-in-esquinero/1.jpg' },
  { origen: 'IMG_8664.jpg', destino: 'walk-in-esquinero/2.jpg' },
  { origen: 'IMG_8513.jpg', destino: 'walk-in-esquinero/3.jpg' },

  // Clóset de puertas correderas junto a un muro de piedra.
  { origen: 'IMG_7233.jpg', destino: 'closet-corredera-muro-piedra/1.jpg' },
  { origen: 'IMG_7247.jpg', destino: 'closet-corredera-muro-piedra/2.jpg' },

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

  // ---------- Cocinas ----------

  // Cocina grafito con isla de cuarzo blanco.
  { origen: 'IMG_5431.jpg', destino: 'cocina-isla-cuarzo/1.jpg' },
  { origen: 'IMG_5394.jpg', destino: 'cocina-isla-cuarzo/2.jpg' },
  { origen: 'IMG_5417.jpg', destino: 'cocina-isla-cuarzo/3.jpg' },
  { origen: 'IMG_5407.jpg', destino: 'cocina-isla-cuarzo/4.jpg' },

  // Cocina en L blanca y grafito con cubierta de cuarzo (solo hay fotos con logo).
  { origen: 'drive_1uWLdK7a.jpg', destino: 'cocina-l-cuarzo/1.jpg' },
  { origen: 'drive_1NwoC92X.jpg', destino: 'cocina-l-cuarzo/2.jpg' },
  { origen: 'drive_1vzEjMGQ.jpg', destino: 'cocina-l-cuarzo/3.jpg' },

  // Torre de cocina grafito con vitrina iluminada (fotos con logo chico).
  { origen: 'drive_1YkK3ZK2.jpg', destino: 'cocina-vitrina-led/1.jpg', luz: LUZ_LED },
  { origen: 'drive_1rvCZVZ1.jpg', destino: 'cocina-vitrina-led/2.jpg', luz: LUZ_LED },

  // Cocina y logia grafito con cubierta de madera.
  { origen: 'IMG_3649.jpg', destino: 'cocina-logia-grafito/1.jpg' },
  { origen: 'IMG_3670.jpg', destino: 'cocina-logia-grafito/2.jpg' },
  { origen: 'IMG_3654.jpg', destino: 'cocina-logia-grafito/3.jpg' },

  // Cocina verde salvia (solo hay fotos con logo).
  { origen: 'drive_14I3JH1A.jpg', destino: 'cocina-verde-salvia/1.jpg' },
  { origen: 'drive_1KoZkDWg.jpg', destino: 'cocina-verde-salvia/2.jpg' },

  // Cocina con muebles bajos gris madera.
  { origen: '20261122_180026.jpg', destino: 'cocina-gris-madera/1.jpg' },

  // Mueble de cocina color madera con cubierta de granito. Se recortan los
  // utensilios colgados de la derecha.
  {
    origen: 'IMG_0541.jpg',
    destino: 'cocina-granito/1.jpg',
    recorte: { left: 0, top: 0, width: 0.78, height: 1 },
  },
  { origen: 'IMG_0565.jpg', destino: 'cocina-granito/2.jpg' },

  // Cocina blanca con cubierta de cuarzo. Se recortan el comedor y el logo.
  {
    origen: 'drive_1kD8Kaog.jpg',
    destino: 'cocina-blanca-cuarzo/1.jpg',
    recorte: { left: 0.3, top: 0, width: 0.7, height: 0.7 },
  },

  // ---------- Otros ----------

  // Mueble de recibidor con LED.
  { origen: 'IMG_4481.jpg', destino: 'recibidor-led/1.jpg', luz: LUZ_LED },
  { origen: 'IMG_4475.jpg', destino: 'recibidor-led/2.jpg', luz: LUZ_LED },
  { origen: 'IMG_4478.jpg', destino: 'recibidor-led/3.jpg', luz: LUZ_LED },

  // Recibidor con panel varillado y repisas negras.
  { origen: 'IMG_1288.jpg', destino: 'recibidor-panel-varillado/1.jpg' },
  { origen: 'IMG_1309.jpg', destino: 'recibidor-panel-varillado/2.jpg' },

  // Mueble aéreo para las cosas de la mascota.
  { origen: 'IMG_6900.jpg', destino: 'mueble-mascota/1.jpg' },
  { origen: 'IMG_6910.jpg', destino: 'mueble-mascota/2.jpg' },
  { origen: 'IMG_6890.jpg', destino: 'mueble-mascota/3.jpg' },

  // Cajonera con panel para TV dentro del clóset.
  { origen: '20261129_221532.jpg', destino: 'cajonera-panel-tv/1.jpg' },
];

async function optimizar({ origen, destino, recorte, luz }) {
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
  const crudo = await imagen
    .resize({ width: LADO_MAYOR, height: LADO_MAYOR, fit: 'inside', withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = crudo.info;
  const pixeles = aclarar(crudo.data, channels, luz);
  const base = sharp(Buffer.from(pixeles), { raw: { width, height, channels } });

  for (let calidad = 86; calidad >= 60; calidad -= 4) {
    await base.clone().jpeg({ quality: calidad, mozjpeg: true }).toFile(salida);
    const { size } = await stat(salida);
    if (size <= MAX_BYTES) return { salida, size, calidad };
  }
  throw new Error(`${salida} sigue pesando más de 600 KB`);
}

// Empieza de cero para que no queden fotos de proyectos que ya no están.
await rm(DESTINO, { recursive: true, force: true });
for (const foto of FOTOS) {
  const { salida, size, calidad } = await optimizar(foto);
  console.log(`${salida}  ${Math.round(size / 1024)} KB  (calidad ${calidad})`);
}
