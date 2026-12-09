// Genera src/data/materiales/melaminas.json con el tono referencial de cada melamina de la lista de Tania,
// tomado de la portada de su muestra en la página pública de tableros de Masisa.
// Uso: node scripts/tonos/masisa.mjs <carpeta-de-descargas>
// Las imágenes de Masisa quedan solo en esa carpeta (fuera del repo): de ellas se guarda el tono, nada más.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buscarTarjeta, tonoPromedio } from './tono.mjs';

const PAGINA = 'https://www.masisa.com/productos/tableros';

/** Lista de melaminas Masisa que Tania confirmó (9 dic 2026), en su orden. */
const LISTA = ['Blanco', 'Blanco Frosty', 'Negro', 'Gris Grafito', 'Gris Ceniza', 'Aluminio', 'Pacífico',
  'Verde Glaciar', 'Verde Boreal', 'Terracota Charyn', 'Uyuni', 'Manglar', 'Gres', 'Acacia Arena', 'Lino',
  'Carvalo', 'Olmo Alpino', 'Roble Santana', 'Roble Milano', 'Roble Antracita', 'Roble Moro', 'Castaño Blanco',
  'Nogal Amazónico', 'Nogal Biloba', 'Nogal Ceniza', 'Fresno Humo', 'Ciprés Dorado', 'Bosco', 'Savia', 'Sahara',
  'Colina', 'Valle', 'Cava', 'Sierra', 'Cumbre', 'Santorini', 'Teca Limo', 'Teca Italia', 'Cedro', 'Magma',
  'Fibra', 'Concreto', 'Enigma', 'Fogón', 'Maple', 'Coihue', 'Peral', 'Cerezo', 'Coihue Chocolate'];

/** Familia de las que Masisa no publica en su página (no tienen tono). */
const FAMILIA_SIN_TARJETA = {
  'Blanco Frosty': 'unicolor',
  'Roble Milano': 'madera',
  'Roble Moro': 'madera',
  'Teca Italia': 'madera',
  Maple: 'madera',
  Fibra: 'diseno',
  Fogón: 'diseno',
};

const FAMILIA = { maderas: 'madera', unicolor: 'unicolor', 'piedras-textiles': 'diseno' };

const clave = (nombre) =>
  nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, '-');

const descargar = (url, archivo) => {
  if (!existsSync(archivo)) execFileSync('curl', ['-sfL', '-m', '40', '-o', archivo, url]);
  return archivo;
};

const carpeta = process.argv[2];
if (!carpeta) throw new Error('Uso: node scripts/tonos/masisa.mjs <carpeta-de-descargas>');
mkdirSync(join(carpeta, 'portadas'), { recursive: true });

const html = readFileSync(descargar(`${PAGINA}?hsLang=es-cl`, join(carpeta, 'tableros.html')), 'utf8');
const atributo = (texto, nombre) => texto.match(new RegExp(`${nombre}="([^"]*)"`))?.[1] ?? '';
const tarjetas = [...html.matchAll(/<article class="masisa-opt__card"([^>]*)>/g)].map(([, a]) => ({
  titulo: atributo(a, 'data-titulo-modal').replace(/&amp;/g, '&'),
  categoria: atributo(a, 'data-category'),
  imagen: atributo(a, 'data-texture-preview-url').replace(/&amp;/g, '&'),
}));
if (tarjetas.length < 40) throw new Error(`La página trae solo ${tarjetas.length} tarjetas: revisa si cambió.`);

const salida = [];
for (const nombre of LISTA) {
  const t = buscarTarjeta(nombre, tarjetas);
  if (!t || !t.imagen) {
    const familia = FAMILIA_SIN_TARJETA[nombre];
    if (!familia) throw new Error(`${nombre}: no está en la página ni en FAMILIA_SIN_TARJETA`);
    salida.push({ clave: clave(nombre), nombre, familia, hex: null, fuente: null });
    console.log(`${nombre} → sin tarjeta`);
    continue;
  }
  const archivo = descargar(t.imagen, join(carpeta, 'portadas', `${clave(nombre)}.webp`));
  const hex = await tonoPromedio(readFileSync(archivo));
  salida.push({ clave: clave(nombre), nombre, familia: FAMILIA[t.categoria], hex, fuente: PAGINA });
  console.log(`${nombre} → ${hex} (${t.titulo.trim()})`);
}

const destino = new URL('../../src/data/materiales/melaminas.json', import.meta.url);
mkdirSync(new URL('.', destino), { recursive: true });
writeFileSync(destino, `${JSON.stringify(salida, null, 2)}\n`);
console.log(`\n${salida.length} melaminas, ${salida.filter((m) => m.hex === null).length} sin tono.`);
