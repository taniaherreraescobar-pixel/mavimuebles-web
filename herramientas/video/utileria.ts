/** Lo que acompaña a los muebles en el video: la pieza, el sol por la ventana, la planta, la ropa, los objetos de cocina y las luces LED. */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  LatheGeometry,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { materialGuardapolvo, materialPiso } from '../../src/components/configurador/materiales';
import { placa } from '../../src/components/configurador/visor/geometrias';

/** Azar con semilla: el mismo cuadro sale siempre igual. */
export function dado(semilla: number) {
  let a = semilla | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mate = (color: string, aspereza = 0.9) => new MeshStandardMaterial({ color: new Color(color), roughness: aspereza });
const CELESTE = '#17D4DF';

function malla(g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) {
  const o = new Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}

/** Piso, muro del fondo en z = 0 y, si se pide, muro a la izquierda en x = `izquierda`. */
export function pieza(colorMuro: string, izquierda?: number) {
  const g = new Group();
  const muro = mate(colorMuro, 0.95);
  const plano = (w: number, h: number) => {
    const p = new PlaneGeometry(w, h);
    const uv = p.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    return p;
  };
  const piso = malla(plano(16, 22), materialPiso(), 0, 0, 7.9);
  piso.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  piso.castShadow = false;
  const fondo = malla(plano(22, 9), muro, 0, 4.5, 0);
  fondo.castShadow = false;
  g.add(piso, fondo, malla(placa(2200, 7, 1.4), materialGuardapolvo(), 0, 0.035, 0.007));
  if (izquierda !== undefined) {
    const lado = malla(plano(16, 9), muro, izquierda, 4.5, 8);
    lado.rotation.y = Math.PI / 2;
    lado.castShadow = false;
    g.add(lado, malla(placa(1.4, 7, 1600), materialGuardapolvo(), izquierda + 0.007, 0.035, 8));
  }
  return g;
}

/** Dirección del sol (hacia el sol). La usan el estudio y la ventana. */
export const SOL = new Vector3(-1.35, 1.5, 1.75).normalize();

/** Una ventana con palillos y ramas afuera, puesta entre el sol y la pieza: solo se ve su sombra. */
export function ventanaDeSol(centroEnMuro: Vector3) {
  const g = new Group();
  const invisible = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: DoubleSide });
  const muro = new Shape();
  muro.moveTo(-16, -16).lineTo(16, -16).lineTo(16, 16).lineTo(-16, 16);
  const [w, h, palillo] = [0.62, 0.86, 0.07];
  for (const i of [-1, 0, 1]) {
    for (const j of [-1, 0, 1]) {
      const [cx, cy] = [i * (w + palillo), j * (h + palillo)];
      const p = new Path();
      p.moveTo(cx - w / 2, cy - h / 2).lineTo(cx - w / 2, cy + h / 2).lineTo(cx + w / 2, cy + h / 2).lineTo(cx + w / 2, cy - h / 2);
      muro.holes.push(p);
    }
  }
  const panel = new Mesh(new ShapeGeometry(muro), invisible);
  panel.castShadow = true;
  g.add(panel);

  const azar = dado(11);
  // De frente al sol: si no, la sombra de cada hoja es apenas una raya.
  const hoja = formaHoja(0.19, 0.042).rotateX(Math.PI / 2);
  const n = 70;
  const hojas = new InstancedMesh(hoja, invisible, n);
  hojas.castShadow = true;
  const [m, q, eje] = [new Matrix4(), new Quaternion(), new Vector3(0, 0, 1)];
  const lugares = Array.from({ length: n }, () => {
    const rama = Math.floor(azar() * 4);
    const u = azar();
    const [x0, y0, dx, dy] = [
      [1.35, 1.55, -1.15, -0.6],
      [1.35, 0.7, -0.9, 0.15],
      [-1.3, 1.5, 0.8, -0.5],
      [1.4, 1.2, -1.5, -0.1],
    ][rama];
    return { x: x0 + dx * u + (azar() - 0.5) * 0.24, y: y0 + dy * u - 0.3 * u * u + (azar() - 0.5) * 0.24, a: azar() * 6.28, f: azar() * 6.28, s: 0.6 + azar() * 0.7 };
  });
  g.add(hojas);
  g.position.copy(centroEnMuro).addScaledVector(SOL, 13);
  g.lookAt(g.position.clone().add(SOL));
  return {
    grupo: g,
    /** Las hojas se mueven apenas con el viento. */
    mover(t: number) {
      lugares.forEach((l, i) => {
        const b = Math.sin(t * 1.3 + l.x * 1.4) * 0.035 + Math.sin(t * 2.1 + l.f) * 0.012;
        q.setFromAxisAngle(eje, l.a + b * 3);
        hojas.setMatrixAt(i, m.compose(new Vector3(l.x + b, l.y + b * 0.5, 0.3), q, new Vector3(l.s, l.s, l.s)));
      });
      hojas.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Una hoja con nervadura marcada: larga en x, doblada hacia abajo en la punta. */
function formaHoja(largo: number, ancho: number, doblez = 0.25) {
  const pos: number[] = [];
  const idx: number[] = [];
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const w = ancho * Math.sin(Math.PI * u ** 0.8) ** 0.85;
    const y = -doblez * largo * u * u;
    pos.push(u * largo, y + w * 0.28, w, u * largo, y, 0, u * largo, y + w * 0.28, -w);
    if (i < n) {
      const a = i * 3;
      idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const maceta = (r: number, h: number) =>
  new LatheGeometry(
    [
      [0, 0],
      [r * 0.72, 0],
      [r * 0.8, 0.012],
      [r, h * 0.9],
      [r, h],
      [r * 0.93, h],
      [r * 0.9, h * 0.88],
      [0, h * 0.88],
    ].map(([x, y]) => new Vector2(x, y)),
    48,
  );

export function planta(semilla = 3, alto = 1.5) {
  const azar = dado(semilla);
  const g = new Group();
  g.add(malla(maceta(0.19, 0.36), mate('#efece6', 0.7)));
  g.add(malla(new CylinderGeometry(0.165, 0.165, 0.01, 32), mate('#4a3a2c', 1), 0, 0.322, 0));
  const tallo = mate('#7a6248', 0.8);
  const hojas: { p: Vector3; dir: number; cae: number; s: number; tono: number }[] = [];
  const ramas = 7;
  for (let r = 0; r < ramas; r++) {
    const giro = (r / ramas) * Math.PI * 2 + azar();
    const abre = 0.12 + azar() * 0.26;
    const h = alto * (0.62 + azar() * 0.38);
    const fin = new Vector3(Math.cos(giro) * abre, 0.32 + h, Math.sin(giro) * abre);
    const curva = new CatmullRomCurve3([
      new Vector3(Math.cos(giro) * 0.03, 0.3, Math.sin(giro) * 0.03),
      new Vector3(Math.cos(giro) * abre * 0.35, 0.32 + h * 0.5, Math.sin(giro) * abre * 0.35),
      fin,
    ]);
    g.add(malla(new TubeGeometry(curva, 14, 0.007, 7), tallo));
    const n = 13;
    for (let i = 0; i < n; i++) {
      const u = 0.32 + (0.68 * i) / (n - 1);
      hojas.push({ p: curva.getPoint(u), dir: i * 2.4 + r, cae: 0.35 + azar() * 0.5 - u * 0.5, s: (1.15 - u * 0.35) * (0.85 + azar() * 0.35), tono: azar() });
    }
  }
  const m = new InstancedMesh(formaHoja(0.21, 0.062), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, side: DoubleSide }), hojas.length);
  m.castShadow = m.receiveShadow = true;
  const [q, q2, mat] = [new Quaternion(), new Quaternion(), new Matrix4()];
  const [verde, claro] = [new Color('#40573c'), new Color('#7c935f')];
  hojas.forEach((h, i) => m.setColorAt(i, verde.clone().lerp(claro, h.tono)));
  g.add(m);
  return {
    grupo: g,
    mover(t: number) {
      hojas.forEach((h, i) => {
        q.setFromAxisAngle(new Vector3(0, 1, 0), h.dir);
        q2.setFromAxisAngle(new Vector3(0, 0, 1), -h.cae + 0.55 + Math.sin(t * 1.4 + i) * 0.02);
        m.setMatrixAt(i, mat.compose(h.p, q.multiply(q2), new Vector3(h.s, h.s, h.s)));
      });
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

export function alfombra(w: number, d: number) {
  const g = new Group();
  g.add(malla(placa(w * 100, 1.2, d * 100), mate('#e6dfd3', 1), 0, 0.006, 0));
  for (const z of [-0.42, 0.42]) g.add(malla(placa(w * 100 - 8, 0.2, 2.2), mate('#9aa3a4', 1), 0, 0.0125, z * d));
  return g;
}

/** Prenda colgada de perfil, como se ve en un clóset: un cuerpo aplastado con pliegues que se abren hacia abajo. */
function prenda(largo: number, grosor: number, semilla: number) {
  const azar = dado(semilla);
  const [filas, vueltas] = [18, 40];
  const pos: number[] = [];
  const idx: number[] = [];
  const [f1, f2, k] = [azar() * 6.28, azar() * 6.28, 3 + Math.floor(azar() * 3)];
  for (let i = 0; i <= filas; i++) {
    const u = i / filas;
    // El hombro baja en pendiente; de ahí la tela cae casi recta.
    const hombro = Math.min(1, u / 0.13);
    const fondo = 0.035 + 0.165 * hombro ** 0.7 + 0.018 * u;
    const ancho = grosor * (0.35 + 0.65 * Math.min(1, u / 0.1)) * (1 + 0.12 * u);
    for (let j = 0; j <= vueltas; j++) {
      const a = (j / vueltas) * Math.PI * 2;
      const pliegue = 1 + 0.32 * u * Math.sin(k * a + f1 + u * 1.2) + 0.12 * u * Math.sin((k + 4) * a + f2);
      pos.push(Math.cos(a) * ancho * 0.5 * pliegue + Math.sin(u * 4 + f1) * 0.005 * u, -u * largo - 0.006 * Math.sin(k * a + f1) * u, Math.sin(a) * fondo * (1 + 0.03 * u * Math.sin(5 * a + f2)));
      if (i < filas && j < vueltas) {
        const p = i * (vueltas + 1) + j;
        const q = p + vueltas + 1;
        idx.push(p, q, p + 1, q, q + 1, p + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const TELAS = ['#e9e3d8', '#c9b79c', '#8a9a86', '#3d4148', '#f4f2ee', '#a9795f', '#6f7f8f', '#d9cfc0', '#54606b', '#b9ad9a'].map((c) => {
  const m = mate(c, 1);
  m.side = DoubleSide;
  return m;
});

/** Ropa colgada a lo largo de una barra de `ancho` metros; el origen es el centro de la barra. */
export function ropa(ancho: number, cuantas: number, semilla: number, largo = 0.9) {
  const azar = dado(semilla);
  const g = new Group();
  const fierro = new MeshStandardMaterial({ color: '#8b8f93', roughness: 0.35, metalness: 0.8 });
  for (let i = 0; i < cuantas; i++) {
    const x = -ancho / 2 + ((i + 0.5) / cuantas) * ancho + (azar() - 0.5) * 0.012;
    const p = new Group();
    p.position.set(x, 0, 0);
    p.rotation.y = (azar() - 0.5) * 0.16;
    const gancho = malla(new TorusGeometry(0.018, 0.0022, 8, 20, Math.PI * 1.3), fierro, 0, 0.004, 0);
    gancho.rotation.set(0, Math.PI / 2, 0);
    p.add(gancho, malla(new CylinderGeometry(0.0022, 0.0022, 0.05, 6), fierro, 0, -0.038, 0));
    p.add(malla(prenda(largo * (0.72 + azar() * 0.28), 0.038 + azar() * 0.022, semilla * 31 + i), TELAS[Math.floor(azar() * TELAS.length)], 0, -0.055, 0));
    g.add(p);
  }
  return g;
}

/** Ropa doblada en una pila. El origen es el centro de la base. */
export function doblada(cuantas: number, semilla: number, w = 0.27) {
  const azar = dado(semilla);
  const g = new Group();
  let y = 0;
  for (let i = 0; i < cuantas; i++) {
    const h = 0.032 + azar() * 0.02;
    const o = malla(new RoundedBoxGeometry(w * (0.93 + azar() * 0.07), h, 0.32, 5, h * 0.45), TELAS[Math.floor(azar() * TELAS.length)], (azar() - 0.5) * 0.012, y + h / 2, (azar() - 0.5) * 0.02);
    o.rotation.y = (azar() - 0.5) * 0.06;
    g.add(o);
    y += h * 0.95;
  }
  return g;
}

export function caja(w: number, h: number, d: number, color = '#d8ccb8') {
  const g = new Group();
  g.add(malla(new RoundedBoxGeometry(w, h, d, 4, 0.012), mate(color, 1), 0, h / 2, 0));
  g.add(malla(new RoundedBoxGeometry(w + 0.012, h * 0.2, d + 0.012, 4, 0.008), mate(color, 1), 0, h * 0.92, 0));
  g.add(malla(new RoundedBoxGeometry(0.07, 0.028, 0.004, 3, 0.002), mate('#f7f5f0', 0.8), 0, h * 0.45, d / 2));
  return g;
}

export function florero(semilla: number, escala = 1) {
  const g = new Group();
  const perfil = [
    [0, 0],
    [0.05, 0],
    [0.075, 0.03],
    [0.085, 0.09],
    [0.06, 0.16],
    [0.032, 0.2],
    [0.036, 0.225],
    [0.028, 0.225],
    [0.024, 0.2],
    [0, 0.19],
  ].map(([x, y]) => new Vector2(x, y));
  g.add(malla(new LatheGeometry(perfil, 40), mate('#f0ede7', 0.55)));
  const azar = dado(semilla);
  const hoja = formaHoja(0.075, 0.017, 0.1);
  const m = new InstancedMesh(hoja, new MeshStandardMaterial({ color: '#7d8d68', roughness: 0.7, side: DoubleSide }), 70);
  m.castShadow = true;
  const mat = new Matrix4();
  let k = 0;
  for (let r = 0; r < 5; r++) {
    const a = r * 1.3 + azar();
    const abre = 0.09 + azar() * 0.12;
    const alto = 0.3 + azar() * 0.16;
    const curva = new CatmullRomCurve3([new Vector3(0, 0.18, 0), new Vector3(Math.cos(a) * abre * 0.4, 0.2 + alto * 0.55, Math.sin(a) * abre * 0.4), new Vector3(Math.cos(a) * abre, 0.2 + alto, Math.sin(a) * abre)]);
    g.add(malla(new TubeGeometry(curva, 10, 0.0025, 6), mate('#6b5a43')));
    for (let i = 0; i < 14; i++) {
      const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), i * 2.4 + r).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.5));
      m.setMatrixAt(k++, mat.compose(curva.getPoint(0.3 + (0.7 * i) / 13), q, new Vector3(1, 1, 1)));
    }
  }
  g.add(m);
  g.scale.setScalar(escala);
  return g;
}

/** Fuente con limones y tabla de madera, para la cubierta de la cocina. */
export function fuente() {
  const g = new Group();
  const perfil = [
    [0, 0.004],
    [0.05, 0],
    [0.06, 0.012],
    [0.13, 0.055],
    [0.145, 0.085],
    [0.138, 0.085],
    [0.12, 0.058],
    [0.05, 0.02],
    [0, 0.018],
  ].map(([x, y]) => new Vector2(x, y));
  g.add(malla(new LatheGeometry(perfil, 48), mate('#e9e4da', 0.5)));
  const limon = mate('#e8c33a', 0.5);
  const azar = dado(5);
  for (let i = 0; i < 7; i++) {
    const a = i * 1.05;
    const r = i < 6 ? 0.068 : 0;
    const o = malla(new SphereGeometry(0.033, 24, 18), limon, Math.cos(a) * r, i < 6 ? 0.065 : 0.1, Math.sin(a) * r);
    o.scale.set(1.22, 1, 1);
    o.rotation.set(azar() * 3, azar() * 3, azar() * 3);
    g.add(o);
  }
  return g;
}

export function tablas(material: Material) {
  const g = new Group();
  const una = (w: number, h: number, x: number, z: number, inclina: number) => {
    const o = malla(new RoundedBoxGeometry(w, h, 0.018, 4, 0.008), material, x, h / 2, z);
    o.rotation.x = inclina;
    g.add(o);
  };
  una(0.24, 0.38, 0, 0, -0.12);
  una(0.18, 0.28, 0.12, 0.045, -0.14);
  return g;
}

/** Tira LED: una barrita que brilla y, si se pide, la luz que derrama. */
export class TiraLed {
  readonly grupo = new Group();
  private material = new MeshBasicMaterial({ color: '#000000' });
  private luces: PointLight[] = [];
  constructor(
    largo: number,
    private potencia: number,
    luces = 1,
    alcance = 1.3,
    dy = -0.12,
    dz = 0,
    eje: 'x' | 'y' = 'x',
  ) {
    const b = new Mesh(eje === 'x' ? new BoxGeometry(largo, 0.007, 0.012) : new BoxGeometry(0.009, largo, 0.009), this.material);
    this.grupo.add(b);
    for (let i = 0; i < luces; i++) {
      const l = new PointLight('#ffc98a', 0, alcance, 1.6);
      l.position.set(((i + 0.5) / luces - 0.5) * largo, dy, dz);
      this.luces.push(l);
      this.grupo.add(l);
    }
  }
  encender(k: number) {
    this.material.color.set('#ffd9a6').multiplyScalar(0.25 + 4.2 * k);
    for (const l of this.luces) l.intensity = this.potencia * k;
  }
}

/** La línea celeste que barre el mueble cuando cambia de color. */
export function barrido(alto: number, fondo: number) {
  const m = new MeshBasicMaterial({ color: new Color(CELESTE).multiplyScalar(2.6) });
  const g = new Group();
  const e = 0.012;
  const tira = (h: number, d: number, y: number, z: number) => {
    const b = new Mesh(new BoxGeometry(e, h, d), m);
    b.position.set(0, y, z);
    g.add(b);
  };
  tira(alto + 0.03, e, alto / 2, fondo + 0.045);
  tira(e, fondo + 0.05, alto + 0.012, fondo / 2 + 0.02);
  tira(e, 0.6, 0.004, fondo + 0.35);
  return g;
}
