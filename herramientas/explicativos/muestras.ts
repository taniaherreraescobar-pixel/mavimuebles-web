/** Muestras de taller que se ven de cerca: la cubierta cortada, un cajón por piezas y los accesorios (canasto extraíble y cubertero). */
import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, SphereGeometry, Vector2, Vector3 } from 'three';
import { materialCubierta, materialMelamina, materialMetal } from '../../src/components/disenador/materiales';
import type { Cubierta } from '../../src/lib/materiales';
import { dado } from '../video/utileria';
import { CELESTE } from './pagina';
import { malla, mate, olla, trozoDeCubierta } from './taller3d';

export const CUARZO: Cubierta = { linea: 'cuarzo', diseno: 'carrara' };
export const POSTFORMADA: Cubierta = { linea: 'fintop-plus-38', diseno: 'marmol-blanco' };

const caja = (w: number, h: number, d: number) => new BoxGeometry(w / 100, h / 100, d / 100);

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
/** Unos platos apilados, vistos de lejos. */
export function vajilla() {
  const g = new Group();
  const loza = mate('#ffffff', 0.35);
  for (let i = 0; i < 6; i++) g.add(malla(new CylinderGeometry(0.095, 0.06, 0.014, 40), loza, 0, 0.007 + i * 0.013, 0));
  return g;
}
/** Un frasco de condimento. */
export const frasco = (color: string) => {
  const g = new Group();
  g.add(malla(new CylinderGeometry(0.032, 0.032, 0.085, 28), mate(color, 0.4), 0, 0.043, 0), malla(new CylinderGeometry(0.033, 0.033, 0.018, 28), mate('#2a2d32', 0.5), 0, 0.094, 0));
  return g;
};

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

/**
 * Lo que va adentro de un mueble bajo de 40 cm: aceites, frascos y una olla al fondo, sobre una repisa fija o en un canasto
 * que sale. El origen está en el suelo, al centro del mueble. `saca` va de 0 (adentro) a 1 (afuera); la repisa no se mueve.
 */
export function despensa(conCanasto: boolean): { g: Group; saca: (k: number) => void } {
  const g = new Group();
  const cosas: [Group, number, number, number][] = [
    [botella('#c98f2b', 0.29), -0.1, 0.15, 0],
    [botella('#5d6b3c', 0.27), 0.0, 0.15, 0],
    [botella('#6b2d25', 0.25), 0.1, 0.14, 0],
    [olla(CELESTE, 0.085, 0.1), -0.05, -0.1, 0],
    [frasco('#d9cfc0'), 0.1, 0.0, 0],
    [frasco('#c9a86a'), -0.11, 0.17, 1],
    [frasco('#b9765a'), -0.03, 0.17, 1],
    [frasco('#8a9a7b'), 0.05, 0.17, 1],
    [frasco('#d9cfc0'), 0.12, 0.17, 1],
    [vajilla(), 0, -0.06, 1],
  ];
  if (!conCanasto) {
    for (const [o, x, z, piso] of cosas) {
      o.position.set(x, piso ? 0.495 : 0.119, z * 0.6);
      g.add(o);
    }
    return { g, saca: () => {} };
  }
  const { g: cesto, pisos } = canasto(0.31, 0.46, 0.62);
  for (const [o, x, z, piso] of cosas) {
    o.position.set(x, pisos[piso], z);
    cesto.add(o);
  }
  // Dos rieles fijos en el piso del mueble y otros dos que salen con el canasto.
  for (const lado of [-1, 1]) {
    g.add(malla(new BoxGeometry(0.016, 0.018, 0.5), materialMetal(), lado * 0.12, 0.128, 0));
    cesto.add(malla(new BoxGeometry(0.011, 0.012, 0.46), materialMetal(), lado * 0.12, -0.011, 0));
  }
  cesto.position.y = 0.155;
  g.add(cesto);
  return { g, saca: (k) => cesto.position.setZ(0.43 * k) };
}

/** Un cubierto acostado, con el mango hacia z positivo. En metros, el centro en el origen. */
function cubierto(tipo: 'cuchara' | 'tenedor' | 'cuchillo') {
  const g = new Group();
  const acero = materialMetal();
  g.add(malla(new BoxGeometry(0.009, 0.0025, 0.12), acero, 0, 0.002, 0.04));
  if (tipo === 'cuchillo') g.add(malla(new BoxGeometry(0.017, 0.002, 0.1), acero, 0.002, 0.002, -0.06));
  else if (tipo === 'cuchara') {
    const pala = malla(new SphereGeometry(0.02, 24, 12), acero, 0, 0.004, -0.045);
    pala.scale.set(1, 0.22, 1.5);
    g.add(pala);
  } else {
    g.add(malla(new BoxGeometry(0.024, 0.0025, 0.028), acero, 0, 0.002, -0.03));
    for (const x of [-0.0098, -0.0033, 0.0033, 0.0098]) g.add(malla(new BoxGeometry(0.0035, 0.0025, 0.04), acero, x, 0.002, -0.062));
  }
  return g;
}

/** Los cubiertos de un cajón de `w` × `d` metros: ordenados en un cubertero, o sueltos. El piso del cajón queda en y = 0. */
export function cubiertos(w: number, d: number, ordenados: boolean) {
  const g = new Group();
  const tipos = ['tenedor', 'cuchillo', 'cuchara'] as const;
  if (!ordenados) {
    const azar = dado(11);
    for (let i = 0; i < 20; i++) {
      const o = cubierto(tipos[i % 3]);
      o.position.set((azar() - 0.5) * (w - 0.18), 0.002 + (i % 5) * 0.003, (azar() - 0.5) * (d - 0.2));
      o.rotation.y = azar() * Math.PI * 2;
      g.add(o);
    }
    return g;
  }
  const madera = materialMelamina('carvalo');
  const [e, alto] = [0.012, 0.055];
  const tabla = (a: number, h: number, b: number, x: number, y: number, z: number) => g.add(malla(new BoxGeometry(a, h, b), madera, x, y, z));
  tabla(w, 0.006, d, 0, 0.003, 0);
  for (const s of [-1, 1]) {
    tabla(e, alto, d, s * (w / 2 - e / 2), alto / 2, 0);
    tabla(w, alto, e, 0, alto / 2, s * (d / 2 - e / 2));
  }
  // Tres divisiones a lo largo y una atravesada adelante.
  const [largo, atras] = [0.27, -d / 2];
  tabla(w - 2 * e, alto * 0.9, e, 0, alto * 0.45, atras + largo);
  const paso = (w - e) / 4;
  for (let i = 1; i < 4; i++) tabla(e, alto * 0.9, largo, -w / 2 + e / 2 + i * paso, alto * 0.45, atras + largo / 2);
  const lugares = ['tenedor', 'cuchillo', 'cuchara', 'cuchara'] as const;
  lugares.forEach((tipo, i) => {
    for (let k = 0; k < 6; k++) {
      const o = cubierto(tipo);
      if (i === 3) o.scale.set(0.8, 1, 0.75);
      o.position.set(-w / 2 + e / 2 + (i + 0.5) * paso + ((k % 3) - 1) * paso * 0.27, 0.007 + Math.floor(k / 3) * 0.004, atras + largo / 2 - 0.01);
      g.add(o);
    }
  });
  // Los utensilios largos van adelante.
  ([['#17D4DF', -0.045], ['#333840', 0], ['#c9a27a', 0.045]] as const).forEach(([color, z], i) => {
    const q = atras + largo + (d - largo) / 2 + z * 0.8;
    const mango = malla(new CylinderGeometry(0.006, 0.006, 0.2, 16), mate(color, 0.5), 0.06, 0.014, q);
    mango.rotation.z = Math.PI / 2;
    const pala = malla(new SphereGeometry(0.026, 24, 12), mate(color, 0.5), -0.07 - i * 0.012, 0.014, q);
    pala.scale.set(1.7, 0.28, 0.9);
    g.add(mango, pala);
  });
  return g;
}
