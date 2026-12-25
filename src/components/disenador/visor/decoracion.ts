import {
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  BufferGeometry as Geometria,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector2,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Diseno } from '../../../lib/disenador/diseno';
import { esSuelta } from '../../../lib/disenador/diseno';
import type { Armado, Zona } from '../../../lib/disenador/piezas';
import { S } from './geometrias';

/**
 * La decoración del render final: planta, fruta, tablas y pisos de bar. Solo ambienta: no va incluida y nunca
 * aparece mientras se diseña. Todo se dibuja aquí, sin bajar archivos.
 */

const material = (color: string, aspereza: number) => new MeshStandardMaterial({ color: new Color(color), roughness: aspereza });
/** Siempre los mismos números: el mismo diseño da siempre el mismo render. */
const azar = (i: number, k = 1) => (Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1;
const parejo = (i: number, k = 1) => Math.abs(azar(i, k));

function malla(g: BufferGeometry, m: Material): Mesh {
  const x = new Mesh(g, m);
  x.castShadow = x.receiveShadow = true;
  return x;
}

/** Un objeto de torno: perfil [radio, alto] en cm, de abajo hacia arriba. */
const torno = (perfil: [number, number][], m: Material) => malla(new LatheGeometry(perfil.map(([r, y]) => new Vector2(r * S, y * S)), 40), m);

/** Una hoja curva de `largo` cm que nace en el origen y cae hacia afuera. */
function hoja(largo: number, ancho: number, giro: number, sube: number, cae: number): BufferGeometry {
  const N = 8;
  const pos: number[] = [];
  const indice: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const r = largo * (t * Math.cos(sube * (1 - t * 0.4)));
    const y = largo * (Math.sin(sube) * t - cae * t * t);
    const medio = ancho * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)) ** 0.8;
    for (const [lado, hunde] of [[-1, 0.12], [0, 0], [1, 0.12]]) {
      const [a, b] = [r, lado * medio * 0.5];
      pos.push((a * Math.cos(giro) - b * Math.sin(giro)) * S, (y + hunde * medio) * S, (a * Math.sin(giro) + b * Math.cos(giro)) * S);
    }
  }
  for (let i = 0; i < N; i++) for (const k of [0, 1]) {
    const a = i * 3 + k;
    indice.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
  }
  const g = new Geometria();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(indice);
  g.computeVertexNormals();
  return g;
}

function planta(alto: number): Group {
  const g = new Group();
  const maceta = torno([[0, 0], [5.2, 0], [6.4, 1], [7.2, 11], [6.6, 11], [6.4, 9.6], [0, 9.6]], material('#e9e5dd', 0.75));
  const verde = material('#5f7f54', 0.6);
  verde.side = 2;
  const hojas = Array.from({ length: 34 }, (_, i) => {
    const h = hoja(alto * (0.45 + 0.4 * parejo(i)), 4.2 + 2.4 * parejo(i, 2), i * 2.4 + parejo(i, 3), 1.42 - (i / 34) * 0.95, 0.12 + 0.4 * parejo(i, 4));
    return h.translate(0, 9.5 * S, 0);
  });
  g.add(maceta, malla(mergeGeometries(hojas), verde));
  return g;
}

function frutero(): Group {
  const g = new Group();
  g.add(torno([[0, 0], [5.5, 0], [6, 0.8], [11, 3.6], [14.5, 7.5], [14, 7.7], [10.4, 4.4], [5, 1.8], [0, 1.6]], material('#c9b18f', 0.7)));
  const fruta = [material('#e2b33c', 0.5), material('#8fa651', 0.45)];
  for (let i = 0; i < 7; i++) {
    const [r, a] = i === 6 ? [0, 0] : [6.6, (i / 6) * Math.PI * 2];
    const f = malla(new SphereGeometry(3.7 * S, 24, 16), fruta[i % 3 === 2 ? 1 : 0]);
    f.position.set(Math.cos(a) * r * S, (i === 6 ? 9.6 : 6.6) * S, Math.sin(a) * r * S);
    f.scale.set(1.12, 0.95, 1);
    f.rotation.y = a * 1.7;
    g.add(f);
  }
  return g;
}

/** Dos tablas de cortar apoyadas en el muro y un jarro con utensilios. El muro queda en z = 0. */
function tablas(): Group {
  const g = new Group();
  const tabla = (r: number, x: number, z: number, m: Material) => {
    const t = malla(new CylinderGeometry(r * S, r * S, 1.6 * S, 56), m);
    t.rotation.x = Math.PI / 2 - 0.16;
    t.position.set(x * S, r * 0.99 * S, z * S);
    g.add(t);
  };
  tabla(16, 0, 4, material('#b98d5f', 0.65));
  tabla(11.5, 11, 6.6, material('#8a6242', 0.65));
  const jarro = torno([[0, 0], [5, 0], [5.4, 0.6], [5.4, 13], [4.9, 13], [4.9, 1], [0, 1]], material('#efece6', 0.5));
  jarro.position.set(-21 * S, 0, 9 * S);
  g.add(jarro);
  for (let i = 0; i < 4; i++) {
    const palo = malla(new CylinderGeometry(0.55 * S, 0.45 * S, 26 * S, 12), material(i % 2 ? '#c49a6c' : '#a87c52', 0.7));
    palo.position.set((-21 + (azar(i, 5) * 2.4)) * S, 16 * S, (9 + azar(i, 6) * 2.4) * S);
    palo.rotation.set(azar(i, 7) * 0.2, 0, azar(i, 8) * 0.22);
    g.add(palo);
  }
  return g;
}

function piso(): Group {
  const g = new Group();
  const [fierro, asiento] = [material('#1d1e20', 0.5), material('#b98d5f', 0.6)];
  g.add(torno([[0, 62], [16, 62], [17.5, 63], [17.5, 65], [16.4, 66], [0, 65.4]], asiento));
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const pata = malla(new CylinderGeometry(1.1 * S, 1.1 * S, 63.5 * S, 14), fierro);
    pata.position.set(Math.cos(a) * 15 * S, 31 * S, Math.sin(a) * 15 * S);
    pata.rotation.set(Math.sin(a) * -0.12, 0, Math.cos(a) * 0.12);
    g.add(pata);
  }
  const aro = torno([[16.6, 22], [17.6, 22], [17.6, 23.2], [16.6, 23.2], [16.6, 22]], fierro);
  g.add(aro);
  return g;
}

/** Los módulos con la cubierta despejada, de más ancho a más angosto. */
export function lugaresLibres(d: Diseno, zonas: Zona[]): Zona[] {
  const ancho = (z: Zona) => (z.mira === 'derecha' || z.mira === 'izquierda' ? z.d : z.w);
  return zonas
    .filter((z) => z.parte === 'abajo' && ['base', 'cajonera', 'abierto'].includes(d.filas[z.fila]![z.i].tipo) && ancho(z) >= 40)
    .sort((a, b) => ancho(b) - ancho(a));
}

/** Pone la decoración. `marco` da el grupo de una cara: x a lo ancho, y hacia arriba y z hacia quien la mira. */
export function decorar(grupo: Group, d: Diseno, armado: Armado, marco: (z: Zona) => Group) {
  const poner = (z: Zona, cosa: Group, x: number, y: number, fondo: number) => {
    const g = marco(z);
    cosa.position.set(x * S, y * S, -fondo * S);
    g.add(cosa);
    grupo.add(g);
  };
  const medidas = (z: Zona) => (z.mira === 'derecha' || z.mira === 'izquierda' ? { w: z.d, d: z.w } : { w: z.w, d: z.d });
  const libres = lugaresLibres(d, armado.zonas);
  const sueltas = libres.filter((z) => esSuelta(d.tipo, z.fila));
  const deMuro = libres.filter((z) => !esSuelta(d.tipo, z.fila));
  if (sueltas[0]) poner(sueltas[0], frutero(), medidas(sueltas[0]).w / 2, 90, medidas(sueltas[0]).d / 2);
  const [primero, segundo, tercero] = deMuro;
  // Las tablas miden 45 cm: en un módulo angosto va la planta.
  if (primero && medidas(primero).w >= 45) poner(primero, tablas(), medidas(primero).w / 2 + 3, 90, medidas(primero).d - 1);
  const sigue = primero && medidas(primero).w >= 45 ? segundo : primero;
  if (sigue) poner(sigue, planta(30), medidas(sigue).w / 2, 90, medidas(sigue).d - 22);
  if (tercero && !sueltas[0]) poner(tercero, frutero(), medidas(tercero).w / 2, 90, medidas(tercero).d / 2);

  if (!d.opciones.barra) return;
  for (const c of armado.piezas.filter((p) => p.tipo === 'cubierta')) {
    const z = armado.zonas.find((x) => esSuelta(d.tipo, x.fila) && c.id === `cubierta-${x.fila}1`);
    if (!z) continue;
    const caja = { ...c, fila: z.fila, i: z.i, parte: z.parte };
    const { w, d: fondo } = medidas(caja);
    // En la península, la cubierta sigue sobre el esquinero hasta el muro: ahí no se sienta nadie.
    const [desde, hasta] = z.mira === 'derecha' ? [0, w - 70] : z.mira === 'izquierda' ? [70, w] : [0, w];
    const n = Math.min(3, Math.floor((hasta - desde) / 58));
    for (let i = 0; i < n; i++) poner(caja, piso(), desde + ((i + 0.5) * (hasta - desde)) / n, 0, fondo - 4);
  }
}
