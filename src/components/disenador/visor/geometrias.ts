import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Path, Shape } from 'three';

/** Las piezas vienen en cm; la escena trabaja en metros. */
export const S = 0.01;
/** Radio del canto en cm: el tapacanto de una melamina nunca queda filoso, y ese brillo la hace creíble. */
const CANTO = 0.12;

type Eje = 'x' | 'y' | 'z';
export type OpcionesPlaca = {
  /** Hacia dónde corre la veta: 'y' en puertas y costados, 'x' o 'z' en repisas y cubiertas. */
  veta?: Eje;
  /** Corre la textura (en metros) para que dos puertas vecinas no tengan la misma veta. */
  corrimiento?: [number, number];
};

/**
 * Coordenadas de textura en metros según la cara que mira cada vértice. La veta de las texturas
 * corre a lo largo de v, así que v sigue el eje de la veta y u el otro eje de la cara.
 */
function ponerUV(g: BufferGeometry, { veta = 'y', corrimiento = [0, 0] }: OpcionesPlaca) {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const uv = new Float32Array(p.count * 2);
  const leer: Record<Eje, (i: number) => number> = { x: (i) => p.getX(i), y: (i) => p.getY(i), z: (i) => p.getZ(i) };
  for (let i = 0; i < p.count; i++) {
    const [ax, ay, az] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const cara: Eje = ay >= ax && ay >= az ? 'y' : ax >= az ? 'x' : 'z';
    const ejes = (['x', 'y', 'z'] as const).filter((e) => e !== cara);
    const v = ejes.includes(veta) ? veta : ejes[1];
    const u = ejes.find((e) => e !== v)!;
    uv[i * 2] = leer[u](i) + corrimiento[0];
    uv[i * 2 + 1] = leer[v](i) + corrimiento[1];
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
}

/**
 * Una placa de w × h × d cm, centrada en el origen, con los 12 cantos suavizados: cada canto es una
 * faja angosta que pasa de la normal de una cara a la de la otra, y por eso se ve redondeado.
 */
export function placa(w: number, h: number, d: number, opciones: OpcionesPlaca = {}): BufferGeometry {
  const r = Math.min(CANTO, w / 4, h / 4, d / 4) * S;
  const medio = [(w * S) / 2, (h * S) / 2, (d * S) / 2];
  const pos: number[] = [];
  const nor: number[] = [];

  type Vertice = [number[], number[]];
  /** El vértice de la esquina (signos s) que pertenece a la cara del eje a. */
  const vertice = (a: number, s: number[]): Vertice => {
    const punto = s.map((signo, k) => signo * (k === a ? medio[k] : medio[k] - r));
    return [punto, s.map((signo, k) => (k === a ? signo : 0))];
  };
  /** Agrega un triángulo mirando hacia afuera (la placa es convexa y está centrada). */
  const triangulo = (...t: Vertice[]) => {
    const [[a], [b], [c]] = t;
    const [u, v] = [b.map((x, k) => x - a[k]), c.map((x, k) => x - a[k])];
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const afuera = normal.reduce((suma, x, k) => suma + x * (a[k] + b[k] + c[k]), 0) > 0;
    for (const [p, n] of afuera ? t : [t[0], t[2], t[1]]) {
      pos.push(...p);
      nor.push(...n);
    }
  };
  const cuadro = (a: Vertice, b: Vertice, c: Vertice, e: Vertice) => {
    triangulo(a, b, c);
    triangulo(a, c, e);
  };

  for (let a = 0; a < 3; a++) {
    const [b, c] = [(a + 1) % 3, (a + 2) % 3];
    const signos = (sa: number, sb: number, sc: number) => {
      const s = [0, 0, 0];
      s[a] = sa;
      s[b] = sb;
      s[c] = sc;
      return s;
    };
    for (const sa of [-1, 1]) {
      // Cara
      cuadro(vertice(a, signos(sa, -1, -1)), vertice(a, signos(sa, 1, -1)), vertice(a, signos(sa, 1, 1)), vertice(a, signos(sa, -1, 1)));
      // Canto entre las caras a y b
      for (const sb of [-1, 1]) {
        cuadro(vertice(a, signos(sa, sb, -1)), vertice(a, signos(sa, sb, 1)), vertice(b, signos(sa, sb, 1)), vertice(b, signos(sa, sb, -1)));
      }
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) triangulo(vertice(0, [x, y, z]), vertice(1, [x, y, z]), vertice(2, [x, y, z]));

  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  ponerUV(g, opciones);
  return g;
}

/** Hueco de una placa: centro (x, y) desde la esquina de abajo a la izquierda, y tamaño, en cm. */
export type HuecoPlaca = { x: number; y: number; w: number; h: number; radio?: number };

/** Hueco rectangular con las esquinas redondeadas. */
function contorno(x0: number, y0: number, x1: number, y1: number, r: number): Path {
  const p = new Path();
  p.moveTo(x0 + r, y0);
  p.lineTo(x1 - r, y0);
  p.quadraticCurveTo(x1, y0, x1, y0 + r);
  p.lineTo(x1, y1 - r);
  p.quadraticCurveTo(x1, y1, x1 - r, y1);
  p.lineTo(x0 + r, y1);
  p.quadraticCurveTo(x0, y1, x0, y1 - r);
  p.lineTo(x0, y0 + r);
  p.quadraticCurveTo(x0, y0, x0 + r, y0);
  return p;
}

/**
 * Una placa de w × h × d cm (d es el espesor) calada: para el lavaplatos y el tirador embutido.
 * Se corta en cm y recién después pasa a metros: con números muy chicos el recorte pierde el hueco.
 */
export function placaConHueco(w: number, h: number, d: number, huecos: HuecoPlaca | HuecoPlaca[], opciones: OpcionesPlaca = {}): BufferGeometry {
  const r = Math.min(CANTO, d / 4);
  const [mw, mh] = [w / 2, h / 2];
  const forma = new Shape();
  forma.moveTo(-mw, -mh);
  forma.lineTo(mw, -mh);
  forma.lineTo(mw, mh);
  forma.lineTo(-mw, mh);
  for (const hueco of [huecos].flat()) {
    const [cx, cy] = [hueco.x - mw, hueco.y - mh];
    const [hw, hh] = [hueco.w / 2, hueco.h / 2];
    forma.holes.push(contorno(cx - hw, cy - hh, cx + hw, cy + hh, hueco.radio ?? 0.5));
  }
  const g = new ExtrudeGeometry(forma, {
    depth: d - 2 * r,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelOffset: -r,
    bevelSegments: 2,
    curveSegments: 6,
  });
  g.translate(0, 0, r - d / 2);
  g.scale(S, S, S);
  g.clearGroups();
  ponerUV(g, opciones);
  return g;
}

/** Corrimiento de textura propio de cada pieza, siempre el mismo para el mismo id. */
export function corrimientoDe(id: string): [number, number] {
  let h = 2166136261;
  for (const letra of id) h = Math.imul(h ^ letra.charCodeAt(0), 16777619);
  return [((h >>> 0) % 97) / 97, ((h >>> 8) % 89) / 89];
}
