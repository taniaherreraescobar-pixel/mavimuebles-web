/** "¿Te duele la espalda al cocinar?": las tres medidas que hacen cómoda una cocina, con una persona de referencia. */
import { BoxGeometry, CapsuleGeometry, Color, Group, type Mesh, SphereGeometry, Vector3 } from 'three';
import { materialMelamina } from '../../src/components/disenador/materiales';
import { bajarManilla } from '../../src/components/disenador/visor/manillas';
import type { Toma } from '../video/estudio';
import { limitar, llegar, mezclar, resorte, suave, tramo, type Golpe } from '../video/guion';
import { type Colores, Mueble } from '../video/mueble';
import { fuente, tablas } from '../video/utileria';
import type { Video } from './indice';
import { c, CELESTE, escala, Pagina, type Proyecta } from './pagina';
import { aereos, bajos, cubierta, entre, malla, mate, olla, Plato, v } from './taller3d';

const [Y, H] = [560, 1140];
const P = [6, 16, 25];
const RESUMEN = 35;
const FINAL = 42;

/** Todo en metros. */
const CUBIERTA = { baja: 0.76, buena: 0.9 };
const AEREO = { bajo: 1.36, bueno: 1.5 };
const PASILLO = { chico: 0.62, bueno: 1.0 };

const COLORES: Colores = { color: 'carvalo', cuerpo: 'carvalo', aereos: 'blanco', cubierta: { linea: 'cuarzo', diseno: 'carrara' }, tirador: { modelo: 'barra-tubular', acabado: 'negro-mate' } };

let plato: Plato;
let cuarto: Group;
let base: Mueble;
let arriba: Mueble;
let frente: Mueble;
let persona: Persona;
const sobre = new Group();
const isla = new Group();

/** Una persona sin rasgos, de 1,65 m, que se puede inclinar. Mira hacia el muro (−z). */
class Persona {
  readonly grupo = new Group();
  private readonly cuerpo = mate('#3d434c', 0.7);
  private readonly cabeza: Mesh;
  private readonly torso: Mesh;
  private readonly brazos: { alto: Mesh; bajo: Mesh; lado: number }[] = [];
  private readonly piernas: { alta: Mesh; baja: Mesh; lado: number }[] = [];
  /** Dónde quedó el codo, para medir. */
  readonly codo = new Vector3();

  constructor() {
    const hueso = (r: number, largo: number) => {
      const m = malla(new CapsuleGeometry(r, largo, 10, 28), this.cuerpo);
      this.grupo.add(m);
      return m;
    };
    this.cabeza = malla(new SphereGeometry(0.108, 40, 28), this.cuerpo);
    this.cabeza.scale.set(0.9, 1.12, 1);
    this.grupo.add(this.cabeza);
    this.torso = hueso(0.125, 0.36);
    this.torso.scale.x = 1.3;
    for (const lado of [-1, 1]) {
      this.brazos.push({ alto: hueso(0.046, 0.25), bajo: hueso(0.038, 0.24), lado });
      this.piernas.push({ alta: hueso(0.074, 0.34), baja: hueso(0.056, 0.36), lado });
    }
  }

  private static unir(m: Mesh, a: Vector3, b: Vector3) {
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize());
  }

  /** `inclina` en radianes; `manos` es la altura donde trabajan; `paso` mueve las piernas al caminar. */
  posar(z: number, inclina: number, manos: number, corte = 0, paso = 0, x = 0, giro = 0) {
    const cadera = v(0, 0.86, 0);
    const en = (y: number, z0 = 0) => v(0, cadera.y + y * Math.cos(inclina) + z0 * Math.sin(inclina), -y * Math.sin(inclina) + z0 * Math.cos(inclina));
    Persona.unir(this.torso, en(0.02), en(0.52));
    const cuello = en(0.68);
    cuello.z -= 0.03 + inclina * 0.12;
    cuello.y -= inclina * 0.05;
    this.cabeza.position.copy(cuello);
    this.cabeza.rotation.x = -inclina * 1.2;
    for (const b of this.brazos) {
      const hombro = en(0.49).add(v(b.lado * 0.2, 0, 0));
      const codo = hombro.clone().add(v(b.lado * 0.03, -0.31, 0.02 - inclina * 0.1));
      const mano = v(b.lado * 0.1, manos + (b.lado > 0 ? corte : 0), codo.z - 0.27);
      Persona.unir(b.alto, hombro, codo);
      // El antebrazo mide siempre lo mismo.
      const dir = mano.sub(codo).normalize().multiplyScalar(0.3);
      Persona.unir(b.bajo, codo, codo.clone().add(dir));
      if (b.lado < 0) this.codo.copy(codo).add(v(x, 0, z));
    }
    for (const q of this.piernas) {
      const a = Math.sin(paso) * q.lado * 0.4;
      const ini = v(q.lado * 0.1, 0.84, 0);
      const rodilla = ini.clone().add(v(0, -0.4 * Math.cos(a), -0.4 * Math.sin(a)));
      const pie = rodilla.clone().add(v(0, -0.38, Math.max(0, -Math.sin(a)) * 0.02 + Math.abs(a) * 0.1));
      Persona.unir(q.alta, ini, rodilla);
      Persona.unir(q.baja, rodilla, pie);
    }
    this.grupo.position.set(x, 0, z);
    this.grupo.rotation.y = giro;
  }
}

function armar() {
  cuarto = plato.escena('#cfd6dc', '#d3dae0');
  // El muro cortado, como en un plano.
  cuarto.add(malla(new BoxGeometry(12, 3.4, 0.12), mate('#7d858e', 0.95), 0, 1.7, -0.062));
  base = new Mueble([...bajos('bajo-a', 0, [{ w: 60 }, { w: 60, frente: 'cajones' }, { w: 80 }]), cubierta(1, 0, 200)], COLORES);
  arriba = new Mueble(aereos('a', 0, [60, 60, 80]), COLORES);
  frente = new Mueble([...bajos('bajo-c', 0, [{ w: 80 }, { w: 60, frente: 'cajones' }, { w: 60 }]), cubierta(1, 0, 200)], COLORES);
  frente.grupo.rotation.y = Math.PI;
  isla.add(frente.grupo);
  const t = tablas(materialMelamina('nogal-biloba'));
  t.position.set(0.75, 0, 0.05);
  const o = olla(CELESTE, 0.11, 0.12);
  o.position.set(-0.62, 0, 0.3);
  const f = fuente();
  f.position.set(0.62, 0, 0.3);
  sobre.add(t, o, f);
  persona = new Persona();
  cuarto.add(base.grupo, arriba.grupo, isla, sobre, persona.grupo);
}

const TRES: Toma = { pos: v(-3.5, 1.75, 4.1), mira: v(-0.1, 1.04, 0.45), fov: 28 };
const TRES2: Toma = { pos: v(-3.9, 1.65, 3.6), mira: v(-0.1, 1.04, 0.45), fov: 28 };
const LADO1: Toma = { pos: v(-10, 1.0, 0.72), mira: v(0, 0.9, 0.7), fov: 12.4 };
const LADO2: Toma = { pos: v(-10, 1.35, 0.72), mira: v(0, 1.33, 0.72), fov: 11 };
const LADO3: Toma = { pos: v(-10, 1.2, 1.12), mira: v(0, 0.94, 1.12), fov: 13.8 };

function camara(u: number): Toma {
  if (u < P[1] - 0.4) return entre(entre(TRES, TRES2, suave(tramo(u, 0, 5))), LADO1, suave(tramo(u, P[0] - 1, P[0] + 1.2)));
  if (u < P[2] - 0.4) return entre(LADO1, LADO2, suave(tramo(u, P[1] - 0.4, P[1] + 1.2)));
  return entre(LADO2, LADO3, suave(tramo(u, P[2] - 0.4, P[2] + 1.2)));
}

/** Cuánto mide cada cosa en el instante u. */
const estado = (u: number) => {
  const alto = mezclar(CUBIERTA.baja, CUBIERTA.buena, resorte(u - P[0] - 3.4, 0.45, 0.8));
  const aereo = mezclar(AEREO.bajo, AEREO.bueno, resorte(u - P[1] - 3, 0.45, 0.8));
  const llega = llegar(tramo(u, P[2] - 0.3, P[2] + 1.2));
  const pasillo = mezclar(PASILLO.chico, PASILLO.bueno, resorte(u - P[2] - 4.6, 0.4, 0.85)) + (1 - llega) * 1.6;
  return { alto, aereo, pasillo };
};

function poner(u: number): Toma {
  const { alto, aereo, pasillo } = estado(u);
  // El mueble se hunde en el piso para mostrarlo más bajo.
  base.grupo.position.y = alto - 0.9;
  sobre.position.y = alto;
  arriba.grupo.position.y = aereo - 1.5;
  isla.visible = u > P[2] - 0.4;
  isla.position.z = 0.6 + pasillo + 0.6;
  const abre = resorte(u - P[2] - 1.8, 0.4, 0.86);
  base.posar({ abierto: (id) => (id === 'bajo-a2-cajon-2' ? abre * 0.92 : 0) });
  arriba.posar({ abierto: () => 0 });
  frente.posar({ abierto: () => 0 });

  const bien = resorte(u - P[0] - 3.4, 0.45, 0.8);
  // Con el aéreo muy abajo, se agacha para mirar debajo.
  const mira = suave(tramo(u, P[1] + 0.8, P[1] + 1.6)) * (1 - suave(tramo(u, P[1] + 3, P[1] + 3.8)));
  const inclina = Math.max(0.52 * (1 - bien), 0.34 * mira) + 0.03;
  const corta = (u < P[1] ? 1 : 0) * Math.max(0, Math.sin(u * Math.PI * 2)) * 0.045;
  // En la tercera medida camina por detrás del cajón abierto: pasa solo si hay espacio.
  const atras = suave(tramo(u, P[2] + 1, P[2] + 2));
  const cruza = suave(tramo(u, P[2] + 5.4, P[2] + 8.6));
  const x = mezclar(mezclar(0, 0.78, atras), -0.95, cruza);
  const z = mezclar(0.86, 0.6 + pasillo - 0.27, suave(tramo(u, P[2] + 4.4, P[2] + 5.4)));
  const anda = cruza > 0 && cruza < 1 ? cruza * Math.PI * 5 : 0;
  persona.posar(z, inclina, alto + 0.07, corta, anda, x, (Math.PI / 2) * suave(tramo(u, P[2] + 4.7, P[2] + 5.5)));
  return camara(u);
}

class PaginaMedidas extends Pagina {
  /** Una línea de referencia punteada, horizontal. */
  guia(a: [number, number], x: number, k: number, sale: number) {
    if (k <= 0 || sale >= 1) return;
    c.save();
    c.globalAlpha = 1 - sale;
    c.strokeStyle = CELESTE;
    c.lineWidth = 6;
    c.setLineDash([16, 12]);
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(mezclar(a[0], x, k), a[1]);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.arc(a[0], a[1], 13, 0, 7);
    c.fillStyle = CELESTE;
    c.fill();
    c.restore();
  }

  /** Las ondas de dolor en la espalda. */
  dolor(q: [number, number], u: number, k: number) {
    if (k <= 0) return;
    c.save();
    for (let i = 0; i < 3; i++) {
      const f = (u * 0.9 + i / 3) % 1;
      c.globalAlpha = k * (1 - f) * 0.95;
      c.strokeStyle = CELESTE;
      c.lineWidth = 12 * (1 - f) + 3;
      c.beginPath();
      c.arc(q[0], q[1], 18 + f * 96, 0, 7);
      c.stroke();
    }
    c.globalAlpha = k;
    c.fillStyle = CELESTE;
    c.beginPath();
    c.arc(q[0], q[1], 17, 0, 7);
    c.fill();
    c.restore();
  }

  /** Etiqueta de "así no / así sí" en la esquina del panel. */
  veredicto(bien: boolean, texto: string, k: number, sale: number) {
    if (k <= 0 || sale >= 1) return;
    const e = llegar(tramo(k, 0, 0.6));
    c.save();
    c.globalAlpha = limitar(e * 1.5) * (1 - sale);
    c.translate(0, 30 * (1 - e));
    this.fuente(800, 46, 'Montserrat');
    const w = c.measureText(texto).width;
    c.fillStyle = bien ? CELESTE : '#ffffff';
    c.shadowColor = 'rgba(20,24,30,0.22)';
    c.shadowBlur = 24 * escala;
    c.shadowOffsetY = 6 * escala;
    c.beginPath();
    c.roundRect(1008 - w - 64, Y + 36, w + 64, 92, 12);
    c.fill();
    c.shadowColor = 'transparent';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    this.escribir(texto, 1008 - w - 32, Y + 84, 800, 46, 'Montserrat', '#0b0c0e');
    c.restore();
  }
}
const pag = new PaginaMedidas();

const cm = (m: number) => `${Math.round(m * 100)} cm`;

function medir(u: number, p: Proyecta) {
  if (u < P[0] + 3.4) pag.dolor(p(v(0, 1.06, 0.92)), u, 1 - suave(tramo(u, P[0] + 2.4, P[0] + 3.4)));
  const { alto, aereo, pasillo } = estado(u);
  const X = -1; // el costado que mira a la cámara
  if (u > P[0] && u < P[1]) {
    const sale = suave(tramo(u, P[1] - 1, P[1] - 0.5));
    const k = llegar(tramo(u, P[0] + 1.2, P[0] + 2));
    pag.medida(p(v(X, 0, 0.3)), p(v(X, alto, 0.3)), k, cm(alto), sale);
    const c1 = p(persona.codo.clone().setX(X));
    const k2 = llegar(tramo(u, P[0] + 5, P[0] + 5.8));
    pag.guia(c1, p(v(X, 0, 0.12))[0], k2, sale);
    const arribaEn = p(v(X, alto, 0.42));
    pag.medida([arribaEn[0], arribaEn[1]], [arribaEn[0], c1[1]], llegar(tramo(u, P[0] + 5.7, P[0] + 6.4)), '', sale);
    pag.senal([arribaEn[0], (arribaEn[1] + c1[1]) / 2], 300, Y + 330, '10 a 15 cm', tramo(u, P[0] + 6, P[0] + 6.8), sale, true);
    pag.veredicto(false, 'MUY BAJA', u - P[0] - 1.6, suave(tramo(u, P[0] + 3, P[0] + 3.4)));
    pag.veredicto(true, 'A TU ALTURA', u - P[0] - 4.2, sale);
  }
  if (u > P[1] && u < P[2]) {
    const sale = suave(tramo(u, P[2] - 1, P[2] - 0.5));
    pag.medida(p(v(X, alto, 0.44)), p(v(X, aereo, 0.44)), llegar(tramo(u, P[1] + 1, P[1] + 1.8)), cm(aereo - alto), sale);
    pag.veredicto(false, 'TE AGACHAS', u - P[1] - 1.4, suave(tramo(u, P[1] + 2.7, P[1] + 3.1)));
    pag.veredicto(true, 'VES TODO', u - P[1] - 3.8, sale);
  }
  if (u > P[2]) {
    const sale = suave(tramo(u, RESUMEN - 0.9, RESUMEN - 0.5));
    pag.medida(p(v(X, 0.12, 0.6)), p(v(X, 0.12, 0.6 + pasillo)), llegar(tramo(u, P[2] + 1.2, P[2] + 2)), cm(pasillo), sale);
    pag.veredicto(false, 'NO PASAS', u - P[2] - 2.6, suave(tramo(u, P[2] + 4.2, P[2] + 4.6)));
    pag.veredicto(true, 'PASAS BIEN', u - P[2] - 5.6, sale);
  }
}

function dibujar(u: number) {
  pag.limpiar();
  if (u < RESUMEN + 0.4) {
    const s = 1 - suave(tramo(u, RESUMEN - 0.4, RESUMEN + 0.3));
    const p = plato.filmar(cuarto, u, Y, poner, { foco: v(0, 1, 0.8), alcance: 2.6, alfa: s });
    medir(u, p);
    pag.aviso(Y + H - 44, s);
  }
  pag.membrete(1 - tramo(u, FINAL - 0.8, FINAL - 0.4));
  pag.gancho(u, -1.4, P[0] - 0.6, '¿TE DUELE LA ESPALDA|*AL COCINAR?', 'Revisa estas 3 medidas de tu cocina.', 236);
  pag.avance(u, [[P[0], P[1]], [P[1], P[2]], [P[2], RESUMEN]], RESUMEN);
  pag.punto(u, P[0] + 0.1, P[1] - 0.5, 1, 'LA CUBIERTA', 'De *10 a 15 cm más abajo* que tu codo.|La medida más usada es 90 cm.');
  pag.punto(u, P[1] + 0.1, P[2] - 0.5, 2, 'LOS AÉREOS', 'A unos *60 cm de la cubierta*:|ves lo que haces y alcanzas la repisa.');
  pag.punto(u, P[2] + 0.1, RESUMEN - 0.5, 3, 'EL PASILLO', 'De *90 a 110 cm*: abres un cajón|y todavía se puede pasar.');
  if (u > RESUMEN - 0.2 && u < FINAL) {
    const hasta = FINAL - 0.7;
    pag.gancho(u, RESUMEN + 0.1, hasta, 'MIDE TU COCINA|*Y COMPARA:', undefined, 330);
    pag.lista(u, RESUMEN + 0.8, hasta, ['Cubierta: 90 cm del piso', 'Aéreos: 60 cm más arriba', 'Pasillo: 90 a 110 cm'], 730, 0.7, 150);
    pag.guardar(u, RESUMEN + 3.2, hasta, 'Guárdalo para cuando midas', 1240);
  }
  pag.final(u, FINAL, 'LA HACEMOS|*A TU ALTURA', 'Cotiza por WhatsApp');
}

function golpes(): Golpe[] {
  const l: Golpe[] = [[0, 'impacto', { fuerza: 0.6 }]];
  for (let i = 0; i < 4; i++) l.push([0.75 + i, 'madera', { tono: 420, fuerza: 0.35 }]);
  for (const p of P) l.push([p - 0.4, 'aire', { largo: 0.7 }], [p + 0.1, 'madera', { tono: 180, fuerza: 0.6 }], [p + 1.1, 'huincha', { largo: 0.4 }]);
  l.push([P[0] + 1.6, 'madera', { tono: 105, fuerza: 0.7 }], [P[0] + 3.4, 'aire', { largo: 0.5 }], [P[0] + 4.2, 'campana', { tono: 1568 }], [P[0] + 6, 'tic']);
  l.push([P[1] + 1.4, 'madera', { tono: 105, fuerza: 0.7 }], [P[1] + 3, 'aire', { largo: 0.5 }], [P[1] + 3.8, 'campana', { tono: 1568 }]);
  l.push([P[2] + 1.8, 'cajon'], [P[2] + 2.6, 'madera', { tono: 105, fuerza: 0.7 }], [P[2] + 4.6, 'aire', { largo: 0.6 }], [P[2] + 5.6, 'campana', { tono: 1568 }]);
  for (let i = 0; i < 3; i++) l.push([RESUMEN + 0.9 + i * 0.7, 'toque']);
  l.push([RESUMEN + 3.2, 'campana', { tono: 1318 }], [FINAL - 0.5, 'aire', { largo: 0.7 }], [FINAL, 'impacto', { fuerza: 0.9 }], [FINAL + 1, 'campana', { tono: 1760 }]);
  return l;
}

export const video: Video = {
  pulsos: 50,
  cola: 8,
  golpes: golpes(),
  transpone: 5,
  dibujo: [0, 2, null, 1, null, 3, 2, null, 0, null, 1, 3, null, 2, null, null],
  portada: 3,
  async preparar() {
    await bajarManilla('barra-tubular');
    plato = new Plato(H, 1.2);
    plato.exposicion = 1.02;
    plato.estudio.escena.background = new Color('#dde3e8');
    armar();
  },
  dibujar,
};
