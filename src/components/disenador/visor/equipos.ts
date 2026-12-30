import { BufferGeometry, CatmullRomCurve3, CylinderGeometry, type Material, Group, Mesh, TubeGeometry, Vector3 } from 'three';
import { deLado, type Equipo, LAVAPLATOS, type Pieza } from '../../../lib/disenador/piezas';
import { materialAcero, materialAceroOscuro, materialFierro, materialVidrio } from '../materiales';
import { type OpcionesPlaca, placa, placaConHueco, S } from './geometrias';

/** Alto de la cocina de pie: a ras con la cubierta. */
const ALTO_BASE = 90;

/**
 * Refrigerador, cocina, campana, encimera, lavaplatos, horno, microondas y televisor: están para que la persona se
 * ubique y vea su mueble completo. No van incluidos, y la página lo dice junto al visor.
 * Cada equipo se arma mirando al frente, dentro de su caja: x a la derecha desde su costado izquierdo, y hacia arriba
 * desde su base y z hacia afuera, con z = 0 en su cara de adelante. Medidas en cm.
 */
function armador() {
  const g = new Group();
  const poner = (geo: BufferGeometry, mat: Material, x: number, y: number, z: number) => {
    const m = new Mesh(geo, mat);
    m.position.set(x * S, y * S, z * S);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  return {
    g,
    poner,
    /** Bloque por sus esquinas: x, y, z son la esquina izquierda, de abajo y de atrás. */
    bloque: (mat: Material, x: number, y: number, z: number, w: number, h: number, d: number) =>
      poner(placa(w, h, d), mat, x + w / 2, y + h / 2, z + d / 2),
    cilindro: (mat: Material, x: number, y: number, z: number, r: number, alto: number) => poner(new CylinderGeometry(r * S, r * S, alto * S, 24), mat, x, y, z),
  };
}

function refrigerador(w: number, h: number, d: number): Group {
  const { g, bloque, poner } = armador();
  const [acero, oscuro] = [materialAcero(), materialAceroOscuro()];
  const m = 1.5; // aire a cada lado
  const ancho = w - 2 * m;
  const corte = h * 0.36;
  bloque(oscuro, m + 0.5, 0, -d + 2, ancho - 1, h - 1, d - 2);
  bloque(oscuro, m + 1, 0, 0, ancho - 2, 5, 1);
  for (const [y, alto] of [
    [5.5, corte - 6],
    [corte, h - corte],
  ]) {
    bloque(acero, m, y, 0.3, ancho, alto, 5.5);
  }
  // Manillas verticales junto al corte entre las dos puertas.
  for (const [y, alto] of [
    [corte - 34, 26],
    [corte + 8, 46],
  ]) {
    poner(new CylinderGeometry(0.9 * S, 0.9 * S, alto * S, 16), acero, m + 5, y + alto / 2, 9.4);
    for (const extremo of [y + 3, y + alto - 3]) bloque(acero, m + 4.4, extremo - 0.6, 5.6, 1.2, 1.2, 3.6);
  }
  return g;
}

function cocinaDePie(w: number, d: number): Group {
  const { g, bloque, cilindro, poner } = armador();
  const [acero, oscuro, vidrio, fierro] = [materialAcero(), materialAceroOscuro(), materialVidrio(), materialFierro()];
  const m = 0.4;
  const ancho = w - 2 * m;
  bloque(oscuro, m, 6, -d + 2, ancho, ALTO_BASE - 7.5, d - 2);
  bloque(oscuro, m + 2, 0, -d + 6, ancho - 4, 6, d - 10);
  bloque(acero, m, 7, 0, ancho, 14, 2); // cajón de abajo
  bloque(acero, m, 22, 0, ancho, 50, 2.4); // puerta del horno
  bloque(vidrio, m + 6, 29, 2, ancho - 12, 32, 0.7);
  poner(new CylinderGeometry(0.8 * S, 0.8 * S, (ancho - 10) * S, 16), acero, w / 2, 67.5, 6).rotation.z = Math.PI / 2;
  for (const x of [m + 8, w - m - 9.2]) bloque(acero, x, 66.9, 2, 1.2, 1.2, 4);
  bloque(acero, m, 73, 0, ancho, 14.5, 2); // panel de perillas
  for (let i = 0; i < 5; i++) {
    cilindro(oscuro, w / 2 + (i - 2) * 10, 80, 3.2, 1.9, 2.6).rotation.x = Math.PI / 2;
  }
  bloque(acero, m, ALTO_BASE - 2, -d + 2, ancho, 2, d);
  // Quemadores y parrillas
  for (const x of [w * 0.27, w * 0.73]) {
    for (const z of [-d * 0.27, -d * 0.7]) {
      cilindro(fierro, x, ALTO_BASE + 0.8, z, 4.2, 1.4);
      cilindro(oscuro, x, ALTO_BASE + 1.6, z, 2.8, 0.8);
      bloque(fierro, x - 11, ALTO_BASE + 2.4, z - 0.5, 22, 0.9, 1);
      bloque(fierro, x - 0.5, ALTO_BASE + 2.4, z - 10, 1, 0.9, 20);
    }
    bloque(fierro, x - 12, ALTO_BASE + 2, -d + 6, 1, 1.2, d - 12);
    bloque(fierro, x + 11, ALTO_BASE + 2, -d + 6, 1, 1.2, d - 12);
  }
  return g;
}

/** Campana sobre la cocina o la encimera: el visor abajo y el ducto hasta arriba. */
function campana(w: number, h: number, d: number): Group {
  const { g, bloque } = armador();
  const acero = materialAcero();
  bloque(acero, 1, 2, -d, w - 2, 5, d - 2);
  bloque(acero, w / 2 - 13, 7, -d, 26, h - 7, 26);
  return g;
}

/** Encimera de vidrio con cuatro zonas. */
function encimera(w: number, d: number): Group {
  const { g, bloque, cilindro } = armador();
  bloque(materialVidrio(), 0, -0.2, -d, w, 0.8, d);
  const aro = materialAceroOscuro();
  for (const [x, z, r] of [
    [0.28, 0.27, 8],
    [0.72, 0.27, 6.5],
    [0.28, 0.72, 6.5],
    [0.72, 0.72, 8],
  ]) {
    cilindro(aro, w * x, 0.63, -d * z, r, 0.1);
  }
  return g;
}

/** Horno o microondas empotrado: frente de vidrio, manilla y panel de control. */
function empotrado(w: number, h: number, d: number, conManilla: boolean): Group {
  const { g, bloque, poner } = armador();
  const [acero, oscuro, vidrio] = [materialAcero(), materialAceroOscuro(), materialVidrio()];
  bloque(oscuro, 0.5, 0.3, -d + 1, w - 1, h - 0.6, d - 2);
  if (conManilla) {
    bloque(acero, 0.2, h - 12, -1.6, w - 0.4, 11.6, 2);
    bloque(oscuro, w / 2 - 8, h - 9, 0.2, 16, 5, 0.4);
    bloque(acero, 0.2, 0.4, -1.6, w - 0.4, h - 13, 2);
    bloque(vidrio, 5, 5, 0.1, w - 10, h - 25, 0.6);
    poner(new CylinderGeometry(0.8 * S, 0.8 * S, (w - 12) * S, 16), acero, w / 2, h - 16, 4).rotation.z = Math.PI / 2;
    for (const x of [9, w - 10.2]) bloque(acero, x, h - 16.6, 0.2, 1.2, 1.2, 3.6);
  } else {
    bloque(acero, 0.2, 0.4, -1.6, w - 0.4, h - 0.8, 2);
    bloque(vidrio, 2.5, 3, 0.1, w * 0.7 - 2.5, h - 6, 0.6);
    bloque(oscuro, w * 0.76, 3, 0.1, w * 0.24 - 2.7, h - 6, 0.5);
  }
  return g;
}

function televisor(w: number, h: number, d: number): Group {
  const { g, bloque } = armador();
  bloque(materialAceroOscuro(), 0, 0, -d, w, h, d);
  bloque(materialVidrio(), 0.6, 0.8, -0.1, w - 1.2, h - 1.4, 0.3);
  return g;
}

/** El equipo dibujado dentro de su caja. */
export function dibujarEquipo(e: Equipo): Group {
  const [w, d] = deLado(e.mira) ? [e.d, e.w] : [e.w, e.d];
  switch (e.tipo) {
    case 'refrigerador':
      return refrigerador(w, e.h, d);
    case 'cocina':
      return cocinaDePie(w, d);
    case 'campana':
      return campana(w, e.h, d);
    case 'encimera':
      return encimera(w, d);
    case 'horno':
      return empotrado(w, e.h, d, true);
    case 'microondas':
      return empotrado(w, e.h, d, false);
    case 'tv':
      return televisor(w, e.h, d);
    case 'lavaplatos': {
      const g = new Group();
      const l = lavaplatos();
      l.position.set((w / 2) * S, 0, (-d / 2) * S);
      return g.add(l);
    }
  }
}

/** La cubierta con el calado de cada lavaplatos, centrada en su pieza: x a la derecha, y arriba, z hacia quien mira. */
export function cubiertaCalada(p: Pieza, opciones: OpcionesPlaca = {}): BufferGeometry {
  // Se corta parada y se acuesta: su alto pasa a ser el fondo, con el borde de arriba hacia el muro (z mayor).
  const huecos = (p.calados ?? []).map((c) => ({ x: c.x + c.w / 2 - p.x, y: c.z + c.d / 2 - p.z, w: c.w, h: c.d, radio: 2 }));
  return placaConHueco(p.w, p.d, p.h, huecos, opciones).rotateX(-Math.PI / 2);
}

/** La cubeta y la grifería, centradas en el calado y con y = 0 sobre la cubierta. */
function lavaplatos(): Group {
  const { g, bloque, cilindro, poner } = armador();
  const [acero, negro] = [materialAcero(), materialFierro()];
  const { largo: w, fondo: d } = LAVAPLATOS;
  const [y, hondo, e] = [-0.8, 17, 0.4];
  bloque(acero, -w / 2, y - hondo, -d / 2, w, e, d);
  bloque(acero, -w / 2 - e, y - hondo, -d / 2, e, hondo, d);
  bloque(acero, w / 2, y - hondo, -d / 2, e, hondo, d);
  bloque(acero, -w / 2, y - hondo, -d / 2 - e, w, hondo, e);
  bloque(acero, -w / 2, y - hondo, d / 2, w, hondo, e);
  cilindro(negro, 0, y - hondo + 0.6, -4, 3, 0.4);
  // Grifería cuello de cisne
  const atras = -d / 2 - 5;
  cilindro(negro, 0, 0.6, atras, 2.6, 1.2);
  const puntos = [
    [0, 0, atras],
    [0, 22, atras],
    [0, 33, atras + 3],
    [0, 37, atras + 10],
    [0, 33, atras + 17],
    [0, 25, atras + 18.5],
  ].map(([a, b, c]) => new Vector3(a * S, b * S, c * S));
  poner(new TubeGeometry(new CatmullRomCurve3(puntos), 40, 1.1 * S, 14), negro, 0, 0, 0);
  cilindro(negro, 0, 24.5, atras + 18.6, 1.5, 4);
  poner(new CylinderGeometry(0.5 * S, 0.5 * S, 7 * S, 12), negro, 4.4, 7, atras).rotation.z = Math.PI / 2.6;
  return g;
}
