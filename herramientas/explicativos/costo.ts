/** "¿Por qué una cuesta más?": dos cocinas que se ven iguales, y las cuatro cosas que cambian el precio. */
import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, SphereGeometry, Vector2 } from 'three';
import { materialCubierta, materialMelamina, materialMetal } from '../../src/components/disenador/materiales';
import { bajarManilla } from '../../src/components/disenador/visor/manillas';
import type { Cubierta } from '../../src/lib/materiales';
import type { Toma } from '../video/estudio';
import { limitar, llegar, mezclar, resorte, suave, tramo, type Golpe } from '../video/guion';
import { type Colores, Mueble } from '../video/mueble';
import { florero, fuente, tablas } from '../video/utileria';
import type { Video } from './indice';
import { ALTO, ANCHO, c, CELESTE, Pagina } from './pagina';
import { aereos, bajos, caida, cubierta, dentro, entre, malla, mate, olla, plancha, Plato, trozoDeCubierta, v } from './taller3d';

const H = 580;
const [YA, YB] = [534, 1124];
/** Cuándo empieza cada parte, en pulsos. */
const P = [6, 15, 24, 33];
const LISTA = 42;
const FINAL = 50;

const POSTFORMADA: Cubierta = { linea: 'fintop-plus-38', diseno: 'marmol-blanco' };
const CUARZO: Cubierta = { linea: 'cuarzo', diseno: 'carrara' };
const COLORES: Colores = { color: 'carvalo', cuerpo: 'blanco', aereos: 'blanco', cubierta: CUARZO, tirador: { modelo: 'barra-tubular', acabado: 'negro-mate' } };

let plato: Plato;
class PaginaCosto extends Pagina {
  espesor(a: [number, number], b: [number, number], k: number, texto: string, sale: number) {
    if (k <= 0 || sale >= 1) return;
    c.save();
    c.globalAlpha = 1 - sale;
    const medio = (a[1] + b[1]) / 2;
    const [y0, y1] = [mezclar(medio, a[1], k), mezclar(medio, b[1], k)];
    this.trazar([a[0], y0], [a[0], y1], 1, 9);
    for (const y of [y0, y1]) this.trazar([a[0] - 26, y], [a[0] + 26, y], 1, 9);
    c.restore();
    this.pastilla(texto, a[0] + 175, medio, 62, suave(limitar(k * 2)) * (1 - sale));
  }
}
const pagina = new PaginaCosto();

// Cocinas A y B ------------------------------------------------------------------------
type Cocina = { g: Group; m: Mueble };
const cocinas: Cocina[] = [];

function vajilla() {
  const g = new Group();
  const loza = mate('#ffffff', 0.35);
  for (let i = 0; i < 6; i++) g.add(malla(new CylinderGeometry(0.095, 0.06, 0.014, 40), loza, 0, 0.007 + i * 0.013, 0));
  return g;
}
const frasco = (color: string) => {
  const g = new Group();
  g.add(malla(new CylinderGeometry(0.032, 0.032, 0.085, 28), mate(color, 0.4), 0, 0.043, 0), malla(new CylinderGeometry(0.033, 0.033, 0.018, 28), mate('#2a2d32', 0.5), 0, 0.094, 0));
  return g;
};

function armarCocina(cual: 'A' | 'B'): Cocina {
  const g = plato.escena();
  const piezas = [
    ...bajos('bajo-a', 0, [cual === 'A' ? { w: 80, repisas: 1 } : { w: 80, interiores: 3 }, { w: 80, repisas: 1 }, { w: 60, frente: 'cajones' }]),
    ...bajos('bajo-b', 280, [{ w: 40, repisas: 1 }]),
    ...aereos('a', 0, [80, 80, 60]),
    ...aereos('b', 280, [40]),
    cubierta(1, 0, 220),
    cubierta(2, 280, 40),
  ];
  const m = new Mueble(piezas, COLORES, [{ tipo: 'cocina', x: 220, y: 0, z: 0, w: 60, h: 90, d: 60 }]);
  g.add(m.grupo);
  // Cosas sobre la cubierta, iguales en las dos.
  const poner = (o: Group, x: number, z: number, y = 0.9) => {
    o.position.set(m.X(x), y, m.Z(z));
    g.add(o);
  };
  poner(florero(4, 0.95), 20, 40);
  const t = tablas(materialMelamina('nogal-biloba'));
  poner(t, 178, 55);
  poner(fuente(), 300, 34);
  // Correderas a la vista: dos perfiles de acero por cajón.
  for (const p of m.partes) {
    if (p.tipo !== 'cajon') continue;
    const pieza = piezas.find((q) => q.id === p.id)!;
    for (const x of [pieza.x + 0.4, pieza.x + pieza.w - 0.4]) dentro(p.nodo, p.base, malla(new BoxGeometry(0.008, 0.035, 0.48), materialMetal()), v(m.X(x), (pieza.y + pieza.h * 0.3) / 100, m.Z(pieza.z + 27)));
  }
  // El cajón de arriba, lleno: adelante frascos, al fondo una olla celeste.
  const cajon = m.parte('bajo-a3-cajon-2')!;
  const piso = 0.10 + 0.34 + 0.02;
  const lugar = (x: number, z: number) => v(m.X(160 + x), piso, m.Z(z));
  dentro(cajon.nodo, cajon.base, olla(CELESTE, 0.105, 0.11), lugar(17, 39));
  dentro(cajon.nodo, cajon.base, olla('#e9e6df', 0.095, 0.1), lugar(42, 40));
  dentro(cajon.nodo, cajon.base, vajilla(), lugar(17, 15));
  ['#c9a86a', '#8a9a7b', '#b9765a', '#d9cfc0'].forEach((color, i) => dentro(cajon.nodo, cajon.base, frasco(color), lugar(34 + (i % 2) * 11, 10 + Math.floor(i / 2) * 10)));
  // Adentro del primer mueble.
  if (cual === 'A') {
    poner(olla('#e9e6df', 0.11, 0.12), 24, 34, 0.505);
    poner(vajilla(), 55, 32, 0.505);
    poner(olla('#8a9a7b', 0.12, 0.13), 26, 34, 0.122);
    poner(vajilla(), 56, 34, 0.122);
  } else {
    [1, 2, 3].forEach((n) => {
      const p = m.parte(`dentro1-cajon-${n}`)!;
      const q = piezas.find((o) => o.id === p.id)!;
      const y = (q.y + 1.6) / 100;
      if (n === 3) ['#c9a86a', '#8a9a7b', '#b9765a', '#d9cfc0', '#c9a86a'].forEach((color, i) => dentro(p.nodo, p.base, frasco(color), v(m.X(14 + i * 13), y, m.Z(14 + (i % 2) * 11))));
      else {
        dentro(p.nodo, p.base, n === 2 ? vajilla() : olla('#8a9a7b', 0.11, 0.1), v(m.X(24), y, m.Z(20)));
        dentro(p.nodo, p.base, n === 2 ? vajilla() : olla('#e9e6df', 0.1, 0.1), v(m.X(54), y, m.Z(20)));
      }
    });
  }
  return { g, m };
}

const LEJOS: Toma = { pos: v(-0.75, 1.38, 6.9), mira: v(-0.24, 1.13, 0.3), fov: 25 };
const LEJOS2: Toma = { pos: v(0.05, 1.38, 6.75), mira: v(-0.24, 1.13, 0.3), fov: 25 };
const X1 = -1.2; // centro del primer mueble
const ADENTRO: Toma = { pos: v(X1 + 0.95, 1.5, 2.95), mira: v(X1 + 0.12, 0.47, 0.42), fov: 24 };
const ADENTRO2: Toma = { pos: v(X1 + 0.7, 1.55, 2.85), mira: v(X1 + 0.12, 0.47, 0.42), fov: 24 };
const X3 = 0.3; // centro de la cajonera
const CAJON: Toma = { pos: v(X3 + 0.72, 2.0, 2.6), mira: v(X3 + 0.02, 0.62, 0.7), fov: 24 };
const CAJON2: Toma = { pos: v(X3 + 0.5, 2.06, 2.5), mira: v(X3 + 0.02, 0.62, 0.7), fov: 24 };

function filmarCocina(i: number, u: number, y: number, cual: Escena) {
  const { g, m } = cocinas[i];
  return plato.filmar(g, u, y, (s) => {
    const abre = (ini: number, valor: number, f = 0.42) => resorte(s - ini, f, 0.86) * valor;
    m.posar({
      abierto: (id) => {
        // En el gancho se abren solas: se ve de inmediato que adentro no son iguales.
        if (cual === 'lejos') {
          if (/^bajo-a1-puerta/.test(id)) return abre(1.7, 1);
          if (/^dentro1/.test(id)) return abre(2.5 + (3 - Number(id.slice(-1))) * 0.35, [0, 0.95, 0.68, 0.4][Number(id.slice(-1))]);
          return id === 'bajo-a3-cajon-2' ? abre(2.2, i ? 1.38 : 0.7, 0.36) : 0;
        }
        if (cual === 'cajon') return id === 'bajo-a3-cajon-2' ? abre(P[2] + 0.8, i ? 1.38 : 0.7, 0.36) : 0;
        if (/^bajo-a1-puerta/.test(id)) return abre(P[1] + 0.7, 1);
        if (/^dentro1/.test(id)) return abre(P[1] + 1.9 + (3 - Number(id.slice(-1))) * 0.55, [0, 0.95, 0.68, 0.4][Number(id.slice(-1))]);
        return 0;
      },
    });
    if (cual === 'lejos') return entre(LEJOS, LEJOS2, s / 7);
    if (cual === 'adentro') return entre(ADENTRO, ADENTRO2, suave(tramo(s, P[1] - 0.5, P[2] + 0.5)));
    return entre(CAJON, CAJON2, suave(tramo(s, P[2] - 0.5, P[3] + 0.5)));
  }, { foco: v(0, 1, 0.4), alcance: cual === 'lejos' ? 3 : 2.4 });
}

// La plancha ---------------------------------------------------------------------------
const K = 3; // las piezas chicas se arman a escala 3 para que las sombras salgan finas
type Repisa = { g: Group; tabla: ReturnType<typeof plancha>; cosas: { o: Group; x: number; cae: number }[]; e: number; cede: number };
const repisas: Repisa[] = [];
const LARGO = 90;
function armarRepisa(e: number, cede: number): Repisa {
  const g = plato.escena('#e6e9ec', '#e9edf0', false);
  const dentroG = new Group();
  dentroG.scale.setScalar(K);
  g.add(dentroG);
  const blanco = materialMelamina('blanco');
  const tabla = plancha(LARGO, e, 40, blanco);
  tabla.malla.position.set(0, 0.6 - e / 200, 0.2);
  dentroG.add(tabla.malla);
  // Costados, fondo y piso del mueble.
  const muro = (w: number, h: number, d: number, x: number, y: number, z: number, color = blanco) => {
    dentroG.add(malla(new BoxGeometry(w / 100, h / 100, d / 100), color, x, y, z));
  };
  for (const s of [-1, 1]) muro(1.8, 62, 41, s * (LARGO / 200 + 0.009), 0.31, 0.2);
  const cosas = [
    { o: pila(9), x: -0.27, cae: 4.6 },
    { o: olla(CELESTE, 0.115, 0.13), x: 0.02, cae: 5.0 },
    { o: pila(7), x: 0.29, cae: 5.4 },
  ];
  for (const q of cosas) dentroG.add(q.o);
  return { g, tabla, cosas, e, cede };
}
function pila(n: number) {
  const g = new Group();
  const loza = mate('#ffffff', 0.35);
  const perfil = [[0, 0], [0.055, 0], [0.06, 0.004], [0.118, 0.02], [0.12, 0.023], [0.115, 0.023], [0.058, 0.009], [0, 0.008]].map(([x, y]) => new Vector2(x, y));
  for (let i = 0; i < n; i++) g.add(malla(new LatheGeometry(perfil, 56), loza, 0, i * 0.0125, 0));
  return g;
}
function filmarRepisa(i: number, u: number, y: number) {
  const r = repisas[i];
  const canto = v((-LARGO / 200 + 0.055) * K, (0.6 - r.e / 200) * K, 0.4 * K);
  const cerca: Toma = { pos: canto.clone().add(v(0.05, 0.11, 0.62)), mira: canto.clone().add(v(0.012, 0.012, 0)), fov: 23 };
  const cerca2: Toma = { pos: canto.clone().add(v(0.1, 0.12, 0.6)), mira: canto.clone().add(v(0.02, 0.012, 0)), fov: 23 };
  const lejos: Toma = { pos: v(0.25, 0.66 * K, 5.3), mira: v(0, 0.645 * K, 0.5), fov: 23 };
  const p = plato.filmar(r.g, u, y, (s) => {
    const t = s - P[0];
    let baja = 0;
    for (const q of r.cosas) {
      const k = tramo(t, q.cae - 0.55, q.cae);
      const cede = resorte(t - q.cae, 1.3, 0.35) * (t > q.cae ? 1 : 0);
      baja += (cede * r.cede) / r.cosas.length;
      q.o.visible = k > 0;
      q.o.userData.sube = 0.42 * (1 - k * k);
    }
    r.tabla.curvar(baja);
    for (const q of r.cosas) q.o.position.set(q.x, 0.6 - caida(q.x * 100, LARGO, baja) / 100 + q.o.userData.sube, 0.2);
    const quieto = entre(cerca, cerca2, tramo(t, -0.5, 3.4));
    return entre(quieto, lejos, suave(tramo(t, 2.7, 4.3)));
  }, { foco: v(0, 0.62 * K, 0.3 * K), alcance: 2.1 });
  return { p, r };
}

// La cubierta --------------------------------------------------------------------------
const Q = 5;
type Trozo = { g: Group; todo: Group; tapa: Group; e: number };
const trozos: Trozo[] = [];
function armarTrozo(macizo: boolean): Trozo {
  const g = plato.escena('#e9ecef', '#eef1f3');
  const e = macizo ? 3 : 3.8;
  const cara = materialCubierta(macizo ? CUARZO : POSTFORMADA);
  const todo = new Group();
  todo.scale.setScalar(Q);
  todo.position.set(0, 0.02, 1.2);
  const cuerpo = trozoDeCubierta(26, 26, e, cara, macizo);
  cuerpo.position.set(-0.04, 0, 0);
  const tapa = trozoDeCubierta(5, 26, e, cara, macizo);
  todo.add(cuerpo, tapa);
  g.add(todo);
  return { g, todo, tapa, e };
}
function filmarTrozo(i: number, u: number, y: number) {
  const r = trozos[i];
  const a: Toma = { pos: v(3.6, 1.75, 4.6), mira: v(0.4, 0.16, 1.75), fov: 18.5 };
  const b: Toma = { pos: v(3.2, 1.2, 4.2), mira: v(0.48, 0.15, 1.78), fov: 17 };
  return plato.filmar(r.g, u, y, (s) => {
    const t = s - P[3];
    const sale = resorte(t - 1, 0.5, 0.9);
    r.tapa.position.set(0.115 + 0.115 * sale, 0, 0.02 * sale);
    r.tapa.rotation.y = -0.5 * sale;
    return entre(a, b, suave(tramo(t, -0.5, 8)));
  }, { foco: v(0.2, 0.1, 1.6), alcance: 2 });
}

// El video -----------------------------------------------------------------------------
type Escena = 'lejos' | 'plancha' | 'adentro' | 'cajon' | 'cubierta';
const ESCENAS: [Escena, number][] = [['lejos', -1], ['plancha', P[0]], ['adentro', P[1]], ['cajon', P[2]], ['cubierta', P[3]]];

function paneles(cual: Escena, u: number, ya: number, yb: number) {
  if (cual === 'plancha') {
    const t = u - P[0];
    for (const [i, y] of [ya, yb].entries()) {
      const { p, r } = filmarRepisa(i, u, y);
      // El espesor, medido en el canto.
      const k = llegar(tramo(t, 0.9, 1.6));
      const sale = suave(tramo(t, 2.5, 2.9));
      const x = (-LARGO / 200 + 0.075) * K;
      const [a, b] = [p(v(x, (0.6 - r.e / 100) * K, 0.401 * K)), p(v(x, 0.6 * K, 0.401 * K))];
      pagina.espesor(a, b, k, `${r.e * 10} mm`, sale);
    }
    return;
  }
  for (const [i, y] of [ya, yb].entries()) {
    if (cual === 'cubierta') filmarTrozo(i, u, y);
    else filmarCocina(i, u, y, cual);
  }
}

function dibujar(u: number) {
  pagina.limpiar();
  if (u < LISTA + 0.4) {
    // Al principio los paneles van más abajo, para dejarle lugar al título.
    const baja = 1 - suave(tramo(u, P[0] - 0.7, P[0] + 0.2));
    const [ya, yb] = [YA + 100 * baja, YB + 40 * baja];
    const alto = mezclar(H, 520, baja);
    const corre = (H - alto) / 2;
    let i = 0;
    ESCENAS.forEach(([, ini], j) => { if (u >= ini + 0.4) i = j; });
    const sig = ESCENAS[i + 1];
    const k = sig ? suave(tramo(u, sig[1] - 0.4, sig[1] + 0.4)) : 0;
    const hoja = (cual: Escena) => {
      // Cada panel se dibuja completo y se recorta a su ventana.
      paneles(cual, u, ya - corre, yb - corre);
    };
    const ventanas = (x0: number, x1: number, dibujo: () => void) => {
      if (x1 <= x0) return;
      c.save();
      c.beginPath();
      c.rect(x0, ya, x1 - x0, alto);
      c.rect(x0, yb, x1 - x0, alto);
      c.clip();
      dibujo();
      c.restore();
    };
    ventanas(ANCHO * k, ANCHO, () => hoja(ESCENAS[i][0]));
    if (sig && k > 0) {
      ventanas(0, ANCHO * k, () => hoja(sig[0]));
      if (k < 1) {
        c.fillStyle = CELESTE;
        c.fillRect(ANCHO * k - 6, ya, 12, alto);
        c.fillRect(ANCHO * k - 6, yb, 12, alto);
      }
    }
    // A y B, con lo que cambia en cada una.
    const datos: [number, number, string, string, boolean][] = [
      [-2, P[0] - 0.3, '$', '$$$', true],
      [P[0] + 1.2, P[1] - 0.3, '15 mm', '18 mm', true],
      [P[1] + 1.4, P[2] - 0.3, '1 repisa', '3 cajones', true],
      [P[2] + 1.5, P[3] - 0.3, 'Sale a medias', 'Sale completo', true],
      [P[3] + 1.4, LISTA - 0.2, 'Postformada', 'Cuarzo', true],
    ];
    let hay = false;
    for (const [desde, hasta, a, b, resalta] of datos) {
      if (u < desde || u > hasta) continue;
      hay = true;
      const k2 = tramo(u, desde, desde + 0.8);
      pagina.letra(72 + 40, ya + 60, 'A', a, k2 < 1 ? Math.max(k2, 0.25) : 1);
      pagina.letra(72 + 40, yb + 60, 'B', b, k2 < 1 ? Math.max(k2, 0.25) : 1, resalta);
    }
    if (!hay) {
      pagina.letra(112, ya + 60, 'A', '', 1);
      pagina.letra(112, yb + 60, 'B', '', 1);
    }
    pagina.aviso(yb + alto - 40);
    const t = u - P[0];
    if (t > 5.6 && t < 8.7) pagina.aviso(ya + alto - 40, suave(tramo(t, 5.6, 6)), 'Misma carga. Curva exagerada para que se note');
    if (u > LISTA - 0.6) {
      c.fillStyle = '#fff';
      c.fillRect(0, mezclar(ALTO, 0, llegar(tramo(u, LISTA - 0.6, LISTA + 0.3))), ANCHO, ALTO);
    }
  }
  pagina.gancho(u, -1.4, P[0] - 0.6, '¿POR QUÉ UNA|*CUESTA MÁS?', 'Se ven iguales. La diferencia está adentro.', 250);
  pagina.membrete(u < LISTA ? 1 : 1 - tramo(u, FINAL - 0.8, FINAL - 0.4));
  pagina.avance(u, P.map((p, i) => [p, P[i + 1] ?? LISTA]), LISTA);
  pagina.punto(u, P[0] + 0.1, P[1] - 0.5, 1, 'LA PLANCHA', 'La de *18 mm* es más firme: en una repisa|larga se curva menos con el mismo peso.');
  pagina.punto(u, P[1] + 0.1, P[2] - 0.5, 2, 'LO DE ADENTRO', 'Cada cajón lleva caja, frente y correderas.|Una repisa es *una sola pieza*.');
  pagina.punto(u, P[2] + 0.1, P[3] - 0.5, 3, 'LAS CORREDERAS', 'Si el cajón *sale completo*, alcanzas lo del|fondo. Esa corredera cuesta más.');
  pagina.punto(u, P[3] + 0.1, LISTA - 0.8, 4, 'LA CUBIERTA', 'Postformada: madera prensada y una lámina.|Cuarzo: *el mismo material* de lado a lado.');
  if (u > LISTA - 0.2) {
    pagina.gancho(u, LISTA + 0.1, FINAL - 0.8, 'ANTES DE COMPARAR|*PRECIOS, PREGUNTA:', undefined, 330);
    pagina.lista(u, LISTA + 0.8, FINAL - 0.6, ['¿La plancha es de 15 o de 18 mm?', '¿Cuántos cajones trae?', '¿Los cajones salen completos?', '¿De qué es la cubierta?'], 720, 0.75, 150);
    pagina.guardar(u, LISTA + 4.2, FINAL - 0.6, 'Guárdalo para cuando cotices', 1360);
  }
  pagina.final(u, FINAL, '¿COTIZAMOS|*LA TUYA?', 'Cotiza por WhatsApp');
}

function golpes(): Golpe[] {
  const l: Golpe[] = [[0, 'impacto', { fuerza: 0.6 }], [1, 'tic'], [1.5, 'tic', { tono: 2200 }]];
  l.push([1.7, 'puertas'], [2.3, 'cajon'], [2.9, 'cajon']);
  for (const p of P) l.push([p - 0.4, 'barrido'], [p + 0.1, 'madera', { tono: 180, fuerza: 0.6 }], [p + 1.4, 'campana', { tono: 1568 }]);
  l.push([P[0] + 0.9, 'huincha', { largo: 0.35 }]);
  for (const q of [4.6, 5, 5.4]) l.push([P[0] + q, 'madera', { tono: 120, fuerza: 0.8 }]);
  l.push([P[1] + 0.7, 'puerta'], [P[1] + 1.9, 'cajon'], [P[1] + 2.45, 'cajon'], [P[1] + 3, 'cajon'], [P[2] + 0.8, 'cajon'], [P[3] + 1, 'madera', { tono: 300, fuerza: 0.6 }]);
  l.push([LISTA - 0.6, 'aire', { largo: 0.6 }]);
  for (let i = 0; i < 4; i++) l.push([LISTA + 1.15 + i * 0.75, 'toque']);
  l.push([FINAL - 0.5, 'aire', { largo: 0.7 }], [FINAL, 'impacto', { fuerza: 0.9 }], [FINAL + 1, 'campana', { tono: 1760 }]);
  return l;
}

export const video: Video = {
  pulsos: 58,
  cola: 8,
  golpes: golpes(),
  transpone: -2,
  portada: 2,
  async preparar() {
    await bajarManilla('barra-tubular');
    plato = new Plato(H);
    cocinas.push(armarCocina('A'), armarCocina('B'));
    repisas.push(armarRepisa(1.5, 3.1), armarRepisa(1.8, 1.8));
    trozos.push(armarTrozo(false), armarTrozo(true));
  },
  dibujar,
};
