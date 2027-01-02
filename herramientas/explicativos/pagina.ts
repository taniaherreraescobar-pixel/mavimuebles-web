/**
 * La página de los videos explicativos: fondo blanco, un mensaje grande por vez y la marca al cierre.
 * Todo se mide en píxeles de 1080 × 1920. Lo importante va entre y = 240 e y = 1600: arriba y abajo tapan los botones de Instagram.
 */
import type { Vector3 } from 'three';
import { CASA, MARCA, MARCO, TEXTO, TEXTO_M, TEXTO_RESTO } from '../../src/lib/logo-trazos';
import { INSTAGRAM, WHATSAPP_VISIBLE } from '../../src/lib/contacto';
import { urlDelSitio } from '../../src/lib/sitio';
import { limitar, llegar, mezclar, partir, resorte, suave, tramo } from '../video/guion';
import { ICONO_WHATSAPP, Rotulos } from '../video/rotulos';

export const CELESTE = '#17D4DF';
export const NEGRO = '#0b0c0e';
export const GRAFITO = '#333840';
export const GRIS = '#737373';
export const BLANCO = '#ffffff';
export const [ANCHO, ALTO] = [1080, 1920];
/** La dirección de la web como se lee en pantalla. Con dominio propio, se cambia en src/lib/sitio.ts. */
export const WEB = urlDelSitio({}).replace('https://', '');

const datos = new URLSearchParams(location.search);
export const escala = Number(datos.get('escala') ?? 1);
export const TOMAS = Number(datos.get('tomas') ?? 8);
export const carpeta = datos.get('carpeta') ?? '';
export const lienzo = document.querySelector<HTMLCanvasElement>('#cuadro')!;
lienzo.width = Math.round(ANCHO * escala);
lienzo.height = Math.round(ALTO * escala);
export const c = lienzo.getContext('2d')!;
c.imageSmoothingQuality = 'high';

export type Linea = { texto: string; resalta?: boolean };
export type Punto = [number, number];
/** De "UNA LÍNEA|*OTRA SOBRE CELESTE" a líneas. */
export const lineas = (t: string): Linea[] => t.split('|').map((l) => (l.startsWith('*') ? { texto: l.slice(1), resalta: true } : { texto: l }));

/** La portada baja todo un poco: el perfil de Instagram recorta 240 píxeles arriba y abajo. */
export const portada = { activa: false, baja: 170 };

export class Pagina extends Rotulos {
  constructor() {
    super(c, ANCHO, ALTO, escala);
    this.zona = { x: 72, y: 262, w: 936 };
  }

  limpiar(color = BLANCO) {
    c.setTransform(escala, 0, 0, escala, 0, 0);
    c.globalAlpha = 1;
    c.textAlign = 'left';
    c.fillStyle = color;
    c.fillRect(0, 0, ANCHO, ALTO);
  }

  /** La marca chica arriba: acompaña todo el video. */
  membrete(a = 1, y = 128) {
    if (a <= 0) return;
    const m = 66 / MARCA.alto;
    c.save();
    c.globalAlpha = a;
    c.translate(72, y);
    c.scale(m, m);
    c.fillStyle = CELESTE;
    c.fill(new Path2D(MARCO));
    c.fillStyle = NEGRO;
    c.fill(new Path2D(CASA));
    c.restore();
    const t = 270 / TEXTO.ancho;
    c.save();
    c.globalAlpha = a;
    c.translate(72 + MARCA.ancho * m + 20, y + 33 - (TEXTO.alto * t) / 2);
    c.scale(t, t);
    c.fillStyle = CELESTE;
    c.fill(new Path2D(TEXTO_M));
    c.fillStyle = NEGRO;
    c.fill(new Path2D(TEXTO_RESTO));
    c.restore();
  }

  /** Cuánto falta: un tramo por punto, como en las historias. */
  avance(u: number, partes: [number, number][], hasta: number) {
    const [desde] = partes[0];
    const a = suave(tramo(u, desde - 0.2, desde + 0.4)) * (1 - tramo(u, hasta - 0.3, hasta));
    if (a <= 0) return;
    const aire = 12;
    const w = (936 - aire * (partes.length - 1)) / partes.length;
    c.save();
    c.globalAlpha = a;
    partes.forEach(([ini, fin], i) => {
      const x = 72 + i * (w + aire);
      c.fillStyle = '#dde1e5';
      c.beginPath();
      c.roundRect(x, 224, w, 9, 4.5);
      c.fill();
      const k = tramo(u, ini, fin);
      if (k <= 0) return;
      c.fillStyle = CELESTE;
      c.beginPath();
      c.roundRect(x, 224, Math.max(9, w * k), 9, 4.5);
      c.fill();
    });
    c.restore();
  }

  /** Título grande que ocupa el ancho; una línea va sobre celeste. */
  gancho(u: number, desde: number, hasta: number, texto: string, bajada?: string, y = 262, color = NEGRO) {
    this.zona = { x: 72, y, w: 936 };
    this.titulo(u, desde, hasta, lineas(texto), bajada, color);
  }

  escribir(texto: string, x: number, y: number, peso: number, tam: number, familia: 'Montserrat' | 'Inter', color: string) {
    this.fuente(peso, tam, familia);
    c.fillStyle = color;
    c.fillText(texto, x, y);
  }

  /** Lo que está mal: como un punto, pero con una cruz. */
  problema(u: number, desde: number, hasta: number, titulo: string, frase: string) {
    this.punto(u, desde, hasta, '×', titulo, frase);
  }

  /** Número, título y una o dos frases cortas. */
  punto(u: number, desde: number, hasta: number, n: number | '×' | '✓', titulo: string, frase: string, y = 268) {
    if (u < desde - 0.1 || u > hasta + 0.5) return;
    const sale = partir(tramo(u, hasta - 0.15, hasta + 0.3));
    const k = resorte(u - desde, 0.95, 0.68) * (1 - sale);
    if (k > 0.001) {
      c.save();
      c.translate(72 + 54, y + 54);
      c.scale(k, k);
      c.fillStyle = NEGRO;
      c.beginPath();
      c.roundRect(-54, -54, 108, 108, 14);
      c.fill();
      this.fuente(800, 72, 'Montserrat');
      c.fillStyle = CELESTE;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      if (n === '×') {
        c.strokeStyle = CELESTE;
        c.lineWidth = 15;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-22, -22);
        c.lineTo(22, 22);
        c.moveTo(22, -22);
        c.lineTo(-22, 22);
        c.stroke();
      } else if (n === '✓') {
        c.strokeStyle = CELESTE;
        c.lineWidth = 15;
        c.lineCap = c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(-26, 2);
        c.lineTo(-8, 21);
        c.lineTo(27, -19);
        c.stroke();
      } else c.fillText(String(n), 0, 4);
      c.restore();
    }
    // El título queda al lado del número, tan grande como quepa.
    const x = 72 + 108 + 28;
    this.fuente(800, 100, 'Montserrat', 0.02);
    const tam = Math.min(80, (100 * (1008 - x)) / c.measureText(titulo).width);
    const sube = llegar(tramo(u, desde + 0.08, desde + 0.85));
    c.save();
    c.beginPath();
    c.rect(x - 10, y, ANCHO, 108);
    c.clip();
    this.fuente(800, tam, 'Montserrat', 0.02);
    c.fillStyle = NEGRO;
    c.textBaseline = 'middle';
    c.fillText(titulo, x, y + 58 + 110 * (1 - sube) - 110 * sale);
    c.restore();
    this.frase(u, desde + 0.35, hasta, frase, y + 108 + 48);
  }

  /** Frase de apoyo; lo que va entre asteriscos queda en negrita negra. */
  frase(u: number, desde: number, hasta: number, texto: string, y: number, tam = 44, x = 74) {
    texto.split('|').forEach((linea, i) => {
      const a = suave(tramo(u, desde + i * 0.2, desde + 0.6 + i * 0.2)) * (1 - tramo(u, hasta - 0.1, hasta + 0.25));
      if (a <= 0) return;
      c.save();
      c.globalAlpha = a;
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      let cx = x;
      linea.split('*').forEach((t, j) => {
        this.fuente(j % 2 ? 700 : 500, tam, 'Inter', -0.005);
        c.fillStyle = j % 2 ? NEGRO : GRAFITO;
        c.fillText(t, cx, y + i * tam * 1.32 + 16 * (1 - a));
        cx += c.measureText(t).width;
      });
      c.restore();
    });
  }

  /** La letra de cada alternativa y su dato: "A  15 mm". */
  letra(x: number, y: number, letra: string, dato: string, k: number, resalta = false, claro = BLANCO) {
    if (k <= 0.001) return;
    c.save();
    c.translate(x, y);
    c.globalAlpha = limitar(k * 2);
    c.save();
    c.scale(mezclar(0.4, 1, llegar(limitar(k))), mezclar(0.4, 1, llegar(limitar(k))));
    c.fillStyle = NEGRO;
    c.beginPath();
    c.arc(0, 0, 40, 0, 7);
    c.fill();
    this.fuente(800, 46, 'Montserrat');
    c.fillStyle = BLANCO;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(letra, 0, 3);
    c.restore();
    if (dato) {
      const e = llegar(tramo(k, 0.25, 1));
      c.globalAlpha = limitar(e * 1.5);
      this.fuente(800, 48, 'Montserrat', 0.005);
      const w = c.measureText(dato).width;
      c.fillStyle = resalta ? CELESTE : claro;
      c.beginPath();
      c.roundRect(54, -40, w + 48, 80, 10);
      c.fill();
      c.fillStyle = NEGRO;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(dato, 78 + 20 * (1 - e), 3);
    }
    c.restore();
  }

  /** Señala algo de la imagen: un punto, una línea y su nombre. */
  senal(p: Punto, x: number, y: number, texto: string, k: number, sale = 0, oscuro = false) {
    if (k <= 0 || sale >= 1) return;
    c.save();
    c.globalAlpha = 1 - sale;
    const e = llegar(limitar(k));
    c.strokeStyle = NEGRO;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.lineTo(mezclar(p[0], x, e), mezclar(p[1], y, e));
    c.stroke();
    c.fillStyle = CELESTE;
    c.beginPath();
    c.arc(p[0], p[1], 13 * resorte(k * 2, 0.9, 0.6), 0, 7);
    c.fill();
    c.strokeStyle = NEGRO;
    c.lineWidth = 4;
    c.stroke();
    const a = tramo(k, 0.45, 1);
    if (a > 0) {
      c.globalAlpha = suave(a) * (1 - sale);
      this.fuente(700, 38, 'Inter');
      const w = c.measureText(texto).width + 44;
      const cx = limitar(x, w / 2 + 36, ANCHO - w / 2 - 36);
      c.fillStyle = oscuro ? NEGRO : BLANCO;
      c.shadowColor = 'rgba(20,24,30,0.22)';
      c.shadowBlur = 22 * escala;
      c.shadowOffsetY = 6 * escala;
      c.beginPath();
      c.roundRect(cx - w / 2, y - 34, w, 68, 10);
      c.fill();
      c.shadowColor = 'transparent';
      c.fillStyle = oscuro ? BLANCO : NEGRO;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(texto, cx, y + 2);
    }
    c.restore();
  }

  /** Una medida entre dos puntos ya proyectados. */
  medida(a: Punto, b: Punto, k: number, texto: string, sale = 0, tam = 52) {
    if (k <= 0 || sale >= 1) return;
    c.save();
    c.globalAlpha = 1 - sale;
    const punta: Punto = [mezclar(a[0], b[0], k), mezclar(a[1], b[1], k)];
    this.trazar(a, punta, 1, 8);
    const largo = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const n: Punto = [(-(b[1] - a[1]) / largo) * 24, ((b[0] - a[0]) / largo) * 24];
    for (const q of [a, punta]) this.trazar([q[0] - n[0], q[1] - n[1]], [q[0] + n[0], q[1] + n[1]], 1, 8);
    c.restore();
    if (texto) this.pastilla(texto, (a[0] + punta[0]) / 2, (a[1] + punta[1]) / 2, tam, suave(limitar(k * 3)) * (1 - sale));
  }

  aviso(y: number, a = 1, texto = 'Imagen referencial') {
    if (a <= 0) return;
    if (portada.activa) y = Math.min(y, 1680 - portada.baja - 50);
    c.save();
    c.globalAlpha = a;
    this.fuente(600, 27, 'Inter');
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    const w = c.measureText(texto).width;
    c.fillStyle = 'rgba(255,255,255,0.86)';
    c.beginPath();
    c.roundRect(72, y - 24, w + 32, 48, 8);
    c.fill();
    c.fillStyle = '#565c64';
    c.fillText(texto, 88, y + 1);
    c.restore();
  }

  /** Lista para guardar, con sus tickets. */
  lista(u: number, desde: number, hasta: number, items: string[], y: number, paso = 1, alto = 138) {
    items.forEach((t, i) => {
      const ini = desde + i * paso;
      const k = llegar(tramo(u, ini, ini + 0.8));
      const sale = partir(tramo(u, hasta - 0.2, hasta + 0.3));
      if (k <= 0 || sale >= 1) return;
      const cy = y + i * alto + 40 * (1 - k);
      c.save();
      c.globalAlpha = limitar(k * 1.4) * (1 - sale);
      c.fillStyle = '#f1f4f6';
      c.beginPath();
      c.roundRect(72, cy - alto / 2 + 9, 936, alto - 18, 14);
      c.fill();
      c.fillStyle = CELESTE;
      c.beginPath();
      c.roundRect(98, cy - 32, 64, 64, 12);
      c.fill();
      // El ticket se dibuja solo.
      const m = tramo(u, ini + 0.35, ini + 0.8);
      const pts: Punto[] = [[113, cy + 1], [126, cy + 14], [149, cy - 13]];
      c.strokeStyle = NEGRO;
      c.lineWidth = 9;
      c.lineCap = c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(...pts[0]);
      const [p, q] = [limitar(m * 3), limitar(m * 1.5 - 0.5)];
      if (m > 0) c.lineTo(mezclar(pts[0][0], pts[1][0], p), mezclar(pts[0][1], pts[1][1], p));
      if (q > 0) c.lineTo(mezclar(pts[1][0], pts[2][0], q), mezclar(pts[1][1], pts[2][1], q));
      if (m > 0) c.stroke();
      this.fuente(700, 100, 'Inter');
      const tam = Math.min(47, (100 * 790) / c.measureText(t).width);
      this.fuente(700, tam, 'Inter');
      c.fillStyle = NEGRO;
      c.textBaseline = 'middle';
      c.fillText(t, 194, cy + 2);
      c.restore();
    });
  }

  /** "Guárdalo", con el banderín que Instagram usa para guardar. */
  guardar(u: number, desde: number, hasta: number, texto: string, y: number) {
    const k = llegar(tramo(u, desde, desde + 0.8)) * (1 - tramo(u, hasta - 0.2, hasta + 0.2));
    if (k <= 0) return;
    c.save();
    c.globalAlpha = k;
    this.fuente(700, 46, 'Inter');
    const w = c.measureText(texto).width;
    const x = (ANCHO - w - 62) / 2;
    const s = 1 + 0.16 * Math.max(0, Math.sin((u - desde) * Math.PI)) * tramo(u, desde + 0.8, desde + 1);
    c.translate(x + 19, y);
    c.scale(s, s);
    c.fillStyle = NEGRO;
    c.beginPath();
    c.moveTo(-19, -27);
    c.lineTo(19, -27);
    c.lineTo(19, 27);
    c.lineTo(0, 9);
    c.lineTo(-19, 27);
    c.closePath();
    c.fill();
    c.setTransform(escala, 0, 0, escala, 0, 0);
    c.fillStyle = NEGRO;
    c.textBaseline = 'middle';
    c.fillText(texto, x + 62, y + 2);
    c.restore();
  }

  /** Un globo: la web. */
  private globo(x: number, y: number, r: number) {
    c.strokeStyle = CELESTE;
    c.lineWidth = r * 0.16;
    for (const rx of [r, r * 0.45]) {
      c.beginPath();
      c.ellipse(x, y, rx, r, 0, 0, 7);
      c.stroke();
    }
    for (const dy of [-0.42, 0.42]) {
      const medio = r * Math.sqrt(1 - dy * dy);
      c.beginPath();
      c.moveTo(x - medio, y + dy * r);
      c.lineTo(x + medio, y + dy * r);
      c.stroke();
    }
  }

  /** La marca, sobre blanco. `k` va de 0 a 1 mientras aparece. */
  marca(cx: number, cy: number, alto: number, k: number) {
    if (k <= 0) return;
    const m = alto / MARCA.alto;
    c.save();
    c.translate(cx - (MARCA.ancho * m) / 2, cy);
    c.scale(m, m);
    // El marco baja y la casa sube: se encuentran.
    c.globalAlpha = limitar(k * 1.6);
    c.fillStyle = CELESTE;
    c.translate(0, -70 * (1 - k));
    c.fill(new Path2D(MARCO));
    c.translate(0, 150 * (1 - k));
    c.fillStyle = NEGRO;
    c.fill(new Path2D(CASA));
    c.restore();
    const t = (alto * 1.94) / TEXTO.ancho;
    c.save();
    c.globalAlpha = suave(tramo(k, 0.45, 1));
    c.translate(cx - (TEXTO.ancho * t) / 2, cy + alto * 1.16);
    c.scale(t, t);
    c.fillStyle = CELESTE;
    c.fill(new Path2D(TEXTO_M));
    c.fillStyle = NEGRO;
    c.fill(new Path2D(TEXTO_RESTO));
    c.restore();
  }

  /** Cierre claro: logo, qué hacer ahora y dónde. Con `aLaWeb`, el botón lleva a la web en vez de WhatsApp. */
  final(u: number, desde: number, titulo: string, llamado: string, aLaWeb = false) {
    if (u < desde - 0.6) return;
    const tapa = llegar(tramo(u, desde - 0.5, desde + 0.3));
    c.save();
    c.fillStyle = CELESTE;
    c.fillRect(0, ALTO * (1 - tapa), ANCHO, ALTO);
    c.fillStyle = BLANCO;
    const blanco = llegar(tramo(u, desde - 0.3, desde + 0.5));
    c.fillRect(0, ALTO * (1 - blanco), ANCHO, ALTO);
    c.restore();
    this.marca(ANCHO / 2, 330, 330, llegar(tramo(u, desde + 0.1, desde + 1)));
    const entra = (d: number) => llegar(tramo(u, desde + 0.6 + d, desde + 1.5 + d));
    // Título
    let y = 905;
    lineas(titulo).forEach((l, i, todas) => {
      const k = entra(i * 0.15);
      this.fuente(800, 100, 'Montserrat', 0.02);
      const tam = Math.min(78, ...todas.map((t) => (100 * 880) / c.measureText(t.texto).width));
      this.fuente(800, tam, 'Montserrat', 0.02);
      const w = c.measureText(l.texto).width;
      c.save();
      c.globalAlpha = k;
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      if (l.resalta) {
        c.fillStyle = CELESTE;
        c.fillRect((ANCHO - w) / 2 - 22, y - tam * 0.62, (w + 44) * k, tam * 1.24);
      }
      c.fillStyle = NEGRO;
      c.fillText(l.texto, (ANCHO - w) / 2, y + 30 * (1 - k) + 3);
      c.restore();
      y += tam * 1.36;
    });
    // WhatsApp
    let k = entra(0.4);
    y = 1210;
    const late = 1 + 0.018 * Math.sin((u - desde) * Math.PI) * tramo(u, desde + 2, desde + 2.5);
    c.save();
    c.globalAlpha = limitar(k * 1.5);
    c.translate(ANCHO / 2, y + 50 * (1 - k));
    c.scale(late, late);
    c.fillStyle = NEGRO;
    c.beginPath();
    c.roundRect(-410, -78, 820, 156, 78);
    c.fill();
    c.save();
    if (aLaWeb) this.globo(-410 + 100, 0, 39);
    else {
      c.translate(-410 + 56, -48);
      c.scale(96 / 24, 96 / 24);
      c.fillStyle = CELESTE;
      c.fill(ICONO_WHATSAPP);
    }
    c.restore();
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    this.fuente(600, 35, 'Inter');
    c.fillStyle = '#d6dade';
    c.fillText(llamado, aLaWeb ? -248 : -226, -37);
    const destino = aLaWeb ? WEB : WHATSAPP_VISIBLE;
    this.fuente(800, 64, 'Montserrat');
    this.fuente(800, Math.min(64, (64 * 606) / c.measureText(destino).width), 'Montserrat');
    c.fillStyle = BLANCO;
    c.fillText(destino, aLaWeb ? -250 : -228, aLaWeb ? 21 : 23);
    c.restore();
    // Instagram y dónde trabajan
    k = entra(0.7);
    c.save();
    c.globalAlpha = k;
    this.fuente(700, 50, 'Montserrat', 0.01);
    const texto = `@${INSTAGRAM}`;
    const largo = c.measureText(texto).width;
    y = 1368 + 30 * (1 - k);
    const ix = ANCHO / 2 - (largo + 74) / 2;
    c.strokeStyle = c.fillStyle = NEGRO;
    c.lineWidth = 5.5;
    c.beginPath();
    c.roundRect(ix, y - 27, 54, 54, 16);
    c.stroke();
    c.beginPath();
    c.arc(ix + 27, y, 12.5, 0, 7);
    c.stroke();
    c.beginPath();
    c.arc(ix + 41.5, y - 14.5, 3.6, 0, 7);
    c.fill();
    c.textBaseline = 'middle';
    c.fillText(texto, ix + 76, y + 2);
    c.globalAlpha = entra(0.9);
    c.textAlign = 'center';
    this.fuente(500, 36, 'Inter');
    c.fillStyle = '#565c64';
    const pie = aLaWeb ? ['El enlace está en nuestro perfil', 'Cocinas y clósets a medida, en todo Santiago'] : ['Cocinas y clósets a medida', 'Todo Santiago y alrededores'];
    if (aLaWeb) {
      this.fuente(700, 40, 'Inter');
      c.fillStyle = NEGRO;
    }
    c.fillText(pie[0], ANCHO / 2, 1462);
    this.fuente(500, 36, 'Inter');
    c.fillStyle = '#565c64';
    c.fillText(pie[1], ANCHO / 2, aLaWeb ? 1520 : 1512);
    c.restore();
  }
}

/** Recorta un rectángulo y corre el origen, para dibujar un panel aparte. */
export function recorte(x: number, y: number, w: number, h: number, dibujo: () => void) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  dibujo();
  c.restore();
}
export type Proyecta = (p: Vector3) => Punto;
