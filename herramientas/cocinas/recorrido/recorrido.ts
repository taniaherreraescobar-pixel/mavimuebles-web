/**
 * El recorrido por las cocinas: cada una parte como un boceto y una línea la convierte en render.
 * Se filma con herramientas/video/filmar.mjs (ver LEEME.md de esta carpeta).
 *
 *   ?formato=9x16   el video: window.seek(cuadro)
 *   ?formato=4x5    las láminas del carrusel: el cuadro 0 es la portada, del 1 al 8 las cocinas y el 9 el cierre
 *   ?formato=16x9   las imágenes horizontales, una por cuadro
 *
 * `?carpeta=` trae bocetos/<clave>.png y fotos/<clave>-<alta|ancha>.png.
 */
import { CASA, MARCA, MARCO, TEXTO, TEXTO_M, TEXTO_RESTO } from '../../../src/lib/logo-trazos';
import { melamina } from '../../../src/lib/materiales';
import { CUADROS, limitar, llegar, mezclar, partir, PULSO, suave, tramo, type Golpe } from '../../video/guion';
import { Rotulos } from '../../video/rotulos';
import { DISTRIBUCIONES, type Distribucion } from '../distribuciones';
import { espacio, plano } from './plano';

const CELESTE = '#17D4DF';
const NEGRO = '#0b0c0e';
const GRAFITO = '#333840';
const BLANCO = '#ffffff';

// Tiempos, en pulsos de medio segundo -----------------------------------------------
const PULSOS = 50;
const INICIO = 4;
const LARGO = 5;
const CIERRE = INICIO + DISTRIBUCIONES.length * LARGO; // 44: donde la música cae
const ENTRA = 0.45; // cuánto demora en llegar la hoja del boceto
const BARRE = [0.95, 2.15]; // cuándo pasa la línea que lo convierte en render
const parte = (i: number) => INICIO + i * LARGO;
const PORTADA = DISTRIBUCIONES.length - 1; // la isla abre y cierra

function golpes(): Golpe[] {
  const lista: Golpe[] = [[0, 'aire', { largo: 0.6 }], [0.5, 'barrido'], [2.3, 'barrido']];
  DISTRIBUCIONES.forEach((_, i) => {
    const u = parte(i);
    const lado = i % 2 ? 0.35 : -0.35;
    lista.push([u - ENTRA, 'aire', { largo: 0.45, lado }], [u + 0.05, 'madera', { tono: 150 + ((i * 47) % 80), fuerza: 0.5 }]);
    lista.push([u + 0.45, 'tic', { tono: 1900 }], [u + BARRE[0], 'barrido', { lado: -lado }], [u + BARRE[1] - 0.1, 'campana', { tono: [1318, 1568, 1175, 1760][i % 4] }]);
  });
  lista.push([CIERRE - 0.5, 'aire', { largo: 0.7 }], [CIERRE, 'impacto', { fuerza: 0.9 }], [CIERRE + 0.75, 'campana', { tono: 1760 }]);
  return lista;
}

// Lienzo e imágenes ------------------------------------------------------------------
const datos = new URLSearchParams(location.search);
const formato = datos.get('formato') ?? '9x16';
const escala = Number(datos.get('escala') ?? 1);
const [ANCHO, ALTO] = ({ '9x16': [1080, 1920], '4x5': [1080, 1350], '16x9': [1920, 1080] } as Record<string, [number, number]>)[formato];
const lienzo = document.querySelector<HTMLCanvasElement>('#cuadro')!;
lienzo.width = Math.round(ANCHO * escala);
lienzo.height = Math.round(ALTO * escala);
const c = lienzo.getContext('2d')!;
c.imageSmoothingQuality = 'high';

const carpeta = datos.get('carpeta') ?? '';
async function imagen(ruta: string) {
  const r = await fetch(`${carpeta}/${ruta}`);
  if (!r.ok || !r.headers.get('content-type')?.startsWith('image')) return null;
  return createImageBitmap(await r.blob());
}
type Par = { boceto: ImageBitmap | null; foto: ImageBitmap | null };
const vista = formato === '16x9' ? 'ancha' : 'alta';
const pares: Par[] = await Promise.all(
  DISTRIBUCIONES.map(async (d) => ({ boceto: vista === 'alta' ? await imagen(`bocetos/${d.clave}.png`) : null, foto: await imagen(`fotos/${d.clave}-${vista}.png`) })),
);

/** Dibuja una imagen llenando el cuadro. `zoom` crece hacia (fx, fy), en fracciones de la imagen. */
function llenar(im: ImageBitmap | null, zoom = 1, fx = 0.5, fy = 0.52, dx = 0, subir = 0) {
  if (!im) {
    c.fillStyle = '#d8d6d2';
    c.fillRect(dx, 0, ANCHO, ALTO);
    return;
  }
  const w = ANCHO * zoom;
  const h = (w * im.height) / im.width;
  c.drawImage(im, dx - (w - ANCHO) * fx, -subir - (h - (ANCHO * im.height) / im.width) * fy, w, h);
}

/** Boceto a la derecha de la línea y render a la izquierda (o al revés si `alreves`). `k` es cuánto avanzó. */
function convertir(par: Par, k: number, alreves: boolean, zoom: number, subir = 0) {
  llenar(par.boceto, zoom, 0.5, 0.52, 0, subir);
  if (k <= 0) return;
  const x = alreves ? ANCHO * (1 - k) : ANCHO * k;
  c.save();
  c.beginPath();
  c.rect(alreves ? x : 0, 0, alreves ? ANCHO - x : x, ALTO);
  c.clip();
  llenar(par.foto, zoom, 0.5, 0.52, 0, subir);
  c.restore();
  if (k < 1) {
    c.fillStyle = CELESTE;
    c.fillRect(x - 5, 0, 10, ALTO);
  }
}

const mayus = (t: string) => t.toLocaleUpperCase('es-CL');

class Fichas extends Rotulos {
  /** Nombre de la distribución y, sobre celeste, qué la hace distinta: su ventana. */
  nombre(d: Distribucion, entra: number, sale: number, y: number) {
    const { zona } = this;
    const texto = mayus(d.nombre);
    const aire = 0.035;
    this.fuente(800, 100, 'Montserrat', aire);
    const tam = Math.min(124, (100 * zona.w) / c.measureText(texto).width);
    const tapar = (alto: number, arriba: number, dibujo: () => void) => {
      c.save();
      c.beginPath();
      c.rect(0, arriba, ANCHO, alto);
      c.clip();
      dibujo();
      c.restore();
    };
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    const k1 = llegar(tramo(entra, 0, 0.75));
    tapar(tam * 1.2, y, () => {
      this.fuente(800, tam, 'Montserrat', aire);
      c.fillStyle = NEGRO;
      c.fillText(texto, zona.x - tam * 0.05, y + tam * 0.62 + tam * 1.2 * (1 - k1) - tam * 1.2 * sale);
    });
    const v = mayus(d.ventana);
    this.fuente(800, 46, 'Montserrat', 0.03);
    const t2 = Math.min(46, (46 * (zona.w - 40)) / c.measureText(v).width);
    this.fuente(800, t2, 'Montserrat', 0.03);
    const w = c.measureText(v).width + 38;
    const y2 = y + tam * 1.2 + 14;
    const barra = llegar(tramo(entra, 0.2, 0.8));
    const k2 = llegar(tramo(entra, 0.3, 1));
    tapar(76, y2, () => {
      c.fillStyle = CELESTE;
      c.fillRect(zona.x + w * sale, y2, w * barra * (1 - sale), 76);
      c.beginPath();
      c.rect(zona.x, y2, w * barra, 76);
      c.clip();
      c.fillStyle = NEGRO;
      c.fillText(v, zona.x + 20, y2 + 40 + 76 * (1 - k2) - 76 * sale);
    });
  }

  /** Ficha blanca con el plano, el espacio que ocupa y los colores. */
  ficha(d: Distribucion, i: number, k: number, sale: number, y: number, h: number) {
    const a = suave(tramo(k, 0, 0.5)) * (1 - sale);
    if (a <= 0) return;
    const x = this.zona.x;
    const lado = h - 44;
    const wPlano = lado * 1.16;
    const conAereos = d.tramos.some((t) => t.aereos?.some((q) => q.tipo !== 'campana'));
    const nombres = [...new Set([d.colores.bajos, ...(conAereos ? [d.colores.aereos] : []), d.colores.torres])].map((q) => melamina(q)!.nombre);
    const lineas: [string, number, number, 'Montserrat' | 'Inter', string][] = [
      [`${i + 1} de ${DISTRIBUCIONES.length}`, 600, 28, 'Inter', '#5d636c'],
      [espacio(d), 800, 46, 'Montserrat', NEGRO],
      ['Melamina', 500, 28, 'Inter', '#5d636c'],
      ...nombres.map((n) => [n, 700, 30, 'Inter', GRAFITO] as [string, number, number, 'Inter', string]),
    ];
    const ancho = Math.max(...lineas.map(([t, p, s, f]) => (this.fuente(p, s, f), c.measureText(t).width)));
    c.save();
    c.globalAlpha = a;
    c.translate(0, 36 * (1 - llegar(tramo(k, 0, 0.7))));
    c.fillStyle = BLANCO;
    c.shadowColor = 'rgba(30,24,16,0.28)';
    c.shadowBlur = 34 * this.escala;
    c.shadowOffsetY = 10 * this.escala;
    c.beginPath();
    c.roundRect(x, y, wPlano + ancho + 22 + 30 + 40, h, 12);
    c.fill();
    c.shadowColor = 'transparent';
    plano(c, d, x + 22, y + 22, wPlano, lado, tramo(k, 0.15, 1.5));
    c.globalAlpha = a * suave(tramo(k, 0.3, 0.9));
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    const altos = [40, 66, 40, ...nombres.map(() => 38)];
    let cy = y + (h - altos.reduce((s, q) => s + q, 0)) / 2;
    lineas.forEach(([t, p, s, f, color], j) => {
      this.fuente(p, s, f);
      c.fillStyle = color;
      c.fillText(t, x + 22 + wPlano + 30, cy + altos[j] / 2);
      cy += altos[j];
    });
    c.restore();
  }

  aviso(x: number, y: number) {
    this.fuente(600, 27, 'Inter');
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    const w = c.measureText('Imagen referencial').width;
    c.fillStyle = 'rgba(20,23,28,0.62)';
    c.beginPath();
    c.roundRect(x, y - 24, w + 34, 48, 8);
    c.fill();
    c.fillStyle = BLANCO;
    c.fillText('Imagen referencial', x + 17, y + 1);
  }

  pregunta(u: number, desde: number, hasta: number, bajada: string) {
    this.titulo(u, desde, hasta, [{ texto: '¿QUÉ FORMA' }, { texto: 'TIENE TU COCINA?', resalta: true }], bajada);
  }

  /** Logo y contacto sobre la última cocina, oscurecida. */
  final(u: number, cy: number) {
    const k = llegar(tramo(u, CIERRE - 0.1, CIERRE + 0.9));
    c.save();
    c.globalAlpha = suave(tramo(u, CIERRE - 0.5, CIERRE + 0.35)) * 0.9;
    c.fillStyle = '#22262c';
    c.fillRect(0, 0, ANCHO, ALTO * 2);
    c.globalAlpha = limitar(k * 1.4);
    const s = mezclar(1.18, 1, k);
    c.translate(ANCHO / 2, cy);
    c.scale(s, s);
    const m = 330 / MARCA.alto;
    c.save();
    c.translate((-MARCA.ancho * m) / 2, -230);
    c.scale(m, m);
    c.fillStyle = CELESTE;
    c.fill(new Path2D(MARCO));
    c.fillStyle = BLANCO;
    c.fill(new Path2D(CASA));
    c.restore();
    const t = 640 / TEXTO.ancho;
    c.translate(-320, 158);
    c.scale(t, t);
    c.fillStyle = CELESTE;
    c.fill(new Path2D(TEXTO_M));
    c.fillStyle = BLANCO;
    c.fill(new Path2D(TEXTO_RESTO));
    c.restore();
    this.cierre(u, '¿CUÁL ES LA TUYA?');
  }

  bajar(y: number) {
    this.zona = { ...this.zona, y };
  }
}

const rotulos = new Fichas(c, ANCHO, ALTO, escala);

// El video ----------------------------------------------------------------------------
function video(cuadro: number) {
  const u = cuadro / CUADROS / PULSO;
  c.setTransform(escala, 0, 0, escala, 0, 0);
  const portada = pares[PORTADA];
  if (u < INICIO) {
    // La línea va y viene sobre la misma cocina: a un lado el dibujo, al otro el resultado.
    const k = u < 2.3 ? mezclar(0.52, 0.16, suave(tramo(u, 0.4, 1.7))) : mezclar(0.16, 1, suave(tramo(u, 2.3, 3.5)));
    convertir(portada, k, false, mezclar(1.0, 1.045, u / INICIO));
    rotulos.pregunta(u, -1.2, INICIO - 0.55, 'Cada casa trae su espacio y su ventana');
    rotulos.aviso(72, 206);
  }
  DISTRIBUCIONES.forEach((d, i) => {
    const t = u - parte(i);
    const ultimo = i === DISTRIBUCIONES.length - 1;
    if (t < -ENTRA || (t > LARGO && !ultimo)) return;
    // La hoja con el boceto llega deslizándose sobre la cocina anterior.
    const llega = 1 - llegar(tramo(t, -ENTRA, 0.25));
    const zoom = mezclar(1, 1.066, limitar((t + ENTRA) / (LARGO + (ultimo ? 6 : 0))));
    c.save();
    if (llega > 0.001) {
      const x = ANCHO * llega * (i % 2 ? -1 : 1);
      c.shadowColor = 'rgba(0,0,0,0.35)';
      c.shadowBlur = 60 * escala;
      c.fillStyle = '#f6f4f0';
      c.fillRect(x, 0, ANCHO, ALTO);
      c.shadowColor = 'transparent';
      c.translate(x, 0);
      c.beginPath();
      c.rect(0, 0, ANCHO, ALTO);
      c.clip();
    }
    convertir(pares[i], suave(tramo(t, BARRE[0], BARRE[1])), i % 2 === 1, zoom);
    c.restore();
    const sale = partir(tramo(t, LARGO - 0.62, LARGO - 0.2));
    rotulos.nombre(d, t - 0.05, sale, 262);
    rotulos.ficha(d, i, t - 0.3, sale, 1362, 236);
    if (t > 0.1 && u < CIERRE - 0.2) rotulos.aviso(72, 206);
  });
  if (u > CIERRE - 0.5) rotulos.final(u, 690);
}

// Las láminas del carrusel --------------------------------------------------------------
const SUBIR = 330; // qué parte del render vertical se recorta arriba
function lamina(n: number) {
  c.setTransform(escala, 0, 0, escala, 0, 0);
  if (n === 0) {
    convertir(pares[PORTADA], 0.5, true, 1, SUBIR);
    rotulos.bajar(84);
    rotulos.pregunta(20, 10, 30, 'Desliza y busca la que se parece a la tuya');
    rotulos.aviso(72, 1278);
  } else if (n <= DISTRIBUCIONES.length) {
    const d = DISTRIBUCIONES[n - 1];
    llenar(pares[n - 1].foto, 1, 0.5, 0.5, 0, SUBIR);
    rotulos.nombre(d, 9, 0, 76);
    rotulos.ficha(d, n - 1, 9, 0, 1040, 246);
    rotulos.aviso(760, 1262);
  } else {
    llenar(pares[PORTADA].foto, 1, 0.5, 0.5, 0, SUBIR);
    c.translate(0, -340);
    rotulos.final(49, 690);
  }
}

function horizontal(n: number) {
  c.setTransform(escala, 0, 0, escala, 0, 0);
  llenar(pares[n].foto);
  rotulos.aviso(44, ALTO - 58);
}

await Promise.all(['800 100px Montserrat', '700 50px Montserrat', '600 30px Inter', '500 30px Inter', '700 30px Inter'].map((f) => document.fonts.load(f)));

const cuadros = formato === '4x5' ? DISTRIBUCIONES.length + 2 : formato === '16x9' ? DISTRIBUCIONES.length : PULSOS * PULSO * CUADROS;
Object.assign(window, {
  ficha: { cuadros, porSegundo: CUADROS, ancho: ANCHO, alto: ALTO, pulso: PULSO, duracion: PULSOS * PULSO, golpes: golpes(), transpone: 3, dibujo: [0, null, 2, 1, null, 3, 2, null, 1, null, 3, 0, null, 2, 1, null] },
  async seek(cuadro: number, calidad = 0.97) {
    (formato === '4x5' ? lamina : formato === '16x9' ? horizontal : video)(cuadro);
    const blob = await new Promise<Blob>((ok) => lienzo.toBlob((b) => ok(b!), 'image/jpeg', calidad));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(s);
  },
});
