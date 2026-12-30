/** "Dime tu piso y te digo tu color": la misma cocina sobre tres pisos, antes y después de elegir bien. */
import { melamina } from '../../src/lib/materiales';
import { limitar, llegar, mezclar, partir, resorte, suave, tramo, type Golpe } from '../video/guion';
import { encuadrar, foto, pasar } from './fotos';
import type { Video } from './indice';
import { BLANCO, c, CELESTE, escala, GRAFITO, NEGRO, Pagina } from './pagina';

const [Y, H] = [560, 1140];
const ARRIBA = 0.32;
const PISOS = [
  { u: 6, clave: 'claro', titulo: 'PISO MADERA CLARA', mal: 'Todo del mismo tono:|el mueble *se pierde*.', bien: 'Un color con carácter abajo|y *blanco arriba*.', colores: ['verde-boreal', 'blanco'] },
  { u: 16, clave: 'gris', titulo: 'PISO GRIS', mal: 'Gris sobre gris:|se ve *frío*.', bien: 'La *madera entibia*|y el blanco da luz.', colores: ['nogal-biloba', 'blanco'] },
  { u: 26, clave: 'oscuro', titulo: 'PISO OSCURO', mal: 'Oscuro sobre oscuro:|la cocina *se achica*.', bien: '*Muebles blancos:*|la luz vuelve.', colores: ['blanco'] },
];
const LUZ = 36;
const FINAL = 44;
/** Cuándo pasa de "antes" a "después", contado desde que empieza cada piso. */
const CAMBIA = 3.8;

const fotos: Record<string, ImageBitmap> = {};

class PaginaColor extends Pagina {
  /** El sello del panel: una cruz o un ticket, y la frase. */
  sello(bien: boolean, texto: string, k: number, sale: number) {
    if (k <= 0 || sale >= 1) return;
    const e = llegar(tramo(k, 0, 0.7));
    const filas = texto.split('|');
    this.fuente(700, 46, 'Inter');
    const w = Math.max(...filas.map((f) => c.measureText(f.replaceAll('*', '')).width));
    const h = 64 + filas.length * 60;
    c.save();
    c.globalAlpha = limitar(e * 1.4) * (1 - sale);
    c.translate(0, 40 * (1 - e));
    c.fillStyle = BLANCO;
    c.shadowColor = 'rgba(20,24,30,0.25)';
    c.shadowBlur = 30 * escala;
    c.shadowOffsetY = 8 * escala;
    c.beginPath();
    c.roundRect(72, Y + 36, w + 176, h, 16);
    c.fill();
    c.shadowColor = 'transparent';
    c.translate(72 + 74, Y + 36 + h / 2);
    const g = resorte(k * 1.4, 0.9, 0.6);
    c.save();
    c.scale(g, g);
    c.fillStyle = bien ? CELESTE : GRAFITO;
    c.beginPath();
    c.arc(0, 0, 44, 0, 7);
    c.fill();
    c.strokeStyle = bien ? NEGRO : BLANCO;
    c.lineWidth = 11;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    if (bien) {
      c.moveTo(-19, 1);
      c.lineTo(-6, 15);
      c.lineTo(20, -14);
    } else {
      c.moveTo(-15, -15);
      c.lineTo(15, 15);
      c.moveTo(15, -15);
      c.lineTo(-15, 15);
    }
    c.stroke();
    c.restore();
    c.restore();
    filas.forEach((f, i) => {
      let x = 72 + 142;
      c.save();
      c.globalAlpha = limitar(e * 1.4) * (1 - sale);
      c.textBaseline = 'middle';
      f.split('*').forEach((t, j) => {
        this.fuente(j % 2 ? 700 : 500, 46, 'Inter');
        c.fillStyle = NEGRO;
        c.fillText(t, x, Y + 36 + 62 + i * 60 + 40 * (1 - e));
        x += c.measureText(t).width;
      });
      c.restore();
    });
  }

  /** Las muestras de color con su nombre. */
  muestras(claves: string[], k: number, sale: number) {
    if (k <= 0 || sale >= 1) return;
    const [lado, alto] = [96, 128];
    let x = 72;
    claves.forEach((clave, i) => {
      const m = melamina(clave)!;
      const e = llegar(tramo(k, i * 0.25, i * 0.25 + 0.8));
      this.fuente(700, 40, 'Montserrat');
      const w = Math.max(c.measureText(m.nombre).width, 130);
      const y = Y + H - alto - 40 + 50 * (1 - e);
      c.save();
      c.globalAlpha = limitar(e * 1.4) * (1 - sale);
      c.fillStyle = BLANCO;
      c.shadowColor = 'rgba(20,24,30,0.25)';
      c.shadowBlur = 30 * escala;
      c.shadowOffsetY = 8 * escala;
      c.beginPath();
      c.roundRect(x, y, lado + w + 62, alto, 14);
      c.fill();
      c.shadowColor = 'transparent';
      c.fillStyle = m.hex!;
      c.beginPath();
      c.roundRect(x + 16, y + 16, lado, lado, 10);
      c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.14)';
      c.lineWidth = 2;
      c.stroke();
      c.textBaseline = 'middle';
      this.fuente(500, 28, 'Inter');
      c.fillStyle = GRAFITO;
      c.fillText(claves.length === 1 ? 'Todo' : i ? 'Arriba' : 'Abajo', x + lado + 36, y + 42);
      this.fuente(700, 40, 'Montserrat');
      c.fillStyle = NEGRO;
      c.fillText(m.nombre, x + lado + 36, y + 84);
      c.restore();
      x += lado + w + 62 + 18;
    });
  }
}
const pagina = new PaginaColor();

/** Las fotos en orden, con el pulso en que la línea celeste trae cada una. */
const TOMAS: { clave: string; u: number }[] = [
  { clave: 'claro-antes', u: -1 },
  { clave: 'claro-despues', u: 1.2 },
  { clave: 'gris-despues', u: 2.7 },
  { clave: 'oscuro-despues', u: 4.2 },
  ...PISOS.flatMap((p) => [{ clave: `${p.clave}-antes`, u: p.u }, { clave: `${p.clave}-despues`, u: p.u + CAMBIA }]),
  { clave: 'compacta', u: LUZ },
];

function dibujar(u: number) {
  pagina.limpiar();
  if (u < FINAL + 0.5) {
    let i = 0;
    TOMAS.forEach((t, j) => { if (u >= t.u + 0.45) i = j; });
    const ver = (j: number) => () => {
      const largo = (TOMAS[j + 1]?.u ?? FINAL) - TOMAS[j].u;
      // El antes y el después comparten encuadre: así solo cambia el color.
      const p = PISOS.find((q) => u >= q.u - 0.45 && u < q.u + 10 && TOMAS[j].clave.startsWith(q.clave));
      const k = p ? limitar((u - p.u) / 10) : limitar((u - TOMAS[j].u) / largo);
      encuadrar(fotos[TOMAS[j].clave], Y, H, ARRIBA, mezclar(1, 1.06, k), 0.45);
    };
    const sig = TOMAS[i + 1];
    pasar(sig ? suave(tramo(u, sig.u - 0.45, sig.u + 0.45)) : 0, Y, H, ver(i), sig ? ver(i + 1) : () => undefined);
  }
  pagina.membrete(1 - tramo(u, FINAL - 0.8, FINAL - 0.4));
  pagina.gancho(u, -1.4, PISOS[0].u - 0.6, 'DIME TU PISO Y TE|*DIGO TU COLOR', '3 combinaciones que funcionan', 250);
  pagina.avance(u, [...PISOS.map((p) => [p.u, p.u + 10] as [number, number]), [LUZ, FINAL]], FINAL - 0.4);
  PISOS.forEach((p, i) => {
    pagina.punto(u, p.u + 0.1, p.u + 9.5, i + 1, p.titulo, 'La misma cocina. *Solo cambia el color.*');
    pagina.sello(false, p.mal, u - p.u - 0.8, partir(tramo(u, p.u + CAMBIA - 0.7, p.u + CAMBIA - 0.3)));
    const sale = partir(tramo(u, p.u + 9.1, p.u + 9.5));
    pagina.sello(true, p.bien, u - p.u - CAMBIA - 0.4, sale);
    pagina.muestras(p.colores, u - p.u - CAMBIA - 0.9, sale);
  });
  pagina.punto(u, LUZ + 0.1, FINAL - 0.8, 4, '¿POCA LUZ?', 'O espacio chico: *aéreos blancos*.');
  pagina.sello(true, 'Reflejan la luz y se|*sienten más livianos*.', u - LUZ - 0.9, partir(tramo(u, FINAL - 1.1, FINAL - 0.7)));
  if (u < FINAL - 0.4) {
    const hay = PISOS.some((p) => u > p.u + CAMBIA + 0.5 && u < p.u + 9.6);
    c.save();
    if (hay) c.translate(0, -160);
    pagina.aviso(Y + H - 44, 1, 'Imagen referencial');
    c.restore();
  }
  pagina.final(u, FINAL, 'MÁNDANOS FOTO|*DE TU PISO', 'Te decimos qué color le queda');
}

function golpes(): Golpe[] {
  const l: Golpe[] = [[0, 'impacto', { fuerza: 0.6 }]];
  for (const t of TOMAS) if (t.u > 0) l.push([t.u - 0.45, 'barrido']);
  for (const p of [...PISOS.map((q) => q.u), LUZ]) l.push([p + 0.1, 'madera', { tono: 180, fuerza: 0.7 }]);
  for (const p of PISOS) l.push([p.u + 0.85, 'madera', { tono: 105, fuerza: 0.7 }], [p.u + CAMBIA + 0.45, 'campana', { tono: 1568 }], [p.u + CAMBIA + 0.95, 'tic'], [p.u + CAMBIA + 1.2, 'tic', { tono: 2200 }]);
  l.push([LUZ + 0.9, 'campana', { tono: 1318 }], [FINAL - 0.5, 'aire', { largo: 0.7 }], [FINAL, 'impacto', { fuerza: 0.9 }], [FINAL + 1, 'campana', { tono: 1760 }]);
  return l;
}

export const video: Video = {
  pulsos: 52,
  cola: 8,
  golpes: golpes(),
  transpone: 4,
  dibujo: [0, 1, null, 2, 3, null, 2, 1, 0, null, 2, null, 3, 1, null, 2],
  portada: 2.2,
  async preparar() {
    await Promise.all([
      ...PISOS.flatMap((p) => ['antes', 'despues'].map(async (q) => { fotos[`${p.clave}-${q}`] = await foto(`colores/piso-${p.clave}-${q}-alta.png`); })),
      foto('fotos/compacta-alta.png').then((f) => { fotos.compacta = f; }),
    ]);
  },
  dibujar,
};
