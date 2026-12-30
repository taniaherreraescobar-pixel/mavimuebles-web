/**
 * La serie "Mismo tamaño, otro precio. ¿Adivinas por qué?": dos cocinas iguales por fuera, sobre platos que giran.
 * Cada capítulo es de otro tamaño y tiene otra respuesta. Deja lugar para una voz encima: poco texto y tiempos parejos.
 */
import { BoxGeometry, CanvasTexture, CylinderGeometry, Euler, Group, MeshStandardMaterial, SRGBColorSpace, Vector3 } from 'three';
import { materialMelamina } from '../../src/components/disenador/materiales';
import { bajarManilla } from '../../src/components/disenador/visor/manillas';
import type { Cubierta } from '../../src/lib/materiales';
import type { Pieza } from '../video/antes/pieza';
import type { Toma } from '../video/estudio';
import { limitar, llegar, mezclar, partir, resorte, suave, tramo, type Golpe } from '../video/guion';
import { type Colores, Mueble, type Parte } from '../video/mueble';
import { dado, florero, fuente, tablas } from '../video/utileria';
import type { Video } from './indice';
import { ALTO, ANCHO, BLANCO, c, CELESTE, escala, GRAFITO, NEGRO, Pagina, type Proyecta } from './pagina';
import { cajonPorPiezas, cubiertaCortada, CUARZO, muebleConRepisa, POSTFORMADA, sobreRepisa } from './muestras';
import { aereos, bajos, cubierta, entre, malla, mate, type Modulo, Plato, v } from './taller3d';

// Los momentos, en pulsos de medio segundo. Son los mismos en todos los capítulos, para que la voz calce.
const T = { quiz: 8, cuenta: 13, abre: 19, detalle: 31, elige: 44, final: 57, largo: 67 };
const H = 600;
const [YA, YB] = [505, 1105];

type Capitulo = {
  metros: string;
  respuesta: string;
  opciones: [string, string, string];
  /** Cuál de las tres opciones es. */
  correcta: number;
  abre: [string, string, string, string];
  detalle: [string, string, string, string];
  conviene: [string, string];
  /** Aclaración durante la muestra, si hace falta. */
  nota?: string;
  transpone: number;
  /** Los sonidos propios de este capítulo. */
  golpes: Golpe[];
};

// La escena -----------------------------------------------------------------------------
let plato: Plato;
const COLORES: Colores = { color: 'gris-grafito', cuerpo: 'blanco', aereos: 'blanco', cubierta: CUARZO, tirador: { modelo: 'barra-tubular', acabado: 'negro-mate' } };

/** El reverso del muro lleva la pregunta: se ve cuando la cocina da la vuelta. */
function materialPregunta(w: number, h: number) {
  const t = document.createElement('canvas');
  t.width = Math.round(w * 300);
  t.height = Math.round(h * 300);
  const x = t.getContext('2d')!;
  x.fillStyle = CELESTE;
  x.fillRect(0, 0, t.width, t.height);
  x.fillStyle = NEGRO;
  x.font = '800 620px Montserrat';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('?', t.width / 2, t.height / 2 + 30);
  const mapa = new CanvasTexture(t);
  mapa.colorSpace = SRGBColorSpace;
  mapa.anisotropy = 8;
  return new MeshStandardMaterial({ map: mapa, roughness: 0.9 });
}

/** Un plato giratorio con borde celeste; su cara de arriba queda en y = 0. */
function platoGiratorio(r: number, color = '#dfe5e9') {
  const g = new Group();
  g.add(malla(new CylinderGeometry(r, r, 0.07, 96), mate(color, 0.6), 0, -0.035, 0));
  g.add(malla(new CylinderGeometry(r * 0.995, r * 0.995, 0.035, 96), mate(CELESTE, 0.6), 0, -0.088, 0));
  return g;
}

/** El plato alcanza a la cocina de `w` metros con las esquinas adentro. */
const radio = (w: number) => Math.hypot(w / 2 + 0.12, 0.42) + 0.08;

type Cocina = { g: Group; giro: Group; m: Mueble; w: number; piezas: Pieza[]; encima: { o: Group; y: number }[] };
function armarCocina(modulos: Modulo[], despues: Modulo[], anchosAereos: number[], aereosDespues: number[], cual: Cubierta, interior = 'blanco'): Cocina {
  const g = plato.escena('#ffffff', '#ffffff', false);
  g.clear();
  const suma = (l: number[]) => l.reduce((a, b) => a + b, 0);
  const izq = suma(modulos.map((m) => m.w));
  const der = suma(despues.map((m) => m.w));
  const w = izq + 60 + der;
  const piezas = [
    ...bajos('bajo-a', 0, modulos),
    ...(der ? bajos('bajo-b', izq + 60, despues) : []),
    ...aereos('a', 0, anchosAereos),
    ...(der ? aereos('b', izq + 60, aereosDespues) : []),
    cubierta(1, 0, izq),
    ...(der ? [cubierta(2, izq + 60, der)] : []),
  ];
  const m = new Mueble(piezas, { ...COLORES, cubierta: cual, cuerpo: interior }, [{ tipo: 'cocina', x: izq, y: 0, z: 0, w: 60, h: 90, d: 60 }]);
  const giro = new Group();
  const cuerpo = new Group();
  cuerpo.position.z = -0.3;
  const [mw, mh] = [w / 100 + 0.16, 2.36];
  // Más oscuro que el fondo: recorta los muebles blancos.
  const liso = mate('#d3dbe0', 0.95);
  cuerpo.add(malla(new BoxGeometry(mw, mh, 0.06), [liso, liso, liso, liso, liso, materialPregunta(mw, mh)], 0, mh / 2, -0.032), m.grupo);
  const encima: Cocina['encima'] = [];
  const poner = (o: Group, x: number, z: number) => {
    o.position.set(m.X(x), 0.9, m.Z(z));
    cuerpo.add(o);
    encima.push({ o, y: 0.9 });
  };
  poner(florero(4, 0.9), 16, 42);
  poner(tablas(materialMelamina('nogal-biloba')), izq - 24, 55);
  if (der) poner(fuente(), izq + 60 + der / 2, 32);
  giro.add(platoGiratorio(radio(w / 100)), cuerpo);
  g.add(giro);
  return { g, giro, m, w: w / 100, piezas, encima };
}

// El movimiento -------------------------------------------------------------------------
/** Para dónde mira la cocina. `hacia` es el ángulo que muestra bien la respuesta. */
function angulo(u: number, hacia: number, hasta: number) {
  let a = mezclar(-0.95, 0.34, llegar(tramo(u, 0, 3.6)));
  a = mezclar(a, -0.38, suave(tramo(u, 4.2, 8.4)));
  a = mezclar(a, 0.2, suave(tramo(u, 8.4, T.cuenta)));
  a += Math.PI * 2 * suave(tramo(u, T.cuenta + 0.2, T.abre - 0.1));
  if (u >= T.abre - 0.1) a -= Math.PI * 2;
  a = mezclar(a, hacia, suave(tramo(u, T.abre, T.abre + 1.6)));
  a = mezclar(a, hasta, suave(tramo(u, T.abre + 3, T.detalle + 0.5)));
  a = mezclar(a, 0.42 * Math.sin((u - T.elige) * 0.42) + 0.1, suave(tramo(u, T.elige - 1, T.elige + 1)));
  return a + 0.03 * Math.sin(u * 0.9);
}

/** De dónde vienen las piezas al armarse, y a dónde se van al separarse. */
const azares = new Map<string, Euler>();
function vuelo() {
  const medio = new Vector3(0, 1.05, 0.3);
  return (p: Parte) => {
    if (!azares.has(p.id)) {
      const r = dado(p.id.length * 31 + p.id.charCodeAt(p.id.length - 1) * 7 + p.id.charCodeAt(6));
      azares.set(p.id, new Euler((r() - 0.5) * 0.7, (r() - 0.5) * 0.9, (r() - 0.5) * 0.4));
    }
    const d = p.centro.clone().sub(medio);
    d.set(d.x * 0.55, d.y * 0.42, d.z * 1.1);
    if (p.tipo === 'puerta' || p.tipo === 'cajon') d.z += 0.75;
    else if (p.tipo === 'equipo') d.z += 0.25;
    else if (p.tipo === 'cubierta') d.y += 0.3;
    return { desde: d, giro: azares.get(p.id)! };
  };
}

/** El despiece de la respuesta: ordenado, cada pieza derecha y hacia su lado. */
const RECTO = new Euler(0, 0, 0);
const SUBE = 0.3;
function despiece(p: Parte) {
  const d = v(p.centro.x * 0.3, (p.centro.y - 1.1) * 0.16, (p.centro.z - 0.3) * 0.9);
  if (p.tipo === 'puerta' || p.tipo === 'cajon' || p.tipo === 'zocalo') d.z += 0.55;
  else if (p.tipo === 'cubierta' || p.id === 'lavaplatos') d.y += 0.3;
  return { desde: d.multiplyScalar(1.25), giro: RECTO };
}

const OJO = v(0, 2.25, 8.4);
const FOV = 20.4;
const GRADO = Math.PI / 180;
/** La cocina entera, con el borde del plato siempre dentro del panel. */
function entera(w: number, corre: number): Toma {
  const abajo = Math.atan((OJO.y + 0.11) / (OJO.z - radio(w))) / GRADO + 0.65;
  const fov = Math.max(FOV, abajo + 1.2);
  return { pos: OJO, mira: v(-0.62 * corre, OJO.y - OJO.z * Math.tan((abajo - fov / 2) * GRADO), 0), fov: fov * (1 + 0.05 * corre) };
}

type Escena = {
  /** Cómo está cada cocina en el instante u: qué se abre y qué se separa. */
  abierto?: (u: number, i: number, id: string) => number;
  separado?: (u: number) => number;
  levanta?: (u: number) => number;
  hacia: number;
  hasta: number;
  /** A dónde se acerca la cámara al mostrar la respuesta, en metros de la cocina, y cuánto. */
  cerca: Vector3;
  zoom: number;
  /** Altura de la cámara al mostrar la respuesta. */
  alto?: number;
  detalle: (i: number, u: number, y: number) => void;
};

const cocinas: Cocina[] = [];
function filmarCocina(i: number, u: number, y: number, e: Escena): Proyecta {
  const k = cocinas[i];
  const { m, giro } = k;
  return plato.filmar(k.g, u, y, (s) => {
    const sep = e.separado?.(s) ?? 0;
    const sube = e.levanta?.(s) ?? 0;
    const arma = (p: Parte, j: number) => llegar(tramo(s, -1.2 + (j % 9) * 0.1, 1.5 + (j % 9) * 0.1));
    const vuela = vuelo();
    const levanta = (p: Parte) => p.tipo === 'cubierta' || p.id === 'lavaplatos';
    m.posar({
      // Nunca llega a cero: en cero la pieza se esconde.
      armado: (p, j) => (s < 3 ? arma(p, j) : sube && levanta(p) ? 1 - sube * 0.8 : 1 - sep * 0.8),
      vuelo: (p) => (s >= 3 && sube && levanta(p) ? { desde: v(0, SUBE / 0.8, 0.15), giro: RECTO } : s >= 3 ? despiece(p) : vuela(p)),
      abierto: (id) => e.abierto?.(s, i, id) ?? 0,
    });
    const cae = llegar(tramo(s, 0.4, 2.2));
    for (const q of k.encima) {
      q.o.visible = sep < 0.02;
      q.o.position.y = q.y + (1 - cae) * 0.8 + sube * SUBE;
    }
    const a = angulo(s, e.hacia, e.hasta);
    giro.rotation.y = a;
    const z = suave(tramo(s, T.abre + 0.4, T.abre + 2.4)) * (1 - suave(tramo(s, T.elige - 1, T.elige - 0.6)));
    // El punto que interesa, ya girado.
    const q = e.cerca.clone().add(v(0, 0, -0.3)).applyAxisAngle(new Vector3(0, 1, 0), a);
    const corre = suave(tramo(s, T.elige - 0.5, T.elige + 0.9));
    return entre(entera(k.w, corre), { pos: v(q.x * 0.6, e.alto ?? 2.35, 8), mira: q, fov: FOV * e.zoom }, z);
  }, { foco: v(0, 0.95, 0), alcance: k.w / 2 + 1.1, vineta: 0 });
}

// La página ------------------------------------------------------------------------------
class PaginaAdivina extends Pagina {
  /** Las tres opciones; al acertar, la correcta se prende y las otras se apagan. */
  opciones(u: number, textos: string[], correcta: number) {
    const sale = partir(tramo(u, T.abre + 1.1, T.abre + 1.6));
    if (u < T.quiz || sale >= 1) return;
    const [w, h, y] = [300, 92, 452];
    textos.forEach((t, i) => {
      const k = resorte(u - T.quiz - 0.5 - i * 0.55, 1, 0.62);
      if (k <= 0.001) return;
      const lista = u >= T.abre;
      const bien = lista && i === correcta;
      const p = bien ? 1 + 0.12 * Math.sin(Math.PI * tramo(u, T.abre, T.abre + 0.8)) : 1;
      // Mientras corre el tiempo, el foco salta de una opción a otra.
      const foco = !lista && u > T.cuenta && Math.floor((u - T.cuenta) * 2) % 3 === i;
      c.save();
      c.globalAlpha = (1 - sale) * (lista && !bien ? 0.35 : 1) * limitar(k * 2);
      c.translate(72 + w / 2 + i * (w + 18), y);
      c.scale(k * p, k * p);
      c.fillStyle = bien ? CELESTE : BLANCO;
      c.strokeStyle = bien || foco ? CELESTE : '#d5dbe0';
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(-w / 2, -h / 2, w, h, 16);
      c.fill();
      c.stroke();
      this.fuente(700, 100, 'Montserrat');
      const tam = Math.min(37, (100 * (w - 40)) / c.measureText(t).width);
      this.fuente(700, tam, 'Montserrat');
      c.fillStyle = NEGRO;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(t, 0, 3);
      c.restore();
    });
  }

  /** El tamaño de este capítulo, siempre a la vista frente al logo. */
  tamano(metros: string, a: number) {
    if (a <= 0) return;
    c.save();
    c.globalAlpha = a;
    this.fuente(800, 34, 'Montserrat', 0.02);
    const w = c.measureText(`COCINA ${metros}`).width;
    c.strokeStyle = CELESTE;
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(1008 - w - 44, 128, w + 44, 64, 32);
    c.stroke();
    c.fillStyle = NEGRO;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillText(`COCINA ${metros}`, 1008 - w - 22, 162);
    c.restore();
  }

  /** La cuenta regresiva: 3, 2, 1. */
  reloj(u: number, x: number, y: number) {
    const dura = (T.abre - T.cuenta) / 3;
    const t = u - T.cuenta;
    const entra = resorte(t + 0.4, 1, 0.6);
    const sale = suave(tramo(u, T.abre - 0.1, T.abre + 0.4));
    if (t < -0.4 || sale >= 1) return;
    const n = Math.min(2, Math.max(0, Math.floor(t / dura)));
    const f = limitar(t / dura - n);
    c.save();
    c.globalAlpha = 1 - sale;
    c.translate(x, y);
    const e = entra * (1 + 0.6 * sale);
    c.scale(e, e);
    c.fillStyle = NEGRO;
    c.beginPath();
    c.arc(0, 0, 88, 0, 7);
    c.fill();
    c.strokeStyle = '#3d434c';
    c.lineWidth = 14;
    c.beginPath();
    c.arc(0, 0, 74, 0, 7);
    c.stroke();
    c.strokeStyle = CELESTE;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, 0, 74, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - limitar(t / (dura * 3))));
    c.stroke();
    const golpe = 1 + 0.35 * (1 - llegar(limitar(f * 3)));
    c.scale(golpe, golpe);
    this.fuente(800, 88, 'Montserrat');
    c.fillStyle = BLANCO;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(3 - n), 0, 5);
    c.restore();
  }

  /** "Elige A si…": una tarjeta al lado de la cocina. */
  tarjeta(y: number, letra: string, texto: string, k: number, sale: number, resalta: boolean) {
    if (k <= 0 || sale >= 1) return;
    const e = llegar(tramo(k, 0, 0.9));
    const filas = texto.split('|');
    this.fuente(500, 41, 'Inter');
    const w = Math.max(380, ...filas.map((t) => c.measureText(t).width + 60));
    const [x, h] = [72, 96 + filas.length * 54 + 30];
    c.save();
    c.globalAlpha = limitar(e * 1.4) * (1 - sale);
    c.translate(-60 * (1 - e), 0);
    c.fillStyle = resalta ? CELESTE : BLANCO;
    c.shadowColor = 'rgba(20,24,30,0.16)';
    c.shadowBlur = 28 * escala;
    c.shadowOffsetY = 8 * escala;
    c.beginPath();
    c.roundRect(x, y - h / 2, w, h, 18);
    c.fill();
    c.shadowColor = 'transparent';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    this.fuente(800, 46, 'Montserrat');
    c.fillStyle = NEGRO;
    c.fillText(`ELIGE ${letra} SI`, x + 30, y - h / 2 + 58);
    filas.forEach((t, i) => {
      this.fuente(500, 41, 'Inter');
      c.fillStyle = resalta ? NEGRO : GRAFITO;
      c.fillText(t, x + 30, y - h / 2 + 122 + i * 54);
    });
    c.restore();
  }
}
const pagina = new PaginaAdivina();

function capitulo(cap: Capitulo, armar: () => Escena): Video {
  let e: Escena;
  const dibujar = (u: number) => {
    pagina.limpiar(BLANCO);
    if (u < T.final + 0.5) {
      // Entre la cocina y la muestra, los paneles se deslizan: una sale y la otra entra.
      const pasa = suave(tramo(u, T.detalle - 0.6, T.detalle + 0.4)) - suave(tramo(u, T.elige - 1, T.elige));
      [YA, YB].forEach((y, i) => {
        let p: Proyecta | null = null;
        const lado = i ? 1 : -1;
        const dibujo = (corre: number, f: () => void) => {
          if (Math.abs(corre) >= 1) return;
          c.save();
          c.beginPath();
          // Una franja blanca separa los dos paneles cuando la cámara se acerca.
          c.rect(0, y, ANCHO, i ? H : H - 14);
          c.clip();
          c.translate(corre * ANCHO * lado, 0);
          f();
          c.restore();
        };
        dibujo(-pasa, () => { p = filmarCocina(i, u, y, e); });
        dibujo(1 - pasa, () => e.detalle(i, u, y));
        // El tamaño: igual en las dos.
        if (p && u < T.cuenta) {
          const w = cocinas[i].w / 2;
          const giro = (x: number) => (p as Proyecta)(v(x, -0.02, 0.42).applyAxisAngle(new Vector3(0, 1, 0), cocinas[i].giro.rotation.y));
          pagina.medida(giro(-w), giro(w), llegar(tramo(u, 2.2 + i * 0.4, 3.2 + i * 0.4)), cap.metros, suave(tramo(u, T.cuenta - 0.9, T.cuenta - 0.3)), 40);
        }
      });
      [YA, YB].forEach((y, i) => {
        const letra = i ? 'B' : 'A';
        const tramos: [number, number, string][] = [
          [0.6 + i * 0.5, T.abre - 0.2, i ? '$$$' : '$'],
          [T.abre + 1.6, T.detalle - 0.6, cap.abre[2 + i]],
          [T.detalle + 1.2, T.elige - 1, cap.detalle[2 + i]],
        ];
        const cual = tramos.find(([a, b]) => u >= a && u <= b);
        pagina.letra(112, y + 60, letra, cual ? cual[2] : '', cual ? Math.max(0.25, tramo(u, cual[0], cual[0] + 0.8)) : 1, i === 1, '#e6ebef');
      });
      pagina.tarjeta(YA + 330, 'A', cap.conviene[0], u - T.elige - 0.6, suave(tramo(u, T.final - 0.9, T.final - 0.5)), false);
      pagina.tarjeta(YB + 330, 'B', cap.conviene[1], u - T.elige - 6, suave(tramo(u, T.final - 0.9, T.final - 0.5)), true);
      pagina.reloj(u, 928, YB - 6);
      pagina.aviso(1672);
      if (cap.nota) pagina.aviso(YA + H - 34, suave(tramo(u, T.detalle + 2.6, T.detalle + 3.2)) * (1 - tramo(u, T.elige - 1.2, T.elige - 0.9)), cap.nota);
    }
    pagina.membrete(1 - tramo(u, T.final - 0.8, T.final - 0.4));
    pagina.tamano(cap.metros, 1 - tramo(u, T.final - 0.8, T.final - 0.4));
    pagina.gancho(u, -1.4, T.quiz - 0.5, 'MISMO TAMAÑO,|*OTRO PRECIO', undefined, 254);
    pagina.gancho(u, T.quiz, T.abre + 0.9, '¿ADIVINAS POR QUÉ?', undefined, 292);
    pagina.opciones(u, cap.opciones, cap.correcta);
    pagina.punto(u, T.abre + 1.5, T.detalle - 0.5, '✓', cap.respuesta, `${cap.abre[0]}|${cap.abre[1]}`, 226);
    pagina.punto(u, T.detalle + 0.2, T.elige - 0.6, '✓', cap.respuesta, `${cap.detalle[0]}|${cap.detalle[1]}`, 226);
    pagina.gancho(u, T.elige, T.final - 0.8, '¿CUÁL TE|*CONVIENE?', undefined, 254);
    pagina.final(u, T.final, '¿ELIGES A O B?|*COMENTA LA TUYA', 'Cotiza la tuya aquí');
  };

  const golpes: Golpe[] = [[0, 'aire', { largo: 0.6 }], [1.2, 'madera', { tono: 150, fuerza: 0.8 }], [1.6, 'impacto', { fuerza: 0.6 }], [2.2, 'huincha', { largo: 0.35 }], [2.6, 'huincha', { largo: 0.35 }]];
  for (let i = 0; i < 3; i++) golpes.push([T.quiz + 0.5 + i * 0.55, 'toque'], [T.cuenta + i * 2, 'madera', { tono: 330 - i * 40, fuerza: 0.9 }], [T.cuenta + 1 + i * 2, 'tic']);
  golpes.push([T.cuenta + 0.6, 'aire', { largo: 1.6 }], [T.abre, 'impacto', { fuerza: 0.8 }], [T.abre + 0.1, 'campana', { tono: 1568 }], [T.abre + 0.5, 'campana', { tono: 2093 }]);
  golpes.push([T.detalle - 0.5, 'barrido'], [T.detalle + 1.2, 'tic'], [T.elige - 0.9, 'barrido'], [T.elige + 0.7, 'toque'], [T.elige + 6.1, 'toque']);
  golpes.push(...cap.golpes, [T.final - 0.5, 'aire', { largo: 0.7 }], [T.final, 'impacto', { fuerza: 0.9 }], [T.final + 1, 'campana', { tono: 1760 }]);

  return {
    pulsos: T.largo,
    cola: T.largo - T.final,
    golpes,
    transpone: cap.transpone,
    dibujo: [0, null, 2, null, 1, null, 3, 1, 0, null, 2, 3, null, 1, null, 2],
    portada: 4.2,
    async preparar() {
      await bajarManilla('barra-tubular');
      plato = new Plato(H, 1.1);
      plato.exposicion = 1;
      // Las cocinas quedan sobre el blanco de la página: así los paneles no tienen bordes.
      plato.estudio.sobreBlanco();
      e = armar();
    },
    dibujar,
  };
}

/** Una muestra sobre su propio plato que gira. */
function exhibidor(r: number) {
  const g = plato.escena('#ffffff', '#ffffff', false);
  g.clear();
  const giro = new Group();
  giro.add(platoGiratorio(r, '#3a4048'));
  g.add(giro);
  return { g, giro };
}

// Los capítulos --------------------------------------------------------------------------
const chica = capitulo(
  {
    metros: '1,80 m',
    respuesta: 'LO DE ADENTRO',
    opciones: ['El color', 'La cubierta', 'Lo de adentro'],
    correcta: 2,
    abre: ['Por fuera son iguales.', '*Ábrelas y compara.*', '1 repisa', '3 cajones'],
    detalle: ['Una repisa es *una pieza*.', 'Cada cajón lleva *siete*, y aquí hay tres.', '1 pieza', '7 piezas × 3'],
    conviene: ['guardas ollas|grandes o cajas', 'quieres ver todo|sin agacharte'],
    transpone: 0,
    golpes: [[T.abre + 1, 'puerta'], [T.abre + 2.4, 'cajon'], [T.abre + 3, 'cajon'], [T.abre + 3.6, 'cajon'], [T.detalle + 1.7, 'madera', { tono: 260, fuerza: 0.7 }], [T.detalle + 1.9, 'aire', { largo: 0.6 }], [T.detalle + 12, 'madera', { tono: 200, fuerza: 0.7 }]],
  },
  () => {
    const hacer = (m: Modulo) => armarCocina([m, { w: 65, repisas: 1 }], [], [55, 65], [], CUARZO, 'carvalo');
    cocinas.push(hacer({ w: 55, repisas: 1 }), hacer({ w: 55, interiores: 3 }));
    const a = exhibidor(0.62);
    const tabla = malla(new BoxGeometry(0.514, 0.015, 0.5), materialMelamina('carvalo'));
    a.giro.add(tabla);
    const b = exhibidor(0.62);
    const cajon = cajonPorPiezas('carvalo');
    b.giro.add(cajon.g);
    const X = -0.9 + 0.275;
    return {
      hacia: 0.4,
      hasta: 0.12,
      cerca: v(X + 0.02, 0.58, 0.75),
      zoom: 0.52,
      abierto: (u, _i, id) => {
        const cierra = 1 - suave(tramo(u, T.detalle + 1, T.detalle + 2));
        const vuelve = u > T.elige - 2 ? 1 : 0;
        const k = Math.max(cierra, vuelve);
        if (/^bajo-a1-puerta/.test(id)) return resorte(u - T.abre - 1, 0.42, 0.86) * k;
        const n = Number(id.match(/^dentro1-cajon-(\d)/)?.[1] ?? 0);
        return n ? resorte(u - T.abre - 2.4 - (3 - n) * 0.6, 0.42, 0.86) * [0, 0.95, 0.66, 0.36][n] * k : 0;
      },
      detalle: (i, u, y) => {
        const { g, giro } = i ? b : a;
        plato.filmar(g, u, y, (s) => {
          const q = s - T.detalle;
          giro.rotation.y = 0.55 * Math.sin(q * 0.4 - 0.9) - 0.35;
          if (i) {
            cajon.separar(resorte(q - 1.6, 0.36, 0.75) * (1 - suave(tramo(q, 11, 12.4))));
            cajon.g.position.y = 0.2 + 0.015 * Math.sin(q * 1.6);
          } else {
            tabla.position.y = 0.3 + 0.03 * Math.sin(q * 1.6);
            tabla.rotation.set(0.3 + 0.1 * Math.sin(q * 1.1), 0, 0.08 * Math.sin(q * 0.8));
          }
          return { pos: v(0.1, 2.5, 3.1), mira: v(0, 0.12, 0), fov: 18.5 };
        }, { foco: v(0, 0.2, 0), alcance: 1.1, vineta: 0 });
      },
    };
  },
);

const mediana = capitulo(
  {
    metros: '2,40 m',
    respuesta: 'LA CUBIERTA',
    opciones: ['Los tiradores', 'La cubierta', 'La campana'],
    correcta: 1,
    abre: ['De lejos se ven parecidas.', '*Mírala por dentro.*', 'Postformada', 'Cuarzo'],
    detalle: ['Una es madera prensada con una lámina.', 'La otra es *maciza*, de lado a lado.', 'Madera + lámina', 'Cuarzo macizo'],
    conviene: ['quieres cuidar|el presupuesto', 'cocinas harto|y todos los días'],
    transpone: 3,
    golpes: [[T.abre + 1.6, 'aire', { largo: 0.7 }], [T.abre + 2, 'madera', { tono: 180, fuerza: 0.7 }], [T.detalle + 1.5, 'madera', { tono: 300, fuerza: 0.7 }]],
  },
  () => {
    const hacer = (cual: Cubierta) => armarCocina([{ w: 80, repisas: 1 }, { w: 60, frente: 'cajones' }], [{ w: 40, repisas: 1 }], [80, 60], [40], cual);
    cocinas.push(hacer(POSTFORMADA), hacer(CUARZO));
    const m = [false, true].map((macizo) => {
      const x = exhibidor(1.05);
      const q = cubiertaCortada(macizo);
      q.todo.scale.setScalar(5);
      q.todo.position.set(-0.2, 0.01, -0.62);
      x.giro.add(q.todo);
      return { ...x, ...q };
    });
    return {
      hacia: -0.34,
      hasta: 0.3,
      cerca: v(-0.05, 1.02, 0.4),
      zoom: 0.72,
      alto: 3.5,
      levanta: (u) => resorte(u - T.abre - 1.6, 0.4, 0.7) * (1 - suave(tramo(u, T.elige - 1.5, T.elige - 0.5))),
      detalle: (i, u, y) => {
        const { g, giro, tapa } = m[i];
        plato.filmar(g, u, y, (s) => {
          const q = s - T.detalle;
          const sale = resorte(q - 1.4, 0.45, 0.85);
          tapa.position.set(0.115 + 0.1 * sale, 0, 0.02 * sale);
          tapa.rotation.y = -0.4 * sale;
          giro.rotation.y = -0.85 + 0.3 * Math.sin(q * 0.42 - 0.6);
          return { pos: v(0, 2.0, 6), mira: v(0, 0.02, 0), fov: 17 };
        }, { foco: v(0, 0.1, 0), alcance: 1.7, vineta: 0 });
      },
    };
  },
);

const tablasDe = (p: Pieza[]) => p.reduce((n, q) => n + (q.tipo === 'cubierta' || q.id.endsWith('-fondo') ? 0 : q.tipo === 'cajon' ? 5 : 1), 0);
const GRANDE: [Modulo[], Modulo[], number[], number[]] = [[{ w: 80, repisas: 1 }, { w: 80, repisas: 1 }, { w: 60, frente: 'cajones' }], [{ w: 40, repisas: 1 }], [80, 80, 60], [40]];
const PLANCHAS = tablasDe([...bajos('a', 0, GRANDE[0]), ...bajos('b', 0, GRANDE[1]), ...aereos('a', 0, GRANDE[2]), ...aereos('b', 0, GRANDE[3])]);
const grande = capitulo(
  {
    metros: '3,20 m',
    respuesta: 'LA PLANCHA',
    opciones: ['El lavaplatos', 'El color', 'La plancha'],
    correcta: 2,
    abre: [`Esta cocina lleva *${PLANCHAS} tablas*.`, 'Si son más gruesas, todas suman.', 'De 15 mm', 'De 18 mm'],
    nota: 'Curva exagerada para que se note',
    detalle: ['Con el mismo peso encima,', 'la de *18 mm se curva menos*.', '15 mm', '18 mm'],
    conviene: ['tus módulos|son angostos', 'usas repisas largas|o con mucho peso'],
    transpone: 5,
    golpes: [[T.abre + 1.4, 'aire', { largo: 0.8 }], ...[0, 1, 2, 3, 4].map((i): Golpe => [T.abre + 1.6 + i * 0.25, 'madera', { tono: 220 + i * 40, fuerza: 0.5 }]), ...[2.8, 3.2, 3.6].map((t): Golpe => [T.detalle + t, 'madera', { tono: 120, fuerza: 0.8 }])],
  },
  () => {
    const hacer = () => armarCocina(...GRANDE, CUARZO);
    cocinas.push(hacer(), hacer());
    const K = 2;
    const m = [muebleConRepisa(1.5, 3.1, 'gris-grafito'), muebleConRepisa(1.8, 1.8, 'gris-grafito')].map((r) => {
      const x = exhibidor(1.12);
      r.todo.scale.setScalar(K);
      r.todo.position.set(0, 0, -0.4);
      x.giro.add(r.todo);
      return { ...x, ...r };
    });
    return {
      hacia: 0.44,
      hasta: -0.36,
      cerca: v(0.08, 1.08, 0.4),
      zoom: 1.24,
      alto: 2.7,
      separado: (u) => resorte(u - T.abre - 1.4, 0.3, 0.8) * (1 - suave(tramo(u, T.elige - 1.6, T.elige - 0.6))),
      detalle: (i, u, y) => {
        const r = m[i];
        plato.filmar(r.g, u, y, (s) => {
          const t = s - T.detalle;
          let baja = 0;
          for (const q of r.cosas) {
            const cae = q.cae - 1.8;
            const k = tramo(t, cae - 0.55, cae);
            baja += ((t > cae ? resorte(t - cae, 1.3, 0.35) : 0) * r.cede) / r.cosas.length;
            q.o.visible = k > 0;
            q.o.userData.sube = 0.42 * (1 - k * k);
          }
          r.tabla.curvar(baja);
          for (const q of r.cosas) q.o.position.set(q.x, sobreRepisa(q.x, baja) + q.o.userData.sube, 0.2);
          r.giro.rotation.y = 0.32 * Math.sin(t * 0.4 - 1);
          return { pos: v(0, 1.9, 6.6), mira: v(0, 0.7, 0), fov: 20.5 };
        }, { foco: v(0, 0.8, 0), alcance: 1.7, vineta: 0 });
      },
    };
  },
);

export const capitulos = { chica, mediana, grande };
