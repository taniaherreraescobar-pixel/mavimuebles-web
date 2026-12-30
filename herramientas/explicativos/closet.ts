/** "¿No te cabe la ropa?": el mismo clóset, con la misma ropa, repartido de otra manera por dentro. */
import { BoxGeometry, Euler, Group, Mesh, MeshBasicMaterial, type Vector3 } from 'three';
import { bajarManilla } from '../../src/components/disenador/visor/manillas';
import { type Pieza, repartirPuertas } from '../video/antes/pieza';
import type { Toma } from '../video/estudio';
import { limitar, llegar, partir, resorte, suave, tramo, type Golpe } from '../video/guion';
import { Mueble } from '../video/mueble';
import { caja, doblada, ropa } from '../video/utileria';
import type { Video } from './indice';
import { BLANCO, c, CELESTE, escala, GRAFITO, NEGRO, Pagina, type Proyecta } from './pagina';
import { entre, Plato, v } from './taller3d';

const [Y, H] = [560, 1140];
const PASOS = [
  { u: 6, titulo: 'SOLO UNA BARRA', frase: 'Queda *casi un metro vacío* bajo la ropa|y lo doblado termina en el piso.' },
  { u: 14, titulo: 'DOBLE BARRA', frase: 'Camisas arriba, pantalones abajo:|cuelgas *el doble* en el mismo ancho.' },
  { u: 22, titulo: 'CAJONES', frase: 'Para lo chico: ropa interior, poleras|y accesorios, *a la altura de la mano*.' },
  { u: 30, titulo: 'REPISAS', frase: 'Para lo doblado, cada *30 a 35 cm*.|Más separadas, las pilas se caen.' },
];
const RESUMEN = 37;
const FINAL = 45;

// El clóset: 240 × 240 × 60, tres cuerpos de 80 -----------------------------------------
const E = 1.8;
const [ALTO, W, Z] = [240, 80, 60];
const [REPISA_ALTA, BARRA_1, BARRA_2] = [200, 193, 103];
function piezas(): Pieza[] {
  const p: Pieza[] = [];
  const zc = E;
  const d = Z - E;
  for (let i = 0; i < 3; i++) {
    const x = i * W;
    const id = `c${i + 1}`;
    const poner = (parte: string, tipo: Pieza['tipo'], q: [number, number, number, number, number, number], abre?: Pieza['abre']) =>
      p.push({ id: `${id}-${parte}`, tipo, x: q[0], y: q[1], z: q[2], w: q[3], h: q[4], d: q[5], ...(abre ? { abre } : {}) });
    const [xi, w] = [x + E, W - 2 * E];
    poner('lateral-izq', 'casco', [x, i ? 10 : 0, zc, E, ALTO - (i ? 10 : 0), d]);
    poner('lateral-der', 'casco', [x + W - E, i < 2 ? 10 : 0, zc, E, ALTO - (i < 2 ? 10 : 0), d]);
    poner('piso', 'casco', [xi, 10, zc, w, E, d - 0.3]);
    poner('techo', 'casco', [xi, ALTO - E, zc, w, E, d - 0.3]);
    poner('fondo', 'casco', [xi, 10 + E, Z - 0.3, w, ALTO - 10 - 2 * E, 0.3]);
    poner('zocalo', 'zocalo', [x, 0, zc + 4, W, 10, E]);
    poner('alta', 'repisa', [xi, REPISA_ALTA, zc + 1, w, E, d - 2]);
    poner('barra-1', 'barra', [xi, BARRA_1, 30, w, 2.6, 2.6]);
    if (i === 0) poner('barra-2', 'barra', [xi, BARRA_2, 30, w, 2.6, 2.6]);
    if (i === 1) {
      for (let k = 0; k < 4; k++) poner(`cajon-${k + 1}`, 'cajon', [xi + 0.4, 10 + E + 0.3 + k * 20, 2.3, w - 0.8, 19.6, 50], 'tira');
      poner('tapa', 'repisa', [xi, 10 + E + 80.4, zc + 1, w, E, d - 2]);
    }
    if (i === 2) for (let k = 1; k <= 5; k++) poner(`repisa-${k}`, 'repisa', [xi, 10 + E + ((REPISA_ALTA - 10 - E) * k) / 6 - E / 2, zc + 1, w, E, d - 2]);
    repartirPuertas(x, W, 2).forEach((q, k) => poner(`puerta-${k + 1}`, 'puerta', [q.x, 10, 0, q.w, ALTO - 10, E], q.abre));
  }
  return p;
}

let plato: Plato;
let cuarto: Group;
let mueble: Mueble;
const vacios: Mesh[] = [];
type Cosa = { o: Group; en: (u: number) => { p: Vector3; s?: number } };
const cosas: Cosa[] = [];
const pagina = new Pagina();
const X = (cuerpo: number, dx = 0) => (cuerpo * W + W / 2 - 120 + dx) / 100;
const FONDO = 0.29; // la barra, a 29 cm del muro

/** Va de un lugar a otro en arco. */
function salto(a: Vector3, b: Vector3, k: number, alto: number, sale = 0.5) {
  const p = a.clone().lerp(b, suave(k));
  p.y += Math.sin(Math.PI * k) * alto;
  p.z += Math.sin(Math.PI * k) * sale;
  return p;
}

function armar() {
  cuarto = plato.escena('#e4e8eb', '#dfe4e8');
  mueble = new Mueble(piezas(), { color: 'blanco', cuerpo: 'blanco', tirador: { modelo: 'barra-tubular', acabado: 'negro-mate' } });
  cuarto.add(mueble.grupo);
  const sumar = (o: Group, en: Cosa['en']) => {
    cuarto.add(o);
    cosas.push({ o, en });
  };
  const y1 = BARRA_1 / 100;
  const y2 = BARRA_2 / 100;
  sumar(ropa(0.72, 15, 3, 0.8), () => ({ p: v(X(0), y1, FONDO) }));
  sumar(ropa(0.72, 14, 8, 0.82), () => ({ p: v(X(1), y1, FONDO) }));
  // La ropa del tercer cuerpo se va a la segunda barra del primero: es la misma ropa.
  sumar(ropa(0.72, 15, 15, 0.8), (u) => ({ p: salto(v(X(2), y1, FONDO), v(X(0), y2, FONDO), tramo(u, PASOS[1].u + 1.6, PASOS[1].u + 3.6), 0.12, 0.95) }));
  // Cajas arriba.
  ([[0, -18, 0.3, 0.24], [0, 17, 0.26, 0.2], [1, -10, 0.34, 0.22], [2, -16, 0.28, 0.25], [2, 18, 0.28, 0.18]] as const).forEach(([i, dx, w, h], k) =>
    sumar(caja(w, h, 0.34, ['#d9d4ca', '#c3ccd0', '#e3ded4', '#c3ccd0', '#d9d4ca'][k]), () => ({ p: v(X(i, dx), (REPISA_ALTA + E) / 100, 0.28) })));
  // Lo doblado: parte tirado en el piso del clóset y termina en repisas y cajones.
  const piso = (10 + E) / 100;
  const nivel = (k: number) => (10 + E + ((REPISA_ALTA - 10 - E) * k) / 6 + E / 2) / 100;
  for (let k = 0; k < 12; k++) {
    const [col, fila] = [k % 2, Math.floor(k / 2)];
    const enC2 = k >= 7;
    const o = doblada(4 + (k % 3), 40 + k, 0.29);
    const lado = enC2 ? k - 7 : k;
    const a = v(X(enC2 ? 1 : 2, -23 + (lado % 3) * 23), piso + Math.floor(lado / 3) * 0.19, 0.34 + ((k * 7) % 5) * 0.018);
    const b = v(X(2, col ? 17 : -17), fila ? nivel(fila) : piso, 0.33);
    o.rotation.y = ((k * 37) % 10) * 0.05 - 0.22;
    sumar(o, (u) => {
      const t = tramo(u, PASOS[3].u + 1.9 + k * 0.16, PASOS[3].u + 3.1 + k * 0.16);
      // Los del segundo cuerpo esperan afuera mientras entran los cajones.
      const corre = enC2 ? suave(tramo(u, PASOS[2].u + 0.2, PASOS[2].u + 1.2)) : 0;
      const desde = enC2 ? a.clone().lerp(v(X(2, -23 + (lado % 3) * 23), piso + 0.4 + Math.floor(lado / 3) * 0.19, 0.36), corre) : a;
      o.rotation.y = (((k * 37) % 10) * 0.05 - 0.22) * (1 - t);
      return { p: salto(desde, b, t, 0.1, 0.45) };
    });
  }
  // El espacio que se pierde.
  for (let i = 0; i < 3; i++) {
    const [y0, yTope] = [i ? 62 : 14, 104];
    const m = new Mesh(new BoxGeometry(0.74, (yTope - y0) / 100, 0.5), new MeshBasicMaterial({ color: CELESTE, transparent: true, opacity: 0.4, depthWrite: false }));
    m.position.set(X(i), (y0 + yTope) / 200, 0.3);
    m.userData.piso = y0 / 100;
    m.userData.alto = (yTope - y0) / 100;
    cuarto.add(m);
    vacios.push(m);
  }
}

const LEJOS: Toma = { pos: v(-0.7, 1.42, 7.1), mira: v(0, 1.2, 0.3), fov: 23 };
const LEJOS2: Toma = { pos: v(0.35, 1.42, 6.9), mira: v(0, 1.2, 0.3), fov: 23 };
const VACIO: Toma = { pos: v(-0.55, 1.2, 6.3), mira: v(-0.1, 1.08, 0.3), fov: 21.5 };
const C1: Toma = { pos: v(-0.2, 1.35, 5.6), mira: v(-0.46, 1.12, 0.3), fov: 22 };
const C2: Toma = { pos: v(0.6, 1.62, 4.2), mira: v(0.02, 0.84, 0.35), fov: 23 };
const C3: Toma = { pos: v(0.15, 1.35, 5.2), mira: v(0.62, 1.1, 0.3), fov: 22.5 };

function camara(u: number): Toma {
  const [a, b, d, e] = PASOS.map((p) => p.u);
  if (u < b) return entre(entre(LEJOS, LEJOS2, u / 14), VACIO, suave(tramo(u, a - 0.5, a + 1.5)));
  if (u < d) return entre(VACIO, C1, suave(tramo(u, b - 0.2, b + 1.6)));
  if (u < e) return entre(C1, C2, suave(tramo(u, d - 0.2, d + 1.6)));
  if (u < RESUMEN - 0.5) return entre(C2, C3, suave(tramo(u, e - 0.2, e + 1.6)));
  return entre(C3, LEJOS2, suave(tramo(u, RESUMEN - 0.5, RESUMEN + 1.3)));
}

function poner(u: number): Toma {
  const [, , d, e] = PASOS.map((p) => p.u);
  mueble.posar({
    armado: (p) => {
      if (/puerta/.test(p.id)) return 1 - suave(tramo(u, 4.3 + (Number(p.id[1]) - 1) * 0.18, 5.6 + (Number(p.id[1]) - 1) * 0.18));
      if (p.id === 'c1-barra-2') return llegar(tramo(u, PASOS[1].u + 0.6, PASOS[1].u + 1.5));
      const cajon = p.id.match(/^c2-cajon-(\d)/);
      if (cajon) return llegar(tramo(u, d + 0.9 + Number(cajon[1]) * 0.4, d + 1.8 + Number(cajon[1]) * 0.4));
      if (p.id === 'c2-tapa') return llegar(tramo(u, d + 2.9, d + 3.7));
      const repisa = p.id.match(/^c3-repisa-(\d)/);
      if (repisa) return llegar(tramo(u, e + 0.5 + Number(repisa[1]) * 0.22, e + 1.3 + Number(repisa[1]) * 0.22));
      // La barra del tercer cuerpo se va cuando llegan las repisas.
      if (p.id === 'c3-barra-1') return 1 - suave(tramo(u, e + 0.2, e + 0.9));
      return 1;
    },
    vuelo: (p) => {
      if (/puerta/.test(p.id)) return { desde: v(0, 3.4, 0.5), giro: new Euler(0, 0, 0) };
      if (p.id === 'c3-barra-1') return { desde: v(0.4, 0, 1.6), giro: new Euler(0, 0.6, 0) };
      return { desde: v(0, 0, 1.5), giro: new Euler(p.tipo === 'cajon' ? 0 : 0.3, 0, 0) };
    },
    abierto: (id) => {
      if (/puerta/.test(id)) return resorte(u - 0.35 - (Number(id[1]) - 1) * 0.22, 0.36, 0.9) * (/c1-puerta-1|c3-puerta-2/.test(id) ? 1 : 0.835);
      const cajon = Number(id.match(/^c2-cajon-(\d)/)?.[1] ?? 0);
      return cajon ? resorte(u - d - 3.7 - (4 - cajon) * 0.3, 0.42, 0.86) * [0, 0.12, 0.35, 0.62, 0.95][cajon] * (1 - suave(tramo(u, d + 7, d + 7.8))) : 0;
    },
  });
  for (const q of cosas) q.o.position.copy(q.en(u).p);
  const lleno = llegar(tramo(u, PASOS[0].u + 0.9, PASOS[0].u + 2)) * (1 - suave(tramo(u, PASOS[1].u - 0.9, PASOS[1].u - 0.3)));
  for (const m of vacios) {
    m.visible = lleno > 0.001;
    m.scale.y = Math.max(0.001, lleno);
    m.position.y = m.userData.piso + (m.userData.alto * lleno) / 2;
  }
  return camara(u);
}

/** Los tres datos del final, sobre la imagen. */
function balance(u: number) {
  const datos: [string, string][] = [['2,3 m', 'para colgar, igual que antes'], ['+4', 'cajones'], ['+5', 'repisas']];
  const sale = partir(tramo(u, FINAL - 1, FINAL - 0.6));
  let x = 72;
  datos.forEach(([n, t], i) => {
    const k = llegar(tramo(u, RESUMEN + 1.2 + i * 0.5, RESUMEN + 2 + i * 0.5));
    const w = i === 0 ? 452 : 224;
    if (k > 0 && sale < 1) {
      c.save();
      c.globalAlpha = limitar(k * 1.4) * (1 - sale);
      c.translate(0, 40 * (1 - k));
      c.fillStyle = i ? CELESTE : BLANCO;
      c.shadowColor = 'rgba(20,24,30,0.25)';
      c.shadowBlur = 26 * escala;
      c.shadowOffsetY = 8 * escala;
      c.beginPath();
      c.roundRect(x, 1520, w, 150, 14);
      c.fill();
      c.shadowColor = 'transparent';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      pagina.escribir(n, x + 26, 1572, 800, 66, 'Montserrat', NEGRO);
      pagina.escribir(t, x + 27, 1632, 600, 30, 'Inter', i ? NEGRO : GRAFITO);
      c.restore();
    }
    x += w + 18;
  });
}

function dibujar(u: number) {
  pagina.limpiar();
  let p: Proyecta | null = null;
  if (u < FINAL + 0.4) {
    p = plato.filmar(cuarto, u, Y, poner, { foco: v(0, 1.15, 0.4), alcance: 2.9 });
    const a = PASOS[0].u;
    if (u > a && u < PASOS[1].u) {
      const k = llegar(tramo(u, a + 1.6, a + 2.4));
      pagina.medida(p(v(X(0, 0), 0.14, 0.56)), p(v(X(0, 0), 1.04, 0.56)), k, '90 cm', suave(tramo(u, PASOS[1].u - 0.9, PASOS[1].u - 0.4)));
      pagina.senal(p(v(X(2, 6), 0.3, 0.55)), 800, 1590, 'En el piso', tramo(u, a + 3.4, a + 4.4), suave(tramo(u, PASOS[1].u - 0.9, PASOS[1].u - 0.4)), true);
    }
    const b = PASOS[1].u;
    if (u > b && u < PASOS[2].u) {
      const sale = suave(tramo(u, PASOS[2].u - 0.9, PASOS[2].u - 0.4));
      pagina.senal(p(v(X(0, 34), 1.94, 0.35)), 760, 790, 'Barra 1', tramo(u, b + 4, b + 4.8), sale, true);
      pagina.senal(p(v(X(0, 34), 1.04, 0.35)), 760, 1240, 'Barra 2', tramo(u, b + 4.4, b + 5.2), sale, true);
    }
    const r = PASOS[3].u;
    if (u > r && u < RESUMEN) pagina.medida(p(v(X(2, 0), 1.055, 0.6)), p(v(X(2, 0), 1.35, 0.6)), llegar(tramo(u, r + 4.2, r + 5)), '31 cm', suave(tramo(u, RESUMEN - 0.9, RESUMEN - 0.5)), 40);
  }
  if (u < FINAL) {
    pagina.aviso(u > RESUMEN ? Y + 44 : Y + H - 44);
    balance(u);
  }
  pagina.membrete(1 - tramo(u, FINAL - 0.8, FINAL - 0.4));
  pagina.gancho(u, -1.4, PASOS[0].u - 0.6, '¿NO TE CABE|*LA ROPA?', 'No es el tamaño: es cómo está repartido.', 214);
  pagina.avance(u, PASOS.map((q, i) => [q.u, PASOS[i + 1]?.u ?? RESUMEN]), RESUMEN);
  PASOS.forEach((q, i) => {
    const hasta = (PASOS[i + 1]?.u ?? RESUMEN) - 0.5;
    if (i) pagina.punto(u, q.u + 0.1, hasta, i, q.titulo, q.frase);
    else pagina.problema(u, q.u + 0.1, hasta, q.titulo, q.frase);
  });
  pagina.gancho(u, RESUMEN + 0.1, FINAL - 0.8, 'MISMO TAMAÑO,|*MISMA ROPA', 'Lo que cambió es el diseño de adentro.', 226);
  pagina.final(u, FINAL, 'LO DISEÑAMOS|*PARA TU ROPA', 'Cotiza por WhatsApp');
}

function golpes(): Golpe[] {
  const l: Golpe[] = [[0, 'impacto', { fuerza: 0.6 }], [0.35, 'puertas'], [4.3, 'aire', { largo: 0.7 }]];
  for (const p of PASOS) l.push([p.u - 0.2, 'aire', { largo: 0.5 }], [p.u + 0.1, 'madera', { tono: 180, fuerza: 0.6 }]);
  const [a, b, d, e] = PASOS.map((p) => p.u);
  l.push([a + 0.9, 'barrido'], [a + 1.6, 'huincha', { largo: 0.4 }], [a + 3.4, 'tic'], [b + 1.4, 'tic', { tono: 2300 }], [b + 1.6, 'aire', { largo: 0.9 }], [b + 3.5, 'madera', { tono: 210, fuerza: 0.6 }], [b + 4, 'tic'], [b + 4.4, 'tic', { tono: 2200 }]);
  for (let k = 1; k <= 4; k++) l.push([d + 1.75 + k * 0.4, 'madera', { tono: 120 + k * 18, fuerza: 0.7 }]);
  l.push([d + 3.7, 'cajon'], [d + 4.3, 'cajon'], [d + 7, 'cajon']);
  for (let k = 1; k <= 5; k++) l.push([e + 1.25 + k * 0.22, 'madera', { tono: 200 + k * 22, fuerza: 0.5 }]);
  for (let k = 0; k < 12; k += 2) l.push([e + 3 + k * 0.16, 'tic', { tono: 1300 + k * 80 }]);
  l.push([RESUMEN - 0.4, 'aire', { largo: 0.7 }], [RESUMEN + 1.3, 'toque'], [RESUMEN + 1.8, 'toque'], [RESUMEN + 2.3, 'toque'], [RESUMEN + 2.6, 'campana', { tono: 1568 }]);
  l.push([FINAL - 0.5, 'aire', { largo: 0.7 }], [FINAL, 'impacto', { fuerza: 0.9 }], [FINAL + 1, 'campana', { tono: 1760 }]);
  return l;
}

export const video: Video = {
  pulsos: 53,
  cola: 8,
  golpes: golpes(),
  transpone: 2,
  dibujo: [0, null, 1, 2, null, 3, null, 1, 0, 2, null, 3, null, 1, 2, null],
  portada: 3.4,
  async preparar() {
    await bajarManilla('barra-tubular');
    plato = new Plato(H, 1.9);
    plato.exposicion = 1.08;
    armar();
  },
  dibujar,
};
