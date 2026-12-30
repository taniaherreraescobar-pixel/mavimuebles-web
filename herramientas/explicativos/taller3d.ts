/** El estudio blanco de los explicativos y las piezas que se muestran de cerca: planchas cortadas, cubiertas y muebles a la carta. */
import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { type Pieza, puertasPorAncho, repartirPuertas } from '../video/antes/pieza';
import { CUADROS, PULSO } from '../video/guion';
import { Estudio, type Toma } from '../video/estudio';
import { dado } from '../video/utileria';
import { ANCHO, c, escala, type Punto, TOMAS } from './pagina';

export const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const mate = (color: string, aspereza = 0.9) => new MeshStandardMaterial({ color: new Color(color), roughness: aspereza });
export function malla(g: BufferGeometry, m: Material | Material[], x = 0, y = 0, z = 0) {
  const o = new Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}

/** Un panel de la página donde se ve una escena 3D. Varios paneles del mismo porte comparten el mismo estudio. */
export class Plato {
  readonly estudio: Estudio;
  readonly escenas: Group[] = [];
  /** Curva de luz: 1 es lo normal. */
  exposicion = 1.18;

  constructor(readonly alto: number, claridad = 1) {
    this.estudio = new Estudio(Math.round(ANCHO * escala), Math.round(alto * escala));
    const e = this.estudio;
    e.escena.background = new Color('#f2f4f6');
    e.sol.color.set('#fff6ea');
    e.ventana.color.set('#ffffff');
    e.cielo.color.set('#f6f9ff');
    e.relleno.color.set('#ffffff').multiplyScalar(claridad);
    // El piso blanco devuelve luz: así lo de abajo no queda gris.
    e.relleno.groundColor.set('#eceff2').multiplyScalar(1.9 * claridad);
  }

  escena(piso = '#e6e9ec', muro = '#eceff1', conMuro = true) {
    const g = new Group();
    const suelo = malla(new PlaneGeometry(30, 24), mate(piso, 0.75), 0, 0, 8);
    suelo.rotation.x = -Math.PI / 2;
    suelo.castShadow = false;
    g.add(suelo);
    if (conMuro) {
      const fondo = malla(new PlaneGeometry(30, 14), mate(muro, 0.95), 0, 7, 0);
      fondo.castShadow = false;
      g.add(fondo);
    }
    g.visible = false;
    this.estudio.escena.add(g);
    this.escenas.push(g);
    return g;
  }

  /** Filma `g` en el instante `u` y lo pone en la página, con su borde de arriba en `y`. Devuelve cómo proyectar puntos. */
  filmar(g: Group, u: number, y: number, poner: (u: number) => Toma, { foco = v(0, 1, 0.4), alcance = 3.2, tomas = TOMAS, vineta = 0.05, alfa = 1 } = {}) {
    for (const o of this.escenas) o.visible = o === g;
    const e = this.estudio;
    e.foco.copy(foco);
    e.alcance = alcance;
    const t = u * PULSO;
    const imagen = e.cuadro(Math.max(0, t), 0.5 / CUADROS, tomas, (s) => poner(Math.max(0, s) / PULSO), { halo: 0.12, exposicion: this.exposicion, vineta, cuadro: Math.round(t * CUADROS) });
    c.save();
    c.globalAlpha = alfa;
    c.drawImage(imagen, 0, y, ANCHO, this.alto);
    c.restore();
    const toma = poner(u);
    const cam = e.camara;
    cam.fov = toma.fov;
    cam.position.copy(toma.pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(toma.mira);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    return (p: Vector3): Punto => {
      const q = p.clone().project(cam);
      return [((q.x + 1) / 2) * ANCHO, y + ((1 - q.y) / 2) * this.alto];
    };
  }
}

/** Pasa de una toma a otra. */
export function entre(a: Toma, b: Toma, k: number): Toma {
  return { pos: a.pos.clone().lerp(b.pos, k), mira: a.mira.clone().lerp(b.mira, k), fov: a.fov + (b.fov - a.fov) * k };
}

// Lo que hay dentro de una plancha ------------------------------------------------------
let astillas: CanvasTexture | null = null;
/** El corazón de la melamina: madera molida y prensada. La imagen cubre 12 cm. */
export function materialAglomerado(anchoCm: number, altoCm: number) {
  if (!astillas) {
    const t = document.createElement('canvas');
    t.width = t.height = 1024;
    const x = t.getContext('2d')!;
    x.fillStyle = '#b8935f';
    x.fillRect(0, 0, 1024, 1024);
    const azar = dado(11);
    const tonos = ['#d3b07c', '#a57f4e', '#c39e69', '#8d6a3f', '#dcbf90', '#b28a55', '#caa672'];
    for (let i = 0; i < 9000; i++) {
      const largo = 6 + azar() ** 2 * 44;
      x.save();
      x.translate(azar() * 1024, azar() * 1024);
      x.rotate((azar() - 0.5) * 0.9);
      x.globalAlpha = 0.45 + azar() * 0.5;
      x.fillStyle = tonos[Math.floor(azar() * tonos.length)];
      x.beginPath();
      x.ellipse(0, 0, largo / 2, 1.5 + azar() * 4.5, 0, 0, 7);
      x.fill();
      x.restore();
    }
    astillas = new CanvasTexture(t);
    astillas.colorSpace = SRGBColorSpace;
    astillas.wrapS = astillas.wrapT = RepeatWrapping;
    astillas.anisotropy = 8;
  }
  const mapa = astillas.clone();
  mapa.repeat.set(anchoCm / 12, altoCm / 12);
  mapa.needsUpdate = true;
  const m = new MeshStandardMaterial({ map: mapa, roughness: 0.95 });
  m.bumpMap = mapa;
  m.bumpScale = 0.6;
  return m;
}

/** Una plancha de melamina con los cantos sin tapar. `curvar(δ)` la dobla δ cm al medio. */
export function plancha(w: number, e: number, d: number, cara: Material) {
  const g = new BoxGeometry(w / 100, e / 100, d / 100, 48, 1, 1);
  const base = (g.getAttribute('position').array as Float32Array).slice();
  const canto = materialAglomerado(w, e);
  const lado = materialAglomerado(d, e);
  const m = malla(g, [lado, lado, cara, cara, canto, canto]);
  const curvar = (delta: number) => {
    const p = g.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, base[i * 3 + 1] - caida(base[i * 3] * 100, w, delta) / 100);
    p.needsUpdate = true;
    g.computeVertexNormals();
  };
  return { malla: m, curvar };
}
/** Cuánto baja una repisa apoyada en los extremos, a x cm del centro (carga pareja). */
export function caida(x: number, w: number, delta: number) {
  const s = Math.min(1, Math.abs((2 * x) / w));
  return delta * (1 - (6 / 5) * s * s + (1 / 5) * s ** 4);
}

/** Un pedazo de cubierta cortado, para ver de qué está hecha. En cm; el corte mira a +x. */
export function trozoDeCubierta(w: number, d: number, e: number, cara: Material, macizo: boolean) {
  const g = new Group();
  const perfil = (sangria: number) => {
    const s = new Shape();
    const [x0, x1, y0, y1] = [0, d - sangria, 0, e - sangria];
    // Canto delantero redondeado, como sale de fábrica la postformada.
    const r = macizo ? 0.25 : 1.1;
    s.moveTo(x0, y0);
    s.lineTo(x1, y0);
    s.lineTo(x1, y1 - r);
    s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
    s.lineTo(x0, y1);
    s.closePath();
    return s;
  };
  const sacar = (forma: Shape, largo: number, m: Material | Material[]) => {
    const x = new ExtrudeGeometry(forma, { depth: largo, bevelEnabled: false, curveSegments: 16 });
    const uv = x.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 100, uv.getY(i) / 100);
    x.scale(0.01, 0.01, 0.01).rotateY(-Math.PI / 2);
    x.translate(w / 200, 0, 0);
    return malla(x, m);
  };
  if (macizo) g.add(sacar(perfil(0), w, cara));
  else {
    const nucleo = materialAglomerado(1, 1);
    nucleo.map!.repeat.set(100 / 12, 100 / 12);
    g.add(sacar(perfil(0.09), w, nucleo));
    // La lámina: una piel de un milímetro sobre la cara y el canto.
    const piel = perfil(0);
    const adentro = perfil(0.09);
    const pts = adentro.getPoints(16).reverse();
    const fuera = piel.getPoints(16);
    const s = new Shape();
    const borde = fuera.filter((p, i) => i > 0 && !(p.x === 0 && p.y === 0));
    borde.forEach((p, i) => (i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y)));
    pts.filter((p) => !(p.x === 0 && p.y === 0)).forEach((p) => s.lineTo(p.x, p.y));
    s.closePath();
    g.add(sacar(s, w, cara));
  }
  return g;
}

/** Una olla con tapa. */
export function olla(color: string, r = 0.09, h = 0.1) {
  const g = new Group();
  const m = mate(color, 0.35);
  g.add(malla(new CylinderGeometry(r, r * 0.94, h, 48), m, 0, h / 2, 0), malla(new CylinderGeometry(r * 1.03, r * 1.03, 0.008, 48), m, 0, h, 0));
  const tapa = malla(new SphereGeometry(r, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, h + 0.003, 0);
  tapa.scale.y = 0.22;
  g.add(tapa, malla(new CylinderGeometry(0.012, 0.009, 0.02, 20), mate('#22252a', 0.5), 0, h + 0.03, 0));
  return g;
}

// Muebles a la carta -------------------------------------------------------------------
export type Modulo = { w: number; frente?: 'puertas' | 'cajones' | 'nada'; repisas?: number; interiores?: number; sinTecho?: boolean };
const Z = 60;

/** Muebles bajos de cocina, de izquierda a derecha. x = 0 es la izquierda y z crece hacia el muro. */
export function bajos(prefijo: string, x0: number, modulos: Modulo[], e = 1.8, fondo = 60) {
  const p: Pieza[] = [];
  let x = x0;
  modulos.forEach((m, i) => {
    const id = `${prefijo}${i + 1}`;
    const [zoc, alto] = [10, 87];
    const caja = (parte: string, tipo: Pieza['tipo'], q: [number, number, number, number, number, number], abre?: Pieza['abre']) =>
      p.push({ id: `${id}-${parte}`, tipo, x: q[0], y: q[1], z: q[2], w: q[3], h: q[4], d: q[5], ...(abre ? { abre } : {}) });
    const zc = e;
    const dc = fondo - e;
    const [izq, der] = [i === 0 ? 0 : zoc, i === modulos.length - 1 ? 0 : zoc];
    caja('lateral-izq', 'casco', [x, izq, zc, e, alto - izq, dc]);
    caja('lateral-der', 'casco', [x + m.w - e, der, zc, e, alto - der, dc]);
    caja('piso', 'casco', [x + e, zoc, zc, m.w - 2 * e, e, dc - 0.3]);
    caja('techo', 'casco', [x + e, alto - e, zc, m.w - 2 * e, e, dc - 0.3]);
    caja('fondo', 'casco', [x + e, zoc + e, fondo - 0.3, m.w - 2 * e, alto - zoc - 2 * e, 0.3]);
    caja('zocalo', 'zocalo', [x, 0, zc + 5, m.w, zoc, e]);
    for (let k = 1; k <= (m.repisas ?? 0); k++) caja(`repisa-${k}`, 'repisa', [x + e, zoc + e + ((alto - zoc - 2 * e) * k) / ((m.repisas ?? 0) + 1) - e / 2, zc + 1, m.w - 2 * e, e, dc - 2]);
    for (let k = 0; k < (m.interiores ?? 0); k++) {
      const h = (alto - zoc - 2 * e) / m.interiores!;
      p.push({ id: `dentro${i + 1}-cajon-${k + 1}`, tipo: 'cajon', x: x + e + 1.2, y: zoc + e + k * h + 0.4, z: 2.4, w: m.w - 2 * e - 2.4, h: Math.min(h - 3, 19), d: 50, abre: 'tira' });
    }
    if (m.frente === 'cajones') {
      const altos = [34, 25, 18];
      let y = zoc;
      altos.forEach((h, k) => {
        caja(`cajon-${k + 1}`, 'cajon', [x + 0.15, y + 0.1, 0, m.w - 0.3, h - 0.2, 52], 'tira');
        y += h;
      });
    } else if (m.frente !== 'nada') repartirPuertas(x, m.w, puertasPorAncho(m.w)).forEach((q, k) => caja(`puerta-${k + 1}`, 'puerta', [q.x, zoc, 0, q.w, alto - zoc, e], q.abre));
    x += m.w;
  });
  return p;
}

export function aereos(prefijo: string, x0: number, anchos: number[], e = 1.8) {
  const p: Pieza[] = [];
  let x = x0;
  anchos.forEach((w, i) => {
    const id = `aereo-${prefijo}${i + 1}`;
    const [y0, y1, zf] = [150, 220, Z - 35];
    const caja = (parte: string, tipo: Pieza['tipo'], q: [number, number, number, number, number, number], abre?: Pieza['abre']) =>
      p.push({ id: `${id}-${parte}`, tipo, x: q[0], y: q[1], z: q[2], w: q[3], h: q[4], d: q[5], ...(abre ? { abre } : {}) });
    caja('lateral-izq', 'casco', [x, y0, zf + e, e, y1 - y0, 35 - e]);
    caja('lateral-der', 'casco', [x + w - e, y0, zf + e, e, y1 - y0, 35 - e]);
    caja('piso', 'casco', [x + e, y0, zf + e, w - 2 * e, e, 35 - e - 0.3]);
    caja('techo', 'casco', [x + e, y1 - e, zf + e, w - 2 * e, e, 35 - e - 0.3]);
    caja('fondo', 'casco', [x + e, y0 + e, Z - 0.3, w - 2 * e, y1 - y0 - 2 * e, 0.3]);
    caja('repisa', 'repisa', [x + e, (y0 + y1) / 2, zf + e + 1, w - 2 * e, e, 35 - e - 2]);
    repartirPuertas(x, w, puertasPorAncho(w)).forEach((q, k) => caja(`puerta-${k + 1}`, 'puerta', [q.x, y0, zf, q.w, y1 - y0, e], q.abre));
    x += w;
  });
  return p;
}

export const cubierta = (n: number, x: number, w: number): Pieza => ({ id: `cubierta-a${n}`, tipo: 'cubierta', x, y: 87, z: 0, w, h: 3, d: 60 });

/** Cuelga un objeto en una pieza que se mueve (un cajón, una puerta), en metros desde el centro de la escena. */
export function dentro(nodo: Object3D, base: Vector3, o: Object3D, lugar: Vector3) {
  o.position.copy(lugar).sub(base);
  nodo.add(o);
}
