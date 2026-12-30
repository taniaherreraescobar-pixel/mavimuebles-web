/** Muestras de taller que se ven de cerca: la repisa que se curva, la cubierta cortada, un cajón por piezas y un canasto extraíble. */
import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, Vector2, Vector3 } from 'three';
import { materialCubierta, materialMelamina, materialMetal } from '../../src/components/disenador/materiales';
import type { Cubierta } from '../../src/lib/materiales';
import { CELESTE } from './pagina';
import { caida, malla, mate, olla, plancha, trozoDeCubierta } from './taller3d';

export const CUARZO: Cubierta = { linea: 'cuarzo', diseno: 'carrara' };
export const POSTFORMADA: Cubierta = { linea: 'fintop-plus-38', diseno: 'marmol-blanco' };

const caja = (w: number, h: number, d: number) => new BoxGeometry(w / 100, h / 100, d / 100);

/** Una pila de platos. */
export function pila(n: number) {
  const g = new Group();
  const loza = mate('#ffffff', 0.35);
  const perfil = [[0, 0], [0.055, 0], [0.06, 0.004], [0.118, 0.02], [0.12, 0.023], [0.115, 0.023], [0.058, 0.009], [0, 0.008]].map(([x, y]) => new Vector2(x, y));
  for (let i = 0; i < n; i++) g.add(malla(new LatheGeometry(perfil, 56), loza, 0, i * 0.0125, 0));
  return g;
}

/** Largo de la repisa, en cm. */
export const LARGO = 90;
export type MuebleConRepisa = { todo: Group; tabla: ReturnType<typeof plancha>; cosas: { o: Group; x: number; cae: number }[]; e: number; cede: number };
/** Una repisa entre dos costados. Con toda la carga baja `cede` cm (exagerado, para que se note). */
export function muebleConRepisa(e: number, cede: number, costados = 'blanco'): MuebleConRepisa {
  const todo = new Group();
  const blanco = materialMelamina('blanco');
  const tabla = plancha(LARGO, e, 40, blanco);
  tabla.malla.position.set(0, 0.6 - e / 200, 0.2);
  todo.add(tabla.malla);
  for (const s of [-1, 1]) todo.add(malla(caja(1.8, 62, 41), materialMelamina(costados), s * (LARGO / 200 + 0.009), 0.31, 0.2));
  const cosas = [
    { o: pila(9), x: -0.27, cae: 4.6 },
    { o: olla(CELESTE, 0.115, 0.13), x: 0.02, cae: 5.0 },
    { o: pila(7), x: 0.29, cae: 5.4 },
  ];
  for (const q of cosas) todo.add(q.o);
  return { todo, tabla, cosas, e, cede };
}
/** Altura de la cara de arriba de la repisa a x metros del centro, cuando bajó `baja` cm. */
export const sobreRepisa = (x: number, baja: number) => 0.6 - caida(x * 100, LARGO, baja) / 100;

/** Un pedazo de cubierta con una rebanada suelta, para ver de qué está hecha por dentro. */
export function cubiertaCortada(macizo: boolean) {
  const e = macizo ? 3 : 3.8;
  const cara = materialCubierta(macizo ? CUARZO : POSTFORMADA);
  const todo = new Group();
  const cuerpo = trozoDeCubierta(26, 26, e, cara, macizo);
  cuerpo.position.set(-0.04, 0, 0);
  const tapa = trozoDeCubierta(5, 26, e, cara, macizo);
  todo.add(cuerpo, tapa);
  return { todo, tapa, e };
}

/** Un cajón por piezas, centrado en su base. `separar(k)` las aleja; con k = 0 queda armado. */
export function cajonPorPiezas(color: string, ancho = 50, alto = 22, fondo = 48) {
  const g = new Group();
  const tabla = materialMelamina(color);
  const metal = materialMetal();
  const E = 1.5;
  const h = alto - 6;
  const piezas: { o: ReturnType<typeof malla>; de: [number, number, number]; a: [number, number, number] }[] = [];
  const poner = (w: number, hh: number, d: number, m: typeof tabla, de: [number, number, number], a: [number, number, number]) => {
    const o = malla(caja(w, hh, d), m);
    g.add(o);
    piezas.push({ o, de, a });
  };
  poner(ancho - 2 * E, E, fondo - 2 * E, tabla, [0, E / 2 + 1, 0], [0, -5, 0]); // base
  for (const s of [-1, 1]) poner(E, h, fondo, tabla, [s * (ancho / 2 - E / 2), h / 2 + 1, 0], [s * 15, 3, 0]); // costados
  poner(ancho - 2 * E, h, E, tabla, [0, h / 2 + 1, -(fondo / 2 - E / 2)], [0, 5, -19]); // atrás
  poner(ancho + 6, alto, 1.8, tabla, [0, alto / 2, fondo / 2 + 0.9], [0, -6, 25]); // frente
  for (const s of [-1, 1]) poner(1, 4, fondo - 2, metal, [s * (ancho / 2 + 0.6), 5, 0], [s * 27, -3, 0]); // correderas
  const separar = (k: number) => {
    for (const p of piezas) p.o.position.set((p.de[0] + p.a[0] * k) / 100, (p.de[1] + p.a[1] * k) / 100, (p.de[2] + p.a[2] * k) / 100);
  };
  separar(0);
  return { g, separar, cuantas: piezas.length };
}

// Accesorios ---------------------------------------------------------------------------
/** Una botella de vidrio con su tapa, parada en el suelo. */
export function botella(color: string, h = 0.27, r = 0.034) {
  const g = new Group();
  const perfil = [[0, 0], [r, 0], [r, h * 0.6], [r * 0.86, h * 0.68], [r * 0.4, h * 0.78], [r * 0.36, h * 0.93]].map(([x, y]) => new Vector2(x, y));
  g.add(malla(new LatheGeometry(perfil, 36), mate(color, 0.18)));
  g.add(malla(new CylinderGeometry(r * 0.44, r * 0.44, h * 0.09, 24), mate('#22252a', 0.45), 0, h * 0.955, 0));
  g.add(malla(new CylinderGeometry(r * 1.012, r * 1.012, h * 0.26, 36, 1, true), mate('#f4f2ec', 0.7), 0, h * 0.32, 0));
  return g;
}

/**
 * Un canasto extraíble de dos pisos, de alambre. En metros: el centro queda en x = z = 0 y el piso de abajo en y = 0.
 * Devuelve la altura donde se apoyan las cosas en cada piso.
 */
export function canasto(w: number, d: number, alto: number) {
  const g = new Group();
  const acero = materialMetal();
  const [grueso, fino] = [0.0045, 0.0022];
  const barra = (a: [number, number, number], b: [number, number, number], r: number) => {
    const [p, q] = [new Vector3(...a), new Vector3(...b)];
    const m = malla(new CylinderGeometry(r, r, p.distanceTo(q), 10), acero);
    m.position.copy(p).add(q).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), q.sub(p).normalize());
    g.add(m);
  };
  const [x, z] = [w / 2, d / 2];
  const marco = (y: number, r: number) => {
    barra([-x, y, -z], [x, y, -z], r);
    barra([-x, y, z], [x, y, z], r);
    barra([-x, y, -z], [-x, y, z], r);
    barra([x, y, -z], [x, y, z], r);
  };
  const pisos = [0, alto * 0.56];
  for (const y of pisos) {
    marco(y, grueso);
    marco(y + 0.045, fino);
    marco(y + 0.09, grueso);
    for (let i = 1; i < 11; i++) barra([-x + (w * i) / 11, y, -z], [-x + (w * i) / 11, y, z], fino);
    for (let i = 1; i < 4; i++) barra([-x, y - fino * 2, -z + (d * i) / 4], [x, y - fino * 2, -z + (d * i) / 4], fino);
  }
  // Las cuatro patas que unen los pisos y el arco de adelante, que sirve para tirar.
  for (const [a, b] of [[-x, -z], [x, -z], [-x, z], [x, z]]) barra([a, 0, b], [a, pisos[1] + 0.09, b], grueso);
  return { g, pisos: pisos.map((y) => y + fino) };
}
