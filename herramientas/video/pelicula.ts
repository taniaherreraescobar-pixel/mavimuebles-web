/**
 * El video promocional de MaviMuebles, filmado con el mismo visor 3D de la web.
 * `window.seek(cuadro)` dibuja un cuadro completo; filmar.mjs los pide todos y arma el archivo.
 */
import {
  type BufferGeometry,
  CanvasTexture,
  Euler,
  ExtrudeGeometry,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Plane,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { materialMelamina, materialTirador } from '../../src/components/configurador/materiales';
import { placa } from '../../src/components/configurador/visor/geometrias';
import { bajarManilla } from '../../src/components/configurador/visor/manillas';
import { piezasCloset } from '../../src/lib/configurador/closet';
import { huecosCocina, piezasCocina } from '../../src/lib/configurador/cocina';
import type { Pieza } from '../../src/lib/configurador/pieza';
import { CASA, MARCO, TEXTO, TEXTO_M, TEXTO_RESTO } from '../../src/lib/logo-trazos';
import { Estudio, type Toma } from './estudio';
import { BARRIDO, COLORES, CUADROS, DURACION, E, golpes, limitar, llegadaCloset, llegadaCocina, llegar, medidas, mezclar, PULSO, resorte, suave, tramo } from './guion';
import { Mueble } from './mueble';
import { Rotulos } from './rotulos';
import { alfombra, barrido, caja, doblada, florero, fuente, pieza, planta, ropa, tablas, TiraLed, ventanaDeSol } from './utileria';

const parametros = new URLSearchParams(location.search);
const [ANCHO, ALTO] = (parametros.get('formato') === '16x9' ? [1920, 1080] : [1080, 1920]) as [number, number];
const ESCALA = Number(parametros.get('escala') ?? 1);
const TOMAS = Number(parametros.get('tomas') ?? 10);
const PARADO = ALTO > ANCHO;

const lienzo = document.querySelector<HTMLCanvasElement>('#cuadro')!;
lienzo.width = ANCHO * ESCALA;
lienzo.height = ALTO * ESCALA;
const ctx = lienzo.getContext('2d')!;
const estudio = new Estudio(ANCHO * ESCALA, ALTO * ESCALA);
const rotulos = new Rotulos(ctx, ANCHO, ALTO, ESCALA);
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

// Clóset ---------------------------------------------------------------------------

const PROFUNDO = 60;
/** El clóset del diseñador, con repisas en el cuerpo del medio en lugar de la barra. */
function piezasVideo(ancho: number, alto: number): Pieza[] {
  const lista = piezasCloset({ anchoCm: ancho, altoCm: alto, fondoCm: PROFUNDO, puertas: 'batientes', cajones: 3, color: 'blanco', espesor: 18, tirador: { modelo: 'barra-tubular', acabado: 'negro-mate' } });
  const alta = lista.find((p) => p.id === 'c2-repisa-alta')!;
  const piso = lista.find((p) => p.id === 'c2-piso')!;
  const desde = piso.y + piso.h;
  for (let i = 1; i <= 3; i++) lista.push({ ...alta, id: `c2-repisa-${i}`, y: desde + ((alta.y - desde) * i) / 4 });
  return lista.filter((p) => p.id !== 'c2-barra');
}

const guardados = new Map<string, Mueble>();
function closet(ancho: number, alto: number, indice: number): Mueble {
  const clave = `${ancho.toFixed(2)}x${alto.toFixed(2)}-${indice}`;
  const listo = guardados.get(clave);
  if (listo) return listo;
  // Mientras cambia de medida se arma uno nuevo por toma; se guardan pocos.
  if (guardados.size > 24) {
    const [vieja, mueble] = guardados.entries().next().value!;
    mueble.liberar();
    guardados.delete(vieja);
  }
  const { color, acabado } = COLORES[indice];
  const m = new Mueble(piezasVideo(ancho, alto), { color, tirador: { modelo: 'barra-tubular', acabado } });
  guardados.set(clave, m);
  return m;
}

const vueloCloset = (id: string, centro: Vector3, i: number) => {
  const lado = i % 2 ? 1 : -1;
  if (/puerta/.test(id)) return { desde: v(centro.x * 1.1, 0.35, 3.4), giro: new Euler(0.25, lado * 1.9, lado * 0.25) };
  if (/lateral/.test(id)) return { desde: v(Math.sign(centro.x || lado) * 2.6, 0.5, 2.6), giro: new Euler(0.3, lado * 1.5, lado * 0.5) };
  if (/techo|repisa-alta/.test(id)) return { desde: v(lado * 0.8, 2.6, 1.6), giro: new Euler(1.2, 0.4, lado * 0.8) };
  if (/fondo/.test(id)) return { desde: v(centro.x * 0.8, 0.5, 4.2), giro: new Euler(0, 2.6 * lado, 0.2) };
  if (/piso|zocalo/.test(id)) return { desde: v(lado * 1.2, 0.35, 3.8), giro: new Euler(0.6, lado * 0.9, 0) };
  return { desde: v(lado * 2.2, 0.9, 2.6), giro: new Euler(lado * 0.8, 0.6, lado * 1.2) };
};

const cuartoCloset = new Group();
const plantaCloset = planta(3, 1.45);
const sol = ventanaDeSol(v(0.35, 1.75, 0));
const lineaColor = barrido(2.4, 0.6);
const interior = new Group();
const leds: TiraLed[] = [];

function armarCuartoCloset() {
  cuartoCloset.add(pieza('#e6e1d8'));
  plantaCloset.grupo.position.set(1.86, 0, 0.62);
  const tapete = alfombra(2.5, 1.35);
  tapete.position.set(-0.1, 0, 1.75);
  cuartoCloset.add(plantaCloset.grupo, tapete, sol.grupo, lineaColor, interior);

  // Lo de adentro, para un clóset de 270 × 240: tres cuerpos de 90 cm.
  const z = 0.29;
  const barra = 1.925;
  const poner = (g: Group, x: number, y: number, dz = 0) => {
    g.position.set(x, y, z + dz);
    interior.add(g);
  };
  poner(ropa(0.76, 13, 4, 1.02), -0.9, barra);
  poner(ropa(0.78, 14, 9, 1.28), 0.9, barra);
  const alta = 1.985 + 0.018;
  poner(caja(0.36, 0.24, 0.34), -1.1, alta);
  poner(caja(0.36, 0.24, 0.34, '#bfb09a'), -0.7, alta);
  poner(caja(0.34, 0.2, 0.34, '#c9bda9'), 1.08, alta);
  poner(doblada(4, 8, 0.32), 0.68, alta);
  poner(caja(0.38, 0.22, 0.34, '#bfb09a'), 0.2, alta);
  poner(doblada(3, 21, 0.3), -0.22, alta);
  const [desde, hasta] = [0.118, 1.985];
  const nivel = (i: number) => (i ? desde + ((hasta - desde) * i) / 4 + 0.018 : desde);
  poner(caja(0.38, 0.26, 0.36, '#cbbda6'), -0.21, nivel(0));
  poner(caja(0.38, 0.26, 0.36, '#cbbda6'), 0.21, nivel(0));
  poner(doblada(6, 31, 0.32), -0.22, nivel(1));
  poner(doblada(5, 33, 0.32), 0.2, nivel(1));
  poner(doblada(4, 35, 0.32), -0.22, nivel(2));
  const jarron = florero(4, 0.72);
  poner(jarron, 0.2, nivel(2), 0.04);
  poner(doblada(5, 37, 0.32), 0.2, nivel(3));
  poner(caja(0.34, 0.2, 0.34, '#d8ccb8'), -0.21, nivel(3));

  const tira = (largo: number, potencia: number, x: number, y: number, dz: number, dy = -0.16, luces = 1) => {
    const t = new TiraLed(largo, potencia, luces, 1.35, dy, dz);
    t.grupo.position.set(x, y, 0.555);
    interior.add(t.grupo);
    leds.push(t);
  };
  for (const x of [-0.9, 0.9]) tira(0.85, 0.42, x, 1.978, 0.04, -0.3);
  for (const i of [1, 2, 3, 4]) tira(0.85, 0.11, 0, i === 4 ? 1.978 : nivel(i) - 0.024, -0.05, -0.1);
}

// Cocina ---------------------------------------------------------------------------

const cuartoCocina = new Group();
let cocina: Mueble;
const adornos = new Group();
const ledsCocina: TiraLed[] = [];

function armarCuartoCocina() {
  const o = {
    forma: 'L' as const,
    muroACm: 320,
    muroBCm: 210,
    aereos: true,
    color: 'verde-boreal',
    colorAereos: 'roble-santana',
    cubierta: { linea: 'cuarzo', diseno: 'calacatta-soft' },
    tirador: { modelo: 'barra-tubular', acabado: 'dorado-cepillado' },
  };
  const espacios = { refrigerador: false, cocina: true };
  cocina = new Mueble(piezasCocina(o, espacios), { color: o.color, aereos: o.colorAereos, cubierta: o.cubierta, tirador: o.tirador }, huecosCocina(o, espacios));
  cuartoCocina.add(pieza('#e8e3db', cocina.X(0)), cocina.grupo, adornos);
  const poner = (g: Group, x: number, y: number, z: number, giro = 0) => {
    g.position.set(x, y, z);
    g.rotation.y = giro;
    adornos.add(g);
  };
  const y = 0.9;
  poner(florero(8, 1.05), cocina.X(26), y, 0.24);
  poner(fuente(), cocina.X(285), y, 0.3);
  poner(tablas(materialMelamina('coihue')), cocina.X(105), y, 0.07);
  const planta2 = planta(12, 1.2);
  planta2.mover(0);
  poner(planta2.grupo, cocina.X(322) + 0.3, 0, 0.35);
  for (const [x, z, largo, giro] of [
    [cocina.X(105), 0.3, 1.0, 0],
    [cocina.X(270), 0.3, 0.9, 0],
    [cocina.X(30), 1.05, 1.5, Math.PI / 2],
  ]) {
    const t = new TiraLed(largo, 0.4, 1, 1.5, -0.12, 0);
    t.grupo.position.set(x, 1.494, z);
    t.grupo.rotation.y = giro;
    adornos.add(t.grupo);
    ledsCocina.push(t);
  }
}

const vueloCocina = (id: string, centro: Vector3, i: number) => {
  const lado = i % 2 ? 1 : -1;
  if (/refrigerador|cocina|campana|lavaplatos/.test(id)) return { desde: v(0, 2.6, 0.4), giro: new Euler(0, 0, 0) };
  if (/cubierta/.test(id)) return { desde: v(0.5, 1.6, 1.4), giro: new Euler(0.25, 0.3, 0.2) };
  if (/aereo/.test(id)) return { desde: v(0.4 + centro.x * 0.3, 1.8, 1.6), giro: new Euler(0.5, lado * 0.9, lado * 0.4) };
  return { desde: v(0.6 + centro.x * 0.3, 0.4, 2.4), giro: new Euler(0.4, lado * 1.2, lado * 0.3) };
};

// Muro grafito: el celular y el cierre -------------------------------------------------

const cuartoMarca = new Group();
const celular = new Group();
const pantalla = document.createElement('canvas');
pantalla.width = 780;
pantalla.height = 1688;
const texturaPantalla = new CanvasTexture(pantalla);
texturaPantalla.colorSpace = SRGBColorSpace;
texturaPantalla.anisotropy = 8;
const logo = new Group();
const partesLogo: { nodo: Group; llega: number; desde: Vector3; giro: Euler }[] = [];
let palabra: Group;

function redondeado(w: number, h: number, r: number) {
  const s = new Shape();
  const [x, y] = [-w / 2, -h / 2];
  s.moveTo(x + r, y).lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** Un trazo del logo con espesor, como cortado en melamina. `k` pasa de unidades del trazo a metros. */
function trazo(d: string, k: number, espesor: number, material: Material, cx: number, cy: number) {
  const formas = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap((p) => p.toShapes());
  return formas.map((f) => {
    const canto = 0.0035;
    const g: BufferGeometry = new ExtrudeGeometry(f, { depth: espesor / k, bevelEnabled: true, bevelThickness: canto / k, bevelSize: canto / k, bevelOffset: -canto / k, bevelSegments: 2, curveSegments: 10 });
    g.translate(-cx, -cy, 0);
    g.scale(k, -k, k);
    // Al dar vuelta el eje y, las caras quedan al revés.
    const idx = g.getIndex();
    if (idx) for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i); idx.setX(i, idx.getX(i + 1)); idx.setX(i + 1, a); }
    else {
      for (const clave of ['position', 'normal', 'uv']) {
        const a = g.getAttribute(clave);
        const n = a.itemSize;
        const arr = a.array as Float32Array;
        for (let i = 0; i < a.count; i += 3) for (let j = 0; j < n; j++) { const t = arr[i * n + j]; arr[i * n + j] = arr[(i + 1) * n + j]; arr[(i + 1) * n + j] = t; }
      }
    }
    g.computeVertexNormals();
    const m = new Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  });
}

function armarCuartoMarca() {
  cuartoMarca.add(pieza('#3a4049'), celular, logo);
  const [w, h, r] = [0.72, 1.5, 0.1];
  const cuerpo = new Mesh(
    new ExtrudeGeometry(redondeado(w, h, r), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 5, curveSegments: 20 }),
    new MeshStandardMaterial({ color: '#15171a', roughness: 0.3, metalness: 0.7, envMap: estudio.ambiente, envMapIntensity: 1.2 }),
  );
  cuerpo.castShadow = true;
  const [pw, ph] = [w - 0.03, h - 0.03];
  const g = new ShapeGeometry(redondeado(pw, ph, r - 0.015), 20);
  const uv = g.getAttribute('uv');
  const pos = g.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / pw + 0.5, pos.getY(i) / ph + 0.5);
  const vidrio = new Mesh(g, new MeshBasicMaterial({ map: texturaPantalla }));
  vidrio.position.z = 0.0665;
  celular.add(cuerpo, vidrio);

  const celeste = new MeshStandardMaterial({ color: '#17D4DF', roughness: 0.45 });
  const blanco = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
  const k = 0.92 / 290;
  const piezasLogo = [...trazo(MARCO, k, 0.07, celeste, 145, 178), ...CASA.split(/(?<=Z)/).flatMap((d) => trazo(d, k, 0.05, blanco, 145, 178))];
  const vuelos: [Vector3, Euler][] = [
    [v(0, 1.6, 1.6), new Euler(1.4, 0.3, 0.2)],
    [v(0, -1.6, 1.8), new Euler(-1.2, 0.4, 0)],
    [v(-1.6, 0.2, 2), new Euler(0.2, 1.8, 0.3)],
    [v(1.6, -0.2, 2.2), new Euler(0.4, -2, 0.2)],
  ];
  piezasLogo.forEach((m, i) => {
    const nodo = new Group();
    nodo.add(m);
    logo.add(nodo);
    partesLogo.push({ nodo, llega: 43 + i * 0.22, desde: vuelos[i][0], giro: vuelos[i][1] });
  });
  palabra = new Group();
  const kt = 1.62 / TEXTO.ancho;
  // Las patas de la A se cruzan en la punta del trazo original; así no se puede cortar en 3D, se juntan en un punto.
  const [a1, a2, ...resto] = TEXTO_RESTO.replace('L1531.62 82.43H1595.87L', 'L1563.75 159.7L').split(/(?<=Z)/);
  const letras = [a1, a2, resto.join('')];
  palabra.add(...trazo(TEXTO_M, kt, 0.03, celeste, TEXTO.ancho / 2, 350), ...letras.flatMap((d) => trazo(d, kt, 0.03, blanco, TEXTO.ancho / 2, 350)));
  palabra.position.y = -0.8;
  logo.add(palabra);
}

const imagenes: Record<string, HTMLImageElement> = {};
function dibujarPantalla(u: number) {
  const x = pantalla.getContext('2d')!;
  const [w, h] = [pantalla.width, pantalla.height];
  const { a, b, c } = imagenes;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, w, h);
  const poner = (img: HTMLImageElement | undefined, dy = 0) => img && x.drawImage(img, 0, dy, w, h);
  // Toca un color, la página baja y toca el botón de WhatsApp.
  const baja = suave(tramo(u, 38.85, 39.55));
  poner(u < 38.1 ? a : b, -h * baja);
  if (baja > 0) poner(c, h * (1 - baja));
  const toque = (u0: number, px: number, py: number) => {
    const llega = llegar(tramo(u, u0 - 0.9, u0 - 0.1));
    const sale = tramo(u, u0 + 0.25, u0 + 0.6);
    if (llega <= 0 || sale >= 1) return;
    const aprieta = 1 - 0.22 * Math.sin(Math.PI * tramo(u, u0 - 0.12, u0 + 0.2));
    const [cx, cy] = [mezclar(px + 220, px, llega), mezclar(py + 320, py, llega)];
    const onda = tramo(u, u0, u0 + 0.6);
    if (onda > 0) {
      x.strokeStyle = `rgba(23,212,223,${1 - onda})`;
      x.lineWidth = 12;
      x.beginPath();
      x.arc(cx, cy, 46 + 90 * llegar(onda), 0, 7);
      x.stroke();
    }
    x.globalAlpha = llega * (1 - sale);
    x.fillStyle = 'rgba(23,212,223,0.85)';
    x.strokeStyle = '#fff';
    x.lineWidth = 7;
    x.beginPath();
    x.arc(cx, cy, 44 * aprieta, 0, 7);
    x.fill();
    x.stroke();
    x.globalAlpha = 1;
  };
  const [t1, t2] = toques;
  toque(38, t1[0], t1[1]);
  toque(40.4, t2[0], t2[1]);
  // La isla de la cámara
  x.fillStyle = '#000';
  x.beginPath();
  x.roundRect(w / 2 - 105, 22, 210, 58, 29);
  x.fill();
  texturaPantalla.needsUpdate = true;
}
let toques: [number, number][] = [
  [100, 1100],
  [390, 1500],
];

// Tablas que cruzan frente a la cámara: tapan el corte entre dos escenas.
const telon = new Group();
const tablaTelon = new Mesh<BufferGeometry, Material>(placa(150, 190, 2, { veta: 'y' }), new MeshStandardMaterial());
telon.add(tablaTelon);
tablaTelon.position.z = -1.1;
const TELONES = [
  { u: E.cocina, material: () => materialMelamina('nogal-amazonico'), lado: 1 },
  { u: E.celular, material: () => materialMelamina('verde-boreal'), lado: -1 },
  { u: E.cierre, material: () => new MeshStandardMaterial({ color: '#17D4DF', roughness: 0.6 }), lado: 1 },
];

// Cámara ----------------------------------------------------------------------------

/** Clave de cámara: pulso, giro alrededor del mueble (rad), altura del ojo, distancia, a dónde mira y ángulo del lente. */
type Clave = [u: number, giro: number, ojo: number, lejos: number, mx: number, my: number, mz: number, fov: number, lente?: number];

function camino(claves: Clave[], u: number): Toma {
  let i = claves.findIndex((c) => c[0] > u) - 1;
  if (i === -2) i = claves.length - 2;
  i = Math.max(0, i);
  const [a, b] = [claves[i], claves[i + 1]];
  const k = limitar((u - a[0]) / (b[0] - a[0]));
  // Curva suave que pasa por las claves sin frenar en cada una.
  const [p, q] = [claves[Math.max(0, i - 1)], claves[Math.min(claves.length - 1, i + 2)]];
  const valor = (j: number) => {
    const [x0, x1, x2, x3] = [p[j] ?? 0, a[j] ?? 0, b[j] ?? 0, q[j] ?? 0];
    const m1 = b[0] === p[0] ? 0 : ((x2 - x0) / (b[0] - p[0])) * (b[0] - a[0]);
    const m2 = q[0] === a[0] ? 0 : ((x3 - x1) / (q[0] - a[0])) * (b[0] - a[0]);
    const [k2, k3] = [k * k, k * k * k];
    return (2 * k3 - 3 * k2 + 1) * x1 + (k3 - 2 * k2 + k) * m1 + (-2 * k3 + 3 * k2) * x2 + (k3 - k2) * m2;
  };
  const [giro, ojo, lejos, mx, my, mz, fov, lente] = [1, 2, 3, 4, 5, 6, 7, 8].map(valor);
  return { pos: v(mx + Math.sin(giro) * lejos, ojo, mz + Math.cos(giro) * lejos), mira: v(mx, my, mz), fov, lente };
}

// En horizontal el mueble va a la derecha y el texto a la izquierda; la cámara queda más cerca.
const CLOSET: Clave[] = PARADO
  ? [
      [0, 0.1, 1.45, 9.4, 0, 1.52, 0.3, 34],
      [4, 0.02, 1.5, 8.9, 0, 1.52, 0.3, 34],
      [8, -0.2, 1.5, 9, 0, 1.52, 0.3, 34],
      [10, -0.12, 1.5, 9.3, 0, 1.52, 0.3, 34],
      [12, 0.18, 1.58, 11.4, 0, 1.68, 0.3, 34],
      [14.4, 0.3, 1.6, 11.3, 0, 1.72, 0.3, 34],
      [16, 0.34, 1.55, 10.2, 0, 1.6, 0.3, 34],
      [20, 0.1, 1.45, 9.6, 0, 1.5, 0.3, 34],
      [23, -0.16, 1.45, 8.6, 0, 1.48, 0.3, 34],
      [25.2, -0.14, 1.5, 6.3, -0.35, 1.5, 0.3, 36],
      [27.5, -0.04, 1.5, 5.5, -0.05, 1.5, 0.3, 36],
      [30.4, 0.12, 1.5, 5.1, 0.42, 1.48, 0.3, 36],
    ]
  : [
      [0, 0.1, 1.4, 8, -1.15, 1.4, 0.3, 32],
      [4, 0.02, 1.4, 7.5, -1.15, 1.4, 0.3, 32],
      [8, -0.2, 1.4, 7.4, -1.15, 1.35, 0.3, 32],
      [10, -0.12, 1.4, 7.8, -1.2, 1.35, 0.3, 32],
      [12, 0.16, 1.4, 9.2, -1.55, 1.4, 0.3, 32],
      [14.4, 0.26, 1.4, 9.1, -1.55, 1.4, 0.3, 32],
      [16, 0.3, 1.4, 8.2, -1.25, 1.35, 0.3, 32],
      [20, 0.1, 1.4, 7.6, -1.1, 1.3, 0.3, 32],
      [23, -0.16, 1.4, 6.8, -0.95, 1.3, 0.3, 32],
      [25.2, -0.12, 1.35, 5.3, -0.9, 1.25, 0.3, 33],
      [27.5, -0.02, 1.35, 4.9, -0.8, 1.24, 0.3, 33],
      [30.4, 0.12, 1.35, 4.7, -0.65, 1.24, 0.3, 33],
    ];
const COCINA: Clave[] = PARADO
  ? [
      [29.6, 0.6, 1.72, 8.3, -0.3, 1.66, 0.5, 34],
      [32.6, 0.46, 1.66, 7.5, -0.35, 1.62, 0.5, 34],
      [36.4, 0.3, 1.6, 7, -0.42, 1.58, 0.5, 34],
    ]
  : [
      [29.6, 0.6, 1.7, 5.9, -0.8, 1.2, 0.5, 34],
      [32.6, 0.46, 1.6, 5.4, -0.85, 1.2, 0.5, 34],
      [36.4, 0.3, 1.55, 5.1, -0.9, 1.2, 0.5, 34],
    ];

// El cuadro ---------------------------------------------------------------------------

type Escena = 'closet' | 'cocina' | 'celular' | 'cierre';
const escenaEn = (u: number): Escena => (u < E.cocina ? 'closet' : u < E.celular ? 'cocina' : u < E.cierre ? 'celular' : 'cierre');
let activos: Mueble[] = [];
const [corteNuevo, corteViejo] = [new Plane(v(-1, 0, 0), 0), new Plane(v(1, 0, 0), 0)];

/** Los materiales se comparten entre muebles: cada corte se deshace antes del cuadro siguiente, o le faltarían piezas a otra escena. */
const cortados = new Set<Material>();
function sinCortes() {
  for (const m of cortados) m.clippingPlanes = null;
  cortados.clear();
}
function cortar(m: Mueble, plano: Plane) {
  m.grupo.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const material = o.material as Material;
    material.clippingPlanes = [plano];
    cortados.add(material);
  });
}

function ponerCloset(t: number) {
  const u = t / PULSO;
  sol.mover(t);
  plantaCloset.mover(t);
  const { ancho, alto } = medidas(u);
  let indice = 0;
  COLORES.forEach((c, i) => { if (u >= c.u) indice = i; });
  const avance = indice ? suave(tramo(u, COLORES[indice].u, COLORES[indice].u + BARRIDO)) : 1;
  const [w, h] = [u < E.medida ? 240 : ancho, u < E.medida ? 240 : alto];
  const nuevos = [closet(w, h, indice)];
  if (avance < 1) nuevos.push(closet(w, h, indice - 1));
  for (const m of activos) if (!nuevos.includes(m)) m.grupo.removeFromParent();
  for (const m of nuevos) if (m.grupo.parent !== cuartoCloset) cuartoCloset.add(m.grupo);
  activos = nuevos;

  const x = mezclar(-w / 200 - 0.05, w / 200 + 0.05, avance);
  corteNuevo.constant = x;
  corteViejo.constant = -x;
  lineaColor.visible = avance > 0 && avance < 1;
  lineaColor.position.x = x;
  if (avance < 1) cortar(nuevos[0], corteNuevo);
  if (nuevos[1]) cortar(nuevos[1], corteViejo);

  // La planta se corre cuando el clóset crece.
  plantaCloset.grupo.position.x = w / 200 + 0.42;

  const pose = {
    armado: u < 8.6 ? (p: { id: string }) => llegar(tramo(u, llegadaCloset(p.id) - 1.25, llegadaCloset(p.id))) : undefined,
    vuelo: (p: { id: string; centro: Vector3 }, i: number) => vueloCloset(p.id, p.centro, i),
    abierto: (id: string) => {
      const c = Number(id[1]) - 1;
      // Las puertas vecinas llegan casi a 90°: más abiertas, se cruzarían entre ellas.
      if (/puerta/.test(id)) return resorte(u - 23.2 - c * 0.3 - (id.endsWith('2') ? 0.12 : 0), 0.34, 0.85) * (/c1-puerta-1|c3-puerta-2/.test(id) ? 1 : 0.835);
      const cajon = Number(id.match(/cajon-(\d)/)?.[1] ?? 0);
      return cajon ? resorte(u - 24.4 - (3 - cajon) * 0.3, 0.45, 0.85) * [0, 0.25, 0.55, 0.95][cajon] : 0;
    },
  };
  for (const m of nuevos) {
    m.posar(pose);
    // Los cajones de adentro son un poco más angostos: así salen sin topar con las puertas abiertas.
    for (const n of [1, 2, 3]) for (const c of [1, 2, 3]) m.parte(`c${c}-cajon-${n}`)?.nodo.scale.setX(0.85);
  }

  const adentro = u > 23;
  interior.visible = adentro;
  const luz = tramo(u, 24.4, 25.4);
  for (const [i, l] of leds.entries()) l.encender(suave(limitar(luz * 1.6 - (i % 6) * 0.1)));
  estudio.dia = mezclar(1, 0.66, suave(tramo(u, 23.6, 25.4)));
  estudio.foco.set(0, 1.2, 0.3);
  estudio.alcance = PARADO ? 3.4 : 5.6;
  return camino(CLOSET, u);
}

function ponerCocina(t: number) {
  const u = t / PULSO;
  sol.mover(t);
  cocina.posar({
    armado: (p, i) => llegar(tramo(u, llegadaCocina(p.id, i) - 1.2, llegadaCocina(p.id, i))),
    vuelo: (p, i) => vueloCocina(p.id, p.centro, i),
  });
  adornos.children.forEach((a, i) => {
    const k = resorte(u - 32 - i * 0.1, 0.9, 0.7);
    a.scale.setScalar(Math.max(0.0001, k));
  });
  for (const l of ledsCocina) l.encender(suave(tramo(u, 32.5, 33.3)));
  estudio.dia = mezclar(1, 0.8, suave(tramo(u, 32.4, 33.4)));
  estudio.foco.set(0, 1.1, 0.9);
  estudio.alcance = PARADO ? 3.4 : 5.6;
  return camino(COCINA, u);
}

const CENTRO_MARCA = v(0, 3.4, 0);
function ponerMarca(t: number): Toma {
  const u = t / PULSO;
  sol.mover(t);
  estudio.dia = 1.15;
  estudio.foco.copy(CENTRO_MARCA);
  estudio.alcance = 2.4;
  const enCelular = u < E.cierre;
  celular.visible = enCelular;
  logo.visible = !enCelular;
  if (enCelular) {
    dibujarPantalla(u);
    const k = resorte(u - 35.7, 0.55, 0.72);
    const [x, y] = PARADO ? [0, -0.56] : [0.72, 0];
    celular.scale.setScalar(PARADO ? 1.42 : 1.5);
    celular.position.copy(CENTRO_MARCA).add(v(x + 0.6 * (1 - k), y - 2.2 * (1 - k), 0.62 + Math.sin(u * 0.8) * 0.015));
    celular.rotation.set(-0.05 + 0.3 * (1 - k), mezclar(-0.34, 0.2, suave(tramo(u, 36, 41.6))) + 0.9 * (1 - k), 0.03 * Math.sin(u * 0.7));
  } else {
    for (const p of partesLogo) {
      const f = 1 - llegar(tramo(u, p.llega - 1.1, p.llega));
      p.nodo.position.copy(p.desde).multiplyScalar(f).add(v(0, 0, 0.09));
      p.nodo.rotation.set(p.giro.x * f, p.giro.y * f, p.giro.z * f);
    }
    palabra.children.forEach((m, i) => {
      const k = llegar(tramo(u, 43.3 + i * 0.06, 44.1 + i * 0.06));
      m.position.set(0, 0, mezclar(-0.05, 0.03, k));
      m.visible = k > 0;
    });
    const [x, y, s] = PARADO ? [0, 0.7, 0.92] : [-0.95, 0.12, 1.0];
    logo.position.copy(CENTRO_MARCA).add(v(x, y, 0));
    logo.scale.setScalar(s);
  }
  const k = enCelular ? tramo(u, 36, 42) : tramo(u, 42, 50);
  const lejos = PARADO ? mezclar(6.6, 6.2, k) : mezclar(5.2, 4.9, k);
  const giro = enCelular ? mezclar(0.12, -0.08, k) : mezclar(-0.2, 0.06, llegar(limitar(k * 1.2)));
  return { pos: CENTRO_MARCA.clone().add(v(Math.sin(giro) * lejos, 0.05, Math.cos(giro) * lejos)), mira: CENTRO_MARCA, fov: 32 };
}

function poner(t: number): Toma {
  const u = t / PULSO;
  sinCortes();
  const cual = escenaEn(u);
  cuartoCloset.visible = cual === 'closet';
  cuartoCocina.visible = cual === 'cocina';
  cuartoMarca.visible = cual === 'celular' || cual === 'cierre';
  const duenio = cual === 'closet' ? cuartoCloset : cual === 'cocina' ? cuartoCocina : cuartoMarca;
  if (sol.grupo.parent !== duenio) duenio.add(sol.grupo);
  const centro = cual === 'closet' ? v(0.35, 1.75, 0) : cual === 'cocina' ? v(0.5, 1.5, 0) : CENTRO_MARCA.clone().add(v(-0.2, 0.5, 0));
  sol.grupo.position.copy(centro).add(sol.grupo.userData.hacia as Vector3);
  const toma = cual === 'closet' ? ponerCloset(t) : cual === 'cocina' ? ponerCocina(t) : ponerMarca(t);

  // El telón va pegado a la cámara.
  telon.visible = false;
  for (const c of TELONES) {
    const k = tramo(u, c.u - 0.42, c.u + 0.42);
    if (k <= 0 || k >= 1) continue;
    telon.visible = true;
    tablaTelon.material = (c as { listo?: Material }).listo ??= c.material();
    telon.position.copy(toma.pos);
    telon.lookAt(toma.pos.clone().multiplyScalar(2).sub(toma.mira));
    const recorrido = PARADO ? 1.25 : 1.75;
    tablaTelon.position.x = c.lado * mezclar(-recorrido, recorrido, k);
    tablaTelon.rotation.set(0, c.lado * 0.25 * (0.5 - k), c.lado * 0.08 * (0.5 - k));
  }
  return toma;
}

/** Dónde cae en la pantalla (en píxeles de 1080 × 1920) un punto de la escena, con la cámara del cuadro. */
function proyectar(p: Vector3): [number, number] {
  const q = p.clone().project(estudio.camara);
  return [((q.x + 1) / 2) * ANCHO, ((1 - q.y) / 2) * ALTO];
}

function dibujar(cuadro: number, portada = false) {
  const t = cuadro / CUADROS;
  const u = t / PULSO;
  const cual = escenaEn(u);
  // Las tomas no cruzan un corte: el obturador se acorta junto a él.
  const obturador = 0.5 / CUADROS;
  const corte = [E.cocina, E.celular, E.cierre].find((c) => Math.abs(c * PULSO - t) <= obturador / 2);
  const centro = corte === undefined ? t : t >= corte * PULSO ? corte * PULSO + obturador / 2 : corte * PULSO - obturador / 2 - 1e-6;
  const imagen = estudio.cuadro(Math.max(0, centro), obturador, TOMAS, poner, {
    halo: cual === 'closet' && u > 23 ? 0.5 : cual === 'cocina' ? 0.4 : 0.3,
    exposicion: cual === 'closet' || cual === 'cocina' ? 1.1 : 1,
    vineta: cual === 'celular' || cual === 'cierre' ? 0.42 : 0.2,
    cuadro,
  });
  // Los rótulos se calculan con la cámara justo en el instante del cuadro.
  const toma = poner(t);
  estudio.camara.fov = toma.fov;
  estudio.camara.position.copy(toma.pos);
  estudio.camara.up.set(0, 1, 0);
  estudio.camara.lookAt(toma.mira);
  estudio.camara.updateProjectionMatrix();
  estudio.camara.updateMatrixWorld();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(imagen, 0, 0);
  if (portada) rotulos.portada();
  else rotulos.dibujar(u, proyectar);
}

async function preparar() {
  await bajarManilla('barra-tubular');
  await document.fonts.load('800 80px Montserrat', 'AÑ¿');
  await document.fonts.load('600 40px Inter', 'AÑ¿');
  await Promise.all(
    ['a', 'b', 'c'].map(
      (k) =>
        new Promise<void>((listo) => {
          const img = new Image();
          img.onload = () => { imagenes[k] = img; listo(); };
          img.onerror = () => { console.warn(`falta la pantalla ${k}`); listo(); };
          img.src = `./pantallas/${k}.png`;
        }),
    ),
  );
  const dato = await fetch('./pantallas/toques.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (dato) toques = dato;
  armarCuartoCloset();
  armarCuartoCocina();
  armarCuartoMarca();
  sol.grupo.userData.hacia = sol.grupo.position.clone().sub(v(0.35, 1.75, 0));
  estudio.escena.add(cuartoCloset, cuartoCocina, cuartoMarca, telon);
  materialTirador('negro-mate');
}

await preparar();
Object.assign(window, {
  /** Dibuja el cuadro y lo devuelve como JPG en base64. */
  async seek(cuadro: number, calidad = 0.97, portada = false) {
    dibujar(cuadro, portada);
    return lienzo.toDataURL('image/jpeg', calidad).split(',')[1];
  },
  ficha: { cuadros: Math.round(DURACION * CUADROS), porSegundo: CUADROS, ancho: ANCHO, alto: ALTO, pulso: PULSO, duracion: DURACION, golpes: golpes() },
});
