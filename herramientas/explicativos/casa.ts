/** "¿Cuántos viven en tu casa?": qué forma de cocina le acomoda a cada hogar, según personas y espacio. */
import { DISTRIBUCIONES, type Distribucion } from '../cocinas/distribuciones';
import { espacio, plano } from '../cocinas/recorrido/plano';
import { limitar, llegar, mezclar, partir, resorte, suave, tramo, type Golpe } from '../video/guion';
import { encuadrar, foto, pasar } from './fotos';
import type { Video } from './indice';
import { BLANCO, c, escala, GRAFITO, NEGRO, Pagina, type Punto } from './pagina';

const [Y, H] = [650, 1050];
const GRUPOS = [
  { u: 6, personas: [1, 2], titulo: '1 O 2 PERSONAS', frase: 'Depto o espacio chico: *todo en un muro*|y el centro queda libre.', cocinas: ['compacta', 'lineal'] },
  { u: 15, personas: [3, 4], titulo: '3 O 4 PERSONAS', frase: 'La forma en *L* suma cubierta: uno cocina|y otro lava, sin toparse.', cocinas: ['ele-lateral', 'ele-esquina'] },
  { u: 24, personas: [5, 6], titulo: '5 PERSONAS O MÁS', frase: '*Isla, península o U:* más cubierta|y más guardado para todos.', cocinas: ['isla', 'peninsula', 'u'] },
  { u: 34, personas: [], titulo: '¿ES ANGOSTA?', frase: 'Muebles a *los dos lados* y un pasillo|de 90 cm o más.', cocinas: ['paralela'] },
];
const PREGUNTA = 41;
const FINAL = 48;
const MONTAJE = ['isla', 'compacta', 'ele-lateral', 'u', 'lineal', 'peninsula'];
const ARRIBA: Record<string, number> = { isla: 0.36, peninsula: 0.36, u: 0.33, paralela: 0.3, 'ele-lateral': 0.32, 'ele-esquina': 0.33 };

const fotos: Record<string, ImageBitmap> = {};
const de = (clave: string) => DISTRIBUCIONES.find((d) => d.clave === clave)!;

class PaginaCasa extends Pagina {
  /** Una persona, como en los letreros. (x, y) es el centro de los pies. */
  persona(x: number, y: number, alto: number, k: number, color: string) {
    if (k <= 0) return;
    const e = (alto / 100) * k;
    c.save();
    c.translate(x, y);
    c.scale(e, e);
    c.fillStyle = color;
    c.beginPath();
    c.arc(0, -84, 14, 0, 7);
    c.fill();
    c.beginPath();
    c.roundRect(-25, -64, 50, 64, [25, 25, 7, 7]);
    c.fill();
    c.restore();
  }

  /** La fila de personas; las que cuentan van en negro. */
  fila(u: number, desde: number, hasta: number, cuantas: number, marcadas: number[], y: number, alto: number, x0: number, paso: number) {
    const sale = partir(tramo(u, hasta - 0.1, hasta + 0.3));
    if (u < desde || sale >= 1) return;
    for (let i = 0; i < cuantas; i++) {
      const k = resorte(u - desde - i * 0.12, 1, 0.62);
      const marca = marcadas.length === 0 || i < marcadas[marcadas.length - 1];
      c.save();
      c.globalAlpha = 1 - sale;
      this.persona(x0 + i * paso, y, alto, k, marca ? NEGRO : '#d5dadf');
      c.restore();
    }
  }

  ficha(d: Distribucion, k: number, sale: number) {
    const a = suave(tramo(k, 0, 0.5)) * (1 - sale);
    if (a <= 0) return;
    const [x, h] = [72, 196];
    const y = Y + H - h - 34;
    const lado = h - 36;
    c.save();
    c.globalAlpha = a;
    c.translate(0, 40 * (1 - llegar(tramo(k, 0, 0.7))));
    this.fuente(800, 46, 'Montserrat');
    const nombre = d.nombre;
    const w1 = c.measureText(nombre).width;
    const medida = `Este ejemplo: ${espacio(d)}`;
    this.fuente(500, 32, 'Inter');
    const w = Math.max(w1, c.measureText(medida).width);
    c.fillStyle = BLANCO;
    c.shadowColor = 'rgba(20,24,30,0.25)';
    c.shadowBlur = 30 * escala;
    c.shadowOffsetY = 8 * escala;
    c.beginPath();
    c.roundRect(x, y, 18 + lado * 1.16 + 28 + w + 36, h, 14);
    c.fill();
    c.shadowColor = 'transparent';
    plano(c, d, x + 18, y + 18, lado * 1.16, lado, tramo(k, 0.1, 1.3));
    const tx = x + 18 + lado * 1.16 + 28;
    c.globalAlpha = a * suave(tramo(k, 0.25, 0.8));
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    this.fuente(800, 46, 'Montserrat');
    c.fillStyle = NEGRO;
    c.fillText(nombre, tx, y + 72);
    this.fuente(500, 32, 'Inter');
    c.fillStyle = GRAFITO;
    c.fillText(medida, tx, y + 126);
    c.restore();
  }

  titular(u: number, desde: number, hasta: number, texto: string, y: number) {
    this.fuente(800, 100, 'Montserrat', 0.02);
    const tam = Math.min(92, (100 * 936) / c.measureText(texto).width);
    const sube = llegar(tramo(u, desde, desde + 0.8));
    const sale = partir(tramo(u, hasta - 0.1, hasta + 0.3));
    if (u < desde || sale >= 1) return;
    c.save();
    c.beginPath();
    c.rect(60, y - tam * 0.62, 1000, tam * 1.24);
    c.clip();
    this.fuente(800, tam, 'Montserrat', 0.02);
    c.fillStyle = NEGRO;
    c.textBaseline = 'middle';
    c.fillText(texto, 70, y + 3 + tam * 1.3 * (1 - sube) - tam * 1.3 * sale);
    c.restore();
  }
}
const pagina = new PaginaCasa();

/** Todas las fotos del video, en orden: desde qué pulso se ve cada una. */
const TOMAS: { clave: string; u: number; grupo: number }[] = [
  ...MONTAJE.map((clave, i) => ({ clave, u: i, grupo: -1 })),
  ...GRUPOS.flatMap((g, j) => {
    const hasta = GRUPOS[j + 1]?.u ?? PREGUNTA;
    return g.cocinas.map((clave, i) => ({ clave, u: g.u + ((hasta - g.u) * i) / g.cocinas.length, grupo: j }));
  }),
];

function dibujar(u: number) {
  pagina.limpiar();
  if (u < PREGUNTA + 0.5) {
    let i = 0;
    TOMAS.forEach((t, j) => { if (u >= t.u + (t.grupo < 0 ? 0 : 0.4)) i = j; });
    const ver = (j: number) => () => {
      const t = TOMAS[j];
      const largo = (TOMAS[j + 1]?.u ?? PREGUNTA) - t.u;
      encuadrar(fotos[t.clave], Y, H, ARRIBA[t.clave] ?? 0.32, mezclar(1.0, 1.05, limitar((u - t.u) / largo)));
    };
    const sig = TOMAS[i + 1];
    // En el montaje del principio las cocinas cambian de golpe, con el pulso; después, con la línea.
    const k = sig && sig.grupo >= 0 ? suave(tramo(u, sig.u - 0.4, sig.u + 0.4)) : 0;
    pasar(k, Y, H, ver(i), sig ? ver(i + 1) : () => undefined);
    for (let j = 0; j < TOMAS.length; j++) {
      const t = TOMAS[j];
      if (t.grupo < 0) continue;
      const hasta = TOMAS[j + 1]?.u ?? PREGUNTA;
      if (u > t.u + 0.5 && u < hasta) pagina.ficha(de(t.clave), u - t.u - 0.5, partir(tramo(u, hasta - 0.8, hasta - 0.4)));
    }
    pagina.aviso(Y + 44, 1, 'Imagen referencial');
  }
  pagina.membrete(1 - tramo(u, FINAL - 0.8, FINAL - 0.4));
  pagina.gancho(u, -1.4, GRUPOS[0].u - 0.6, '¿CUÁNTOS VIVEN|*EN TU CASA?', undefined, 236);
  pagina.fila(u, -0.6, GRUPOS[0].u - 0.6, 5, [], 630, 118, 124, 92);
  if (u < GRUPOS[0].u) pagina.frase(u, 0.4, GRUPOS[0].u - 0.6, 'Eso define qué|cocina te acomoda.', 540, 44, 590);
  pagina.avance(u, GRUPOS.map((g, i) => [g.u, GRUPOS[i + 1]?.u ?? PREGUNTA]), PREGUNTA);
  GRUPOS.forEach((g, i) => {
    const hasta = (GRUPOS[i + 1]?.u ?? PREGUNTA) - 0.5;
    if (g.personas.length) pagina.fila(u, g.u + 0.1, hasta, 6, g.personas, 494, 112, 112, 88);
    else {
      // El pasillo angosto, dibujado.
      const k = llegar(tramo(u, g.u + 0.2, g.u + 1)) * (1 - tramo(u, hasta - 0.1, hasta + 0.25));
      if (k > 0) {
        c.save();
        c.globalAlpha = k;
        c.fillStyle = NEGRO;
        c.fillRect(72, 394, 46, 100);
        c.fillRect(72 + 46 + 230, 394, 46, 100);
        pagina.medida([126, 444] as Punto, [340, 444] as Punto, k, '90 cm', 0, 32);
        c.restore();
      }
    }
    pagina.titular(u, g.u + 0.1, hasta, g.titulo, 310);
    pagina.frase(u, g.u + 0.5, hasta, g.frase, 546, 42);
  });
  if (u > PREGUNTA - 0.3) {
    pagina.gancho(u, PREGUNTA + 0.1, FINAL - 0.8, 'COMENTA|*CUÁNTOS SON', undefined, 560);
    pagina.fila(u, PREGUNTA + 0.5, FINAL - 0.8, 6, [], 1130, 220, 140, 160);
    pagina.frase(u, PREGUNTA + 1.2, FINAL - 0.8, 'Y te decimos qué cocina le acomoda|a *tu casa* y a *tu espacio*.', 1230, 50);
    pagina.guardar(u, PREGUNTA + 2.2, FINAL - 0.8, 'Guárdalo antes de cotizar', 1430);
  }
  pagina.final(u, FINAL, 'CUÉNTANOS|*TUS MEDIDAS', 'Escríbenos por WhatsApp');
}

function golpes(): Golpe[] {
  const l: Golpe[] = [[0, 'impacto', { fuerza: 0.6 }]];
  for (let i = 1; i < 6; i++) l.push([i, 'madera', { tono: 150 + i * 22, fuerza: 0.6 }]);
  for (let i = 0; i < 5; i++) l.push([0.1 + i * 0.12, 'tic', { tono: 1500 + i * 180 }]);
  for (const t of TOMAS) if (t.grupo >= 0) l.push([t.u - 0.4, 'barrido'], [t.u + 0.5, 'tic', { tono: 1900 }]);
  for (const g of GRUPOS) l.push([g.u + 0.1, 'madera', { tono: 180, fuerza: 0.7 }], [g.u + 0.9, 'campana', { tono: 1568 }]);
  l.push([PREGUNTA, 'aire', { largo: 0.6 }], [PREGUNTA + 0.2, 'madera', { tono: 140, fuerza: 0.8 }]);
  for (let i = 0; i < 6; i++) l.push([PREGUNTA + 0.55 + i * 0.12, 'tic', { tono: 1400 + i * 160 }]);
  l.push([FINAL - 0.5, 'aire', { largo: 0.7 }], [FINAL, 'impacto', { fuerza: 0.9 }], [FINAL + 1, 'campana', { tono: 1760 }]);
  return l;
}

export const video: Video = {
  pulsos: 56,
  cola: 8,
  golpes: golpes(),
  transpone: 1,
  dibujo: [0, null, 2, null, 1, 3, null, 2, 0, null, 3, 1, null, 2, null, 1],
  portada: 3.6,
  async preparar() {
    await Promise.all(DISTRIBUCIONES.map(async (d) => { fotos[d.clave] = await foto(`fotos/${d.clave}-alta.png`); }));
  },
  dibujar,
};
