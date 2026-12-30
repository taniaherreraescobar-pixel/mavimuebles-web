import { BufferGeometry, CatmullRomCurve3, CylinderGeometry, type Material, Group, Mesh, TubeGeometry, Vector3 } from 'three';
import { ALTO_BASE, ALTO_INFERIOR_AEREO, ALTO_SUPERIOR_AEREO } from './cocina';
import type { Pieza } from './pieza';
import { materialAcero, materialAceroOscuro, materialFierro, materialVidrio } from '../../../src/components/disenador/materiales';
import { type OpcionesPlaca, placa, placaConHueco, S } from '../../../src/components/disenador/visor/geometrias';

/**
 * Refrigerador, cocina de pie, campana y lavaplatos: están para que la persona se ubique y vea su cocina completa.
 * No se cotizan ni se ofrecen, y la página lo dice junto al visor.
 * Cada equipo se arma mirando al frente: x a la derecha desde su costado izquierdo, y hacia arriba y
 * z hacia afuera, con z = 0 en el frente de la cubierta. Medidas en cm.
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

export function refrigerador(w: number, h: number, d: number): Group {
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

export function cocinaDePie(w: number, d: number): Group {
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

/** Campana sobre la cocina, a la altura de los aéreos. */
export function campana(w: number, d: number): Group {
  const { g, bloque } = armador();
  const acero = materialAcero();
  bloque(acero, 1, ALTO_INFERIOR_AEREO + 2, -d, w - 2, 5, 48);
  bloque(acero, w / 2 - 13, ALTO_INFERIOR_AEREO + 7, -d, 26, ALTO_SUPERIOR_AEREO - ALTO_INFERIOR_AEREO + 23, 26);
  return g;
}

export const LAVAPLATOS = { largo: 54, fondo: 38 };

export type LugarLavaplatos = {
  /** id de la cubierta donde va. */
  cubierta: string;
  /** id de la tapa del módulo que lo lleva: no se dibuja, porque la cubeta pasa por ahí. */
  techo: string;
  /** Centro y tamaño del calado, en las coordenadas de las piezas. */
  x: number;
  z: number;
  w: number;
  d: number;
  /** true: el muro es el de la izquierda y el lavaplatos mira a la derecha. */
  deLado: boolean;
};

/**
 * Dentro de un módulo de 60, el más cercano al medio de su tramo de cubierta. En L prefiere el muro lateral;
 * si no, el tramo más largo.
 */
export function lugarLavaplatos(piezas: Pieza[]): LugarLavaplatos | null {
  const opciones = piezas
    .filter((p) => p.tipo === 'cubierta')
    .flatMap((c) => {
      const deLado = c.id === 'cubierta-b';
      const largo = deLado ? c.d : c.w;
      const medio = (deLado ? c.z : c.x) + largo / 2;
      return piezas
        .filter((p) => p.id.startsWith(deLado ? 'bajo-b' : 'bajo-a') && p.id.endsWith('-techo'))
        .map((t) => ({ t, ancho: deLado ? t.d : t.w, centro: deLado ? t.z + t.d / 2 : t.x + t.w / 2 }))
        .filter(({ ancho, centro }) => ancho >= LAVAPLATOS.largo + 1 && Math.abs(centro - medio) < largo / 2)
        .map(({ t, centro }) => ({ c, t, centro, deLado, largo, lejos: Math.abs(centro - medio) }));
    })
    .sort((a, b) => Number(b.deLado) - Number(a.deLado) || b.largo - a.largo || a.lejos - b.lejos);
  const mejor = opciones[0];
  if (!mejor) return null;
  const { c, t, centro, deLado } = mejor;
  // El calado queda más cerca del frente, para dejar atrás el lugar de la grifería.
  return deLado
    ? { cubierta: c.id, techo: t.id, x: c.x + c.w - 28, z: centro, w: LAVAPLATOS.fondo, d: LAVAPLATOS.largo, deLado }
    : { cubierta: c.id, techo: t.id, x: centro, z: c.z + 28, w: LAVAPLATOS.largo, d: LAVAPLATOS.fondo, deLado };
}

/** La cubierta con el calado del lavaplatos, centrada en su pieza: x a la derecha, y arriba, z hacia quien mira. */
export function cubiertaCalada(p: Pieza, l: LugarLavaplatos, opciones: OpcionesPlaca = {}): BufferGeometry {
  // Se corta parada y se acuesta: su alto pasa a ser el fondo, con el borde de arriba hacia el muro (z mayor).
  return placaConHueco(p.w, p.d, p.h, { x: l.x - p.x, y: l.z - p.z, w: l.w, h: l.d, radio: 2 }, opciones).rotateX(-Math.PI / 2);
}

/** La cubeta y la grifería, centradas en el calado; z hacia afuera del muro. */
export function lavaplatos(): Group {
  const { g, bloque, cilindro, poner } = armador();
  const [acero, negro] = [materialAcero(), materialFierro()];
  const { largo: w, fondo: d } = LAVAPLATOS;
  const [y, hondo, e] = [ALTO_BASE - 0.8, 17, 0.4];
  bloque(acero, -w / 2, y - hondo, -d / 2, w, e, d);
  bloque(acero, -w / 2 - e, y - hondo, -d / 2, e, hondo, d);
  bloque(acero, w / 2, y - hondo, -d / 2, e, hondo, d);
  bloque(acero, -w / 2, y - hondo, -d / 2 - e, w, hondo, e);
  bloque(acero, -w / 2, y - hondo, d / 2, w, hondo, e);
  cilindro(negro, 0, y - hondo + 0.6, -4, 3, 0.4);
  // Grifería cuello de cisne
  const atras = -d / 2 - 5;
  cilindro(negro, 0, ALTO_BASE + 0.6, atras, 2.6, 1.2);
  const puntos = [
    [0, 0, atras],
    [0, 22, atras],
    [0, 33, atras + 3],
    [0, 37, atras + 10],
    [0, 33, atras + 17],
    [0, 25, atras + 18.5],
  ].map(([a, b, c]) => new Vector3(a * S, b * S, c * S));
  poner(new TubeGeometry(new CatmullRomCurve3(puntos), 40, 1.1 * S, 14), negro, 0, ALTO_BASE, 0);
  cilindro(negro, 0, ALTO_BASE + 24.5, atras + 18.6, 1.5, 4);
  poner(new CylinderGeometry(0.5 * S, 0.5 * S, 7 * S, 12), negro, 4.4, ALTO_BASE + 7, atras).rotation.z = Math.PI / 2.6;
  return g;
}
