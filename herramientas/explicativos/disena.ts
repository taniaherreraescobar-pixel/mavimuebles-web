/**
 * "Comienza a diseñar": el diseñador de la web, de verdad, dentro de un celular. Cinco pasos y la dirección.
 * Las pantallas las deja disena-pantallas.mjs en la carpeta que recibe con --carpeta.
 */
import { limitar, llegar, mezclar, resorte, suave, tramo, type Golpe } from '../video/guion';
import { ICONO_WHATSAPP } from '../video/rotulos';
import type { Video } from './indice';
import { ALTO, ANCHO, BLANCO, c, carpeta, CELESTE, escala, GRAFITO, NEGRO, Pagina, type Punto, WEB } from './pagina';

/** Cuándo parte cada escena, en pulsos de medio segundo. */
const T = { gancho: 0, lista: 6, medidas: 13, colores: 21, dentro: 30, enviar: 41, final: 48 } as const;
const PASOS = [
  [T.lista, T.medidas, 'ELIGE TU MUEBLE', 'Cocinas, clósets, escritorios *y más*.'],
  [T.medidas, T.colores, 'PON TUS MEDIDAS', 'Mueve la barra y *se ajusta sola*.'],
  [T.colores, T.dentro, 'PRUEBA COLORES', '*49 melaminas*, cubiertas y manillas.'],
  [T.dentro, T.enviar, 'MÍRALA POR DENTRO', 'Ábrela, gírala y *haz tu render*.'],
  [T.enviar, T.final, 'MÁNDANOS TU DISEÑO', 'Lo cotizamos *por WhatsApp*.'],
] as const;

// Pantallas ---------------------------------------------------------------------------------

type Escena = 'gancho' | 'lista' | 'medidas' | 'colores' | 'dentro' | 'render' | 'enviar';
type Foto = { foto: string; toque?: Punto };
const fotos = {} as Record<Escena, Foto[]>;
const ESCENAS: Escena[] = ['gancho', 'lista', 'medidas', 'colores', 'dentro', 'render', 'enviar'];
const guardadas = new Map<string, Promise<ImageBitmap>>();
/** Pide una foto; guarda las últimas para no volver a abrirlas en cada cuadro. */
function pedir(nombre: string): Promise<ImageBitmap> {
  const lista = guardadas.get(nombre) ?? fetch(`${carpeta}/${nombre}`).then(async (r) => createImageBitmap(await r.blob()));
  guardadas.delete(nombre);
  guardadas.set(nombre, lista);
  if (guardadas.size > 10) {
    const [vieja, imagen] = guardadas.entries().next().value!;
    guardadas.delete(vieja);
    void imagen.then((i) => i.close());
  }
  return lista;
}

/** Qué foto toca en cada momento: desde qué pulso, de qué foto a qué foto y hasta cuándo avanza. */
type Tramo = [desde: number, escena: Escena, primera: number, ultima?: number, hasta?: number];
const { gancho: G, lista: L, medidas: M, colores: C, dentro: D, enviar: E } = T;
const CINTA: Tramo[] = [
  [G, 'gancho', 0], [G + 1.1, 'gancho', 1], [G + 2.1, 'gancho', 2], [G + 3.1, 'gancho', 3], [G + 4.1, 'gancho', 4],
  [L - 0.1, 'lista', 0], [L + 5.5, 'medidas', 0],
  [M + 0.9, 'medidas', 1], [M + 2, 'medidas', 2, 73, M + 6.8],
  [C, 'colores', 0], [C + 0.6, 'colores', 1], [C + 2, 'colores', 2], [C + 3.5, 'colores', 3], [C + 3.9, 'colores', 4], [C + 4.9, 'colores', 5, 24, C + 6.2], [C + 6.5, 'colores', 25], [C + 7.4, 'colores', 26],
  [D, 'dentro', 0], [D + 0.9, 'dentro', 1, 12, D + 2.1], [D + 2.6, 'dentro', 19, 72, D + 6.2], [D + 6.4, 'dentro', 73, 86, D + 7.33], [D + 7.5, 'dentro', 87], [D + 8.1, 'render', 1],
  [E, 'enviar', 0], [E + 0.9, 'enviar', 1], [E + 1.7, 'enviar', 2, 25, E + 3.3], [E + 3.35, 'enviar', 26],
];
const tramoDe = (u: number) => CINTA.findLast(([desde]) => u >= desde - 1e-6) ?? CINTA[0];
function fotoDe([desde, , primera, ultima = primera, hasta = desde + 1]: Tramo, u: number) {
  return Math.round(mezclar(primera, ultima, tramo(u, desde, hasta)));
}

/** La lista de muebles se recorre con el dedo: baja, muestra que hay más y vuelve. */
const bajada = (u: number) => 1230 * suave(tramo(u, L + 0.9, L + 2.5)) - 1150 * suave(tramo(u, L + 2.9, L + 4.4));

// Toques ------------------------------------------------------------------------------------

/** Cada toque: cuándo aprieta y qué foto dice dónde. */
const TOQUES: [u: number, escena: Escena, foto: number][] = [
  [G + 1, 'gancho', 1], [G + 2, 'gancho', 2], [G + 3, 'gancho', 3], [G + 4, 'gancho', 4],
  [L + 5.3, 'lista', 0],
  [M + 0.8, 'medidas', 0], [M + 1.9, 'medidas', 1], [M + 6.8, 'medidas', 73],
  [C + 0.5, 'colores', 0], [C + 1.9, 'colores', 2], [C + 3.4, 'colores', 3], [C + 4.8, 'colores', 4], [C + 7.3, 'colores', 25],
  [D + 0.8, 'dentro', 0], [D + 2.6, 'dentro', 19], [D + 6.2, 'dentro', 72], [D + 7.9, 'dentro', 87],
  [E + 0.8, 'enviar', 0], [E + 5.2, 'enviar', 26],
];
/** Mientras arrastra, el dedo va pegado a la pantalla. */
const ARRASTRES: [number, number][] = [[M + 1.9, M + 6.8], [D + 2.6, D + 6.2]];
function lugarDelToque([, escena, foto]: (typeof TOQUES)[number]): Punto {
  const [x, y] = fotos[escena][foto].toque!;
  return escena === 'lista' ? [x, y - bajada(L + 5)] : [x, y];
}

/** Dónde está el dedo, cuánto se ve y cuánto aprieta. */
function dedo(u: number): { p: Punto; a: number; aprieta: number } | null {
  const arrastre = ARRASTRES.find(([a, b]) => u >= a && u <= b);
  if (arrastre) {
    const t = tramoDe(u);
    const p = fotos[t[1]][fotoDe(t, u)].toque;
    if (p) return { p, a: 1, aprieta: 1 };
  }
  const i = TOQUES.findIndex(([x]) => x > u);
  const sig = i < 0 ? null : TOQUES[i];
  const ant = i < 0 ? TOQUES[TOQUES.length - 1] : TOQUES[i - 1];
  const cerca = sig && ant && sig[0] - ant[0] < 2.3;
  const aprieta = Math.max(ant ? 1 - tramo(u, ant[0] + 0.12, ant[0] + 0.4) : 0, sig ? tramo(u, sig[0] - 0.14, sig[0]) : 0);
  if (sig && ant && cerca) {
    const k = suave(tramo(u, ant[0] + 0.3, sig[0] - 0.15));
    const [a, b] = [lugarDelToque(ant), lugarDelToque(sig)];
    return { p: [mezclar(a[0], b[0], k), mezclar(a[1], b[1], k)], a: 1, aprieta };
  }
  if (sig && u > sig[0] - 1) {
    const k = llegar(tramo(u, sig[0] - 1, sig[0] - 0.15));
    const [x, y] = lugarDelToque(sig);
    return { p: [x + 46 * (1 - k), y + 90 * (1 - k)], a: suave(tramo(u, sig[0] - 1, sig[0] - 0.6)), aprieta };
  }
  if (ant && u < ant[0] + 0.9) return { p: lugarDelToque(ant), a: 1 - suave(tramo(u, ant[0] + 0.45, ant[0] + 0.9)), aprieta };
  return null;
}

// El celular ----------------------------------------------------------------------------------

/** Barra de estado y dirección, arriba de la página; todo en píxeles de la web (390 de ancho). */
const BARRA = 92;
const PAGINA = 690;
const PIE = 22;
const BORDE = 11;
const pagina = new Pagina();

function cromo() {
  c.fillStyle = BLANCO;
  c.fillRect(0, -BARRA, 390, BARRA);
  c.textBaseline = 'middle';
  c.fillStyle = NEGRO;
  c.textAlign = 'left';
  pagina.fuente(700, 15, 'Inter');
  c.fillText('10:24', 32, -BARRA + 24);
  // Señal y batería
  for (let i = 0; i < 4; i++) c.fillRect(308 + i * 5, -BARRA + 29 - 3 - i * 2.6, 3.4, 3 + i * 2.6);
  c.strokeStyle = NEGRO;
  c.lineWidth = 1.3;
  c.beginPath();
  c.roundRect(334, -BARRA + 18, 23, 11.5, 3.4);
  c.stroke();
  c.beginPath();
  c.roundRect(336, -BARRA + 20, 16, 7.5, 1.8);
  c.fill();
  c.beginPath();
  c.roundRect(145, -BARRA + 10, 100, 27, 14);
  c.fill();
  // Dirección
  c.fillStyle = '#eceff1';
  c.beginPath();
  c.roundRect(14, -BARRA + 46, 362, 36, 18);
  c.fill();
  c.fillStyle = NEGRO;
  pagina.fuente(600, 16, 'Inter');
  c.textAlign = 'center';
  c.fillText(WEB, 203, -BARRA + 65);
  const x = 203 - c.measureText(WEB).width / 2 - 17;
  c.beginPath();
  c.roundRect(x, -BARRA + 62, 10, 8.5, 1.8);
  c.fill();
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(x + 5, -BARRA + 62, 3.2, Math.PI, 0);
  c.stroke();
  c.textAlign = 'left';
}

async function pantalla(u: number) {
  const t = tramoDe(u);
  const poner = async (t: Tramo, a: number) => {
    const img = await pedir(fotos[t[1]][fotoDe(t, u)].foto);
    c.globalAlpha = a;
    if (t[1] === 'lista') c.drawImage(img, 0, bajada(u) * 3, 1170, PAGINA * 3, 0, 0, 390, PAGINA);
    else c.drawImage(img, 0, 0, 390, PAGINA);
    c.globalAlpha = 1;
  };
  // Un cambio de foto entra en dos o tres cuadros: se siente como una respuesta al toque, no como un corte.
  const k = tramo(u, t[0], t[0] + (t[1] === 'render' ? 0.7 : 0.16));
  const antes = CINTA[CINTA.indexOf(t) - 1];
  if (k < 1 && antes) await poner(antes, 1);
  await poner(t, antes ? Math.max(0.15, k) : 1);
}

/** Dónde va la página y de qué porte. Parte pegada a la pantalla y se aleja hasta mostrar el celular. */
function camara(u: number) {
  const k = suave(tramo(u, L - 1.5, L + 0.1));
  const sale = llegar(tramo(u, T.final - 0.55, T.final + 0.3));
  const respira = 0.03 * Math.sin((u / 9) * Math.PI) * k;
  // Al final se aleja otro poco: el botón de enviar queda sobre la zona que tapa el texto de Instagram.
  const lejos = suave(tramo(u, D + 7.9, D + 9.2));
  const e = mezclar(ANCHO / 390 + 0.02 * Math.min(u, 5), 1.9 + respira - 0.31 * lejos, k);
  return { e, x: ANCHO / 2 - 195 * e, y: mezclar(512 - 62 * e, 545 + BARRA * e, k) - 260 * sale, k };
}

/** El marco celeste del logo abraza el celular, igual que en la portada de la web. */
function marco(u: number) {
  const k = llegar(tramo(u, L - 0.3, L + 1));
  if (k <= 0) return;
  const ancho = 238 * Math.min(camara(u).e, 1.95);
  const [x0, x1, y, g, baja] = [ANCHO / 2 - ancho, ANCHO / 2 + ancho, 494, 36, 430];
  c.fillStyle = CELESTE;
  const medio = ((x1 - x0) / 2) * k;
  c.fillRect(ANCHO / 2 - medio, y, medio * 2, g);
  const b = baja * llegar(tramo(u, L + 0.3, L + 1.5));
  if (k > 0.98) for (const x of [x0, x1 - g]) c.fillRect(x, y, g, g + b);
}

async function celular(u: number) {
  const { e, x, y, k } = camara(u);
  c.save();
  if (k < 1) {
    // Mientras está pegada, la página parte justo bajo el título.
    c.beginPath();
    c.rect(0, 512, ANCHO, ALTO);
    c.clip();
  }
  c.translate(x, y);
  c.scale(e, e);
  const alto = BARRA + PAGINA + PIE;
  if (k > 0) {
    c.save();
    c.shadowColor = `rgba(20,26,34,${0.34 * k})`;
    c.shadowBlur = 46 * e * escala * 0.6;
    c.shadowOffsetY = 20 * e * escala * 0.6;
    c.fillStyle = NEGRO;
    c.beginPath();
    c.roundRect(-BORDE, -BARRA - BORDE, 390 + BORDE * 2, alto + BORDE * 2, 58);
    c.fill();
    c.restore();
    c.strokeStyle = '#5b626b';
    c.lineWidth = 1.5;
    c.beginPath();
    c.roundRect(-BORDE + 1, -BARRA - BORDE + 1, 388 + BORDE * 2, alto + BORDE * 2 - 2, 57);
    c.stroke();
    c.beginPath();
    c.roundRect(0, -BARRA, 390, alto, 47);
    c.clip();
  }
  c.fillStyle = BLANCO;
  c.fillRect(0, -BARRA, 390, alto);
  await pantalla(u);
  if (k > 0) cromo();
  c.fillStyle = u >= E + 0.9 || (u >= L - 0.1 && u < L + 5.5) ? BLANCO : '#000';
  c.fillRect(0, PAGINA, 390, PIE);
  c.fillStyle = c.fillStyle === '#ffffff' ? NEGRO : BLANCO;
  c.beginPath();
  c.roundRect(130, PAGINA + 10, 130, 4.5, 2.2);
  c.fill();
  const d = dedo(u);
  if (d && d.a > 0) tocar(u, d);
  c.restore();
}

function tocar(u: number, { p, a, aprieta }: { p: Punto; a: number; aprieta: number }) {
  // La onda del toque
  for (const t of TOQUES) {
    const k = tramo(u, t[0], t[0] + 0.9);
    if (k <= 0 || k >= 1) continue;
    const [x, y] = lugarDelToque(t);
    c.globalAlpha = (1 - k) * 0.9;
    c.strokeStyle = CELESTE;
    c.lineWidth = 5 * (1 - k) + 1;
    c.beginPath();
    c.arc(x, y, 18 + 34 * llegar(k), 0, 7);
    c.stroke();
  }
  const r = mezclar(23, 18, aprieta);
  c.globalAlpha = a;
  c.shadowColor = 'rgba(0,0,0,0.35)';
  c.shadowBlur = 16 * escala;
  c.fillStyle = `rgba(23,212,223,${0.35 + 0.4 * aprieta})`;
  c.strokeStyle = BLANCO;
  c.lineWidth = 3.4;
  c.beginPath();
  c.arc(p[0], p[1], r, 0, 7);
  c.fill();
  c.stroke();
  c.shadowColor = 'transparent';
  c.globalAlpha = 1;
}

/** Al enviar, el diseño parte por WhatsApp. */
function globoWhatsApp(u: number) {
  const k = resorte(u - (E + 5.5), 0.95, 0.66) * (1 - tramo(u, T.final - 0.3, T.final));
  if (u < E + 5.5 || k <= 0) return;
  const [w, h] = [800, 190];
  c.save();
  c.translate(ANCHO / 2, 1040);
  c.scale(k, k);
  c.shadowColor = 'rgba(20,26,34,0.35)';
  c.shadowBlur = 60 * escala;
  c.shadowOffsetY = 20 * escala;
  c.fillStyle = NEGRO;
  c.beginPath();
  c.roundRect(-w / 2, -h / 2, w, h, 34);
  c.fill();
  c.shadowColor = 'transparent';
  c.save();
  c.translate(-w / 2 + 44, -52);
  c.scale(104 / 24, 104 / 24);
  c.fillStyle = CELESTE;
  c.fill(ICONO_WHATSAPP);
  c.restore();
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillStyle = BLANCO;
  pagina.fuente(800, 46, 'Montserrat');
  c.fillText('Tu diseño va listo', -w / 2 + 180, -28);
  pagina.fuente(500, 38, 'Inter');
  c.fillStyle = '#d6dade';
  c.fillText('Te respondemos con el precio', -w / 2 + 181, 32);
  c.restore();
}

async function dibujar(u: number) {
  pagina.limpiar();
  if (u < T.final + 0.3) {
    marco(u);
    await celular(u);
    pagina.gancho(u, -1.6, L - 0.7, 'DISEÑA TU COCINA|*DESDE EL CELULAR');
    PASOS.forEach(([desde, hasta, titulo, frase], i) => pagina.punto(u, desde - 0.2, hasta - 0.45, i + 1, titulo, frase));
    pagina.avance(u, PASOS.map(([a, b]) => [a, b] as [number, number]), T.final);
    globoWhatsApp(u);
  }
  pagina.membrete(1 - tramo(u, T.final - 0.3, T.final));
  if (u < T.final) {
    pagina.fuente(600, 27, 'Inter');
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.fillStyle = GRAFITO;
    c.globalAlpha = 1 - limitar(tramo(u, T.final - 0.5, T.final - 0.2));
    c.fillText('Imagen referencial', 1008, 162);
    c.globalAlpha = 1;
    c.textAlign = 'left';
  }
  pagina.final(u, T.final, 'COMIENZA|*A DISEÑAR', 'Entra aquí', true);
}

function golpes(): Golpe[] {
  const l: Golpe[] = [[0, 'impacto', { fuerza: 0.6 }]];
  for (const [u, escena] of TOQUES) l.push([u, 'toque'], ...(escena === 'gancho' ? [[u + 0.1, 'campana', { tono: 1174 + 196 * Math.round(u) }] as Golpe] : []));
  l.push([L - 1.3, 'aire', { largo: 0.8 }], [L + 0.9, 'aire', { largo: 0.5 }], [L + 2.9, 'aire', { largo: 0.5 }]);
  for (const [desde] of PASOS.slice(1)) l.push([desde - 0.3, 'barrido']);
  l.push([M + 2.2, 'huincha', { largo: 0.6 }], [M + 3.6, 'huincha', { largo: 1 }], [M + 5.8, 'huincha', { largo: 0.45 }]);
  l.push([C + 2, 'campana', { tono: 1568 }], [C + 4.9, 'aire', { largo: 0.4 }], [C + 7.4, 'campana', { tono: 1760 }]);
  l.push([D + 0.9, 'puertas'], [D + 6.4, 'puerta', { fuerza: 0.8 }], [D + 8.1, 'led'], [D + 8.2, 'campana', { tono: 1568 }]);
  l.push([E + 0.9, 'aire', { largo: 0.4 }], [E + 5.5, 'impacto', { fuerza: 0.5 }], [E + 5.6, 'campana', { tono: 1760 }]);
  l.push([T.final - 0.5, 'aire', { largo: 0.7 }], [T.final, 'impacto', { fuerza: 0.9 }], [T.final + 1, 'campana', { tono: 1760 }]);
  return l;
}

export const video: Video = {
  pulsos: 59,
  cola: 10,
  golpes: golpes(),
  transpone: 3,
  dibujo: [0, null, 1, 2, null, 0, 3, null, 2, null, 1, 3, null, 2, 0, null],
  portada: 4.5,
  async preparar() {
    await Promise.all(ESCENAS.map(async (e) => (fotos[e] = await (await fetch(`${carpeta}/${e}.json`)).json())));
  },
  dibujar,
};
