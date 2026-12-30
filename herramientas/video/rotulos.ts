/** Textos, cotas y cierre: todo lo que va dibujado encima de la imagen 3D. */
import { Vector3 } from 'three';
import { INSTAGRAM, WHATSAPP_VISIBLE } from '../../src/lib/contacto';
import { melamina } from '../../src/lib/materiales';
import { BARRIDO, COLORES, E, limitar, llegar, medidas, mezclar, partir, suave, tramo } from './guion';

const CELESTE = '#17D4DF';
const NEGRO = '#0b0c0e';
const GRAFITO = '#333840';
const BLANCO = '#ffffff';
export const ICONO_WHATSAPP = new Path2D('M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z');

type Proyeccion = (p: Vector3) => [number, number];
type Linea = { texto: string; resalta?: boolean };
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

export class Rotulos {
  protected parado: boolean;
  /** Columna del texto. Deja libres los bordes que tapan los botones de Instagram y TikTok. */
  protected zona: { x: number; y: number; w: number };

  constructor(
    protected c: CanvasRenderingContext2D,
    protected ancho: number,
    protected alto: number,
    protected escala: number,
  ) {
    this.parado = alto > ancho;
    this.zona = this.parado ? { x: 72, y: 270, w: 936 } : { x: 110, y: 330, w: 690 };
  }

  protected fuente(peso: number, tam: number, familia: 'Montserrat' | 'Inter', aire = 0) {
    this.c.font = `${peso} ${tam}px ${familia}`;
    this.c.letterSpacing = `${(aire * tam).toFixed(2)}px`;
  }

  /** Un título de una o dos líneas: cada línea sube desde abajo de un borde invisible, y la destacada va sobre celeste. */
  protected titulo(u: number, desde: number, hasta: number, lineas: Linea[], bajada?: string, color = NEGRO) {
    if (u < desde || u > hasta + 0.5) return;
    const { c, zona } = this;
    const aire = 0.035;
    // Todas las líneas del mismo tamaño: el más grande que quepa.
    this.fuente(800, 100, 'Montserrat', aire);
    const largo = Math.max(...lineas.map((l) => c.measureText(l.texto).width + (l.resalta ? 44 : 0)));
    const tam = Math.min(this.parado ? 104 : 84, (100 * zona.w) / largo);
    const paso = tam * 1.3;
    lineas.forEach((l, i) => {
      const entra = llegar(tramo(u, desde + i * 0.22, desde + i * 0.22 + 0.9));
      const sale = partir(tramo(u, hasta - 0.1 + i * 0.08, hasta + 0.35 + i * 0.08));
      const y = zona.y + i * paso;
      this.fuente(800, tam, 'Montserrat', aire);
      const w = c.measureText(l.texto).width - aire * tam;
      c.save();
      c.beginPath();
      c.rect(zona.x - 30, y - 4, this.ancho, paso - 2);
      c.clip();
      if (l.resalta) {
        const barra = llegar(tramo(u, desde + 0.1, desde + 0.75));
        c.fillStyle = CELESTE;
        c.fillRect(zona.x + (w + 44) * sale, y, (w + 44) * barra * (1 - sale), paso - 10);
      }
      c.fillStyle = l.resalta ? NEGRO : color;
      c.textBaseline = 'middle';
      c.fillText(l.texto, zona.x + (l.resalta ? 22 : 0), y + (paso - 10) / 2 + tam * 0.03 + paso * (1 - entra) - paso * sale);
      c.restore();
    });
    if (bajada) {
      const a = suave(tramo(u, desde + 0.7, desde + 1.3)) * (1 - tramo(u, hasta - 0.1, hasta + 0.25));
      c.globalAlpha = a;
      this.fuente(600, this.parado ? 42 : 34, 'Inter');
      c.fillStyle = color === NEGRO ? GRAFITO : color;
      c.textBaseline = 'middle';
      c.fillText(bajada, zona.x + 2, zona.y + lineas.length * paso + (this.parado ? 42 : 34) + 14 * (1 - a));
      c.globalAlpha = 1;
    }
  }

  /** Un velo claro detrás del título, para que se lea sobre los muebles. */
  protected velo(u: number, desde: number, hasta: number, color: string) {
    const a = suave(tramo(u, desde, desde + 0.8)) * (1 - tramo(u, hasta, hasta + 0.4));
    if (a <= 0) return;
    const { c, zona } = this;
    const g = this.parado ? c.createLinearGradient(0, 0, 0, zona.y + 640) : c.createLinearGradient(0, 0, zona.x + zona.w + 260, 0);
    for (const [k, o] of [[0, 0.86], [0.5, 0.8], [0.72, 0.5], [0.88, 0.16], [1, 0]]) g.addColorStop(k, `rgba(${color},${o * a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, this.ancho, this.alto);
  }

  protected trazar(a: [number, number], b: [number, number], k: number, grosor = 6, color = CELESTE) {
    if (k <= 0) return;
    const { c } = this;
    c.strokeStyle = color;
    c.lineWidth = grosor;
    c.lineCap = 'butt';
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(mezclar(a[0], b[0], k), mezclar(a[1], b[1], k));
    c.stroke();
  }

  protected pastilla(texto: string, x: number, y: number, tam: number, a = 1) {
    if (a <= 0) return;
    const { c } = this;
    c.globalAlpha = a;
    this.fuente(700, tam, 'Montserrat', 0.01);
    c.fontVariantCaps = 'normal';
    const w = c.measureText(texto).width + tam * 1.1;
    const h = tam * 1.62;
    c.fillStyle = NEGRO;
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2, w, h, 8);
    c.fill();
    c.fillStyle = BLANCO;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(texto, x, y + tam * 0.04);
    c.textAlign = 'left';
    c.globalAlpha = 1;
  }

  /** Cota entre dos puntos de la escena, con sus topes y su número. */
  protected cota(p: Proyeccion, a: Vector3, b: Vector3, k: number, texto: string, salir = 0) {
    if (k <= 0 || salir >= 1) return;
    const { c } = this;
    c.save();
    c.globalAlpha = 1 - salir;
    const [pa, pb] = [p(a), p(b)];
    const punta: [number, number] = [mezclar(pa[0], pb[0], k), mezclar(pa[1], pb[1], k)];
    this.trazar(pa, punta, 1);
    const largo = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) || 1;
    const n: [number, number] = [(-(pb[1] - pa[1]) / largo) * 20, ((pb[0] - pa[0]) / largo) * 20];
    for (const q of [pa, punta]) this.trazar([q[0] - n[0], q[1] - n[1]], [q[0] + n[0], q[1] + n[1]], 1);
    c.restore();
    const tam = this.parado ? 44 : 36;
    this.fuente(700, tam, 'Montserrat', 0.01);
    // El número nunca se sale del cuadro.
    const medio = c.measureText(texto).width / 2 + tam * 0.55 + 36;
    this.pastilla(texto, limitar((pa[0] + punta[0]) / 2, medio, this.ancho - medio), (pa[1] + punta[1]) / 2, tam, suave(limitar(k * 4)) * (1 - salir));
  }

  /** El dibujo del clóset en el aire, antes de que existan las piezas. */
  private boceto(u: number, p: Proyeccion) {
    const k = tramo(u, 1.7, 4);
    const sale = suave(tramo(u, 6.4, 7.4));
    if (k <= 0 || sale >= 1) return;
    const [w, h, d] = [1.2, 2.4, 0.6];
    const { c } = this;
    c.save();
    c.globalAlpha = 1 - sale;
    const lineas: [Vector3, Vector3, number][] = [
      [v(-w, 0, d), v(-w, h, d), 0],
      [v(-w, h, d), v(w, h, d), 0.18],
      [v(w, h, d), v(w, 0, d), 0.42],
      [v(w, 0, d), v(-w, 0, d), 0.5],
      [v(-w, h, d), v(-w, h, 0), 0.2],
      [v(w, h, d), v(w, h, 0), 0.45],
      [v(-w, h, 0), v(w, h, 0), 0.4],
      [v(w, h, 0), v(w, 0, 0), 0.6],
      [v(w, 0, 0), v(w, 0, d), 0.7],
    ];
    for (let i = 1; i < 6; i++) lineas.push([v(-w + 0.4 * i, h, d), v(-w + 0.4 * i, 0.1, d), 0.35 + i * 0.07]);
    lineas.push([v(-w, 0.1, d), v(w, 0.1, d), 0.55]);
    lineas.forEach(([a, b, ini], i) => this.trazar(p(a), p(b), llegar(tramo(k, ini * 0.8, ini * 0.8 + 0.4)), i < 9 ? 6 : 3.5));
    c.restore();
  }

  private colores(u: number) {
    const [desde, hasta] = [E.colores, E.interior];
    if (u < desde || u > hasta + 0.4) return;
    let i = 0;
    COLORES.forEach((x, j) => { if (u >= x.u) i = j; });
    const { c } = this;
    const m = melamina(COLORES[i].color)!;
    const k = llegar(tramo(u, COLORES[i].u + 0.15, COLORES[i].u + 0.8));
    const a = suave(tramo(u, desde, desde + 0.5)) * (1 - tramo(u, hasta, hasta + 0.3));
    const [x, y, lado] = this.parado ? [84, 1430, 104] : [110, 640, 92];
    c.save();
    c.globalAlpha = a;
    // Ficha blanca con la muestra y el nombre: se lee sobre cualquier color de mueble.
    this.fuente(700, this.parado ? 50 : 42, 'Montserrat', 0.01);
    const nombre = (n: number) => c.measureText(melamina(COLORES[Math.max(0, n)].color)!.nombre).width;
    const largo = mezclar(i ? nombre(i - 1) : nombre(i), nombre(i), suave(tramo(u, COLORES[i].u, COLORES[i].u + 0.6)));
    c.fillStyle = BLANCO;
    c.shadowColor = 'rgba(30,24,16,0.28)';
    c.shadowBlur = 30 * this.escala;
    c.shadowOffsetY = 10 * this.escala;
    c.beginPath();
    c.roundRect(x - 12, y - 12, lado + 24 + largo + 58, lado + 24, 10);
    c.fill();
    c.shadowColor = 'transparent';
    const antes = melamina(COLORES[Math.max(0, i - 1)].color)!;
    c.fillStyle = antes.hex!;
    c.fillRect(x, y, lado, lado);
    c.fillStyle = m.hex!;
    c.fillRect(x, y, lado * suave(tramo(u, COLORES[i].u, COLORES[i].u + BARRIDO)), lado);
    c.beginPath();
    c.rect(x + lado, y - 10, largo + 58, lado + 20);
    c.clip();
    c.textBaseline = 'middle';
    c.globalAlpha = a * k;
    this.fuente(500, this.parado ? 32 : 28, 'Inter');
    c.fillStyle = GRAFITO;
    c.fillText('Melamina', x + lado + 34, y + 26);
    this.fuente(700, this.parado ? 50 : 42, 'Montserrat', 0.01);
    c.fillStyle = NEGRO;
    c.fillText(m.nombre, x + lado + 32, y + 76 + 30 * (1 - k));
    c.restore();
  }

  private referencial(u: number) {
    if (u >= E.cierre) return;
    const { c } = this;
    this.fuente(600, this.parado ? 28 : 24, 'Inter');
    const [x, y] = this.parado ? [72, u >= E.celular ? 214 : 1600] : [110, 1010];
    const w = c.measureText('Imagen referencial').width;
    c.textBaseline = 'middle';
    c.fillStyle = 'rgba(20,23,28,0.62)';
    c.beginPath();
    c.roundRect(x, y - 25, w + 36, 50, 8);
    c.fill();
    c.fillStyle = BLANCO;
    c.fillText('Imagen referencial', x + 18, y + 1);
  }

  protected cierre(u: number, titulo = 'DISEÑA EL TUYO EN 3D') {
    if (u < E.cierre) return;
    const { c } = this;
    const [x, w] = this.parado ? [this.ancho / 2, 800] : [1330, 800];
    const base = this.parado ? 1172 : 330;
    c.save();
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    const entra = (d: number) => llegar(tramo(u, 43.9 + d, 44.8 + d));
    // Título
    let k = entra(0);
    c.globalAlpha = k;
    this.fuente(800, 62, 'Montserrat', 0.035);
    c.fillStyle = BLANCO;
    c.fillText(titulo, x, base + 40 * (1 - k));
    // WhatsApp
    k = entra(0.3);
    const late = 1 + 0.02 * Math.sin((u - 45) * Math.PI) * tramo(u, 45, 45.5);
    c.globalAlpha = limitar(k * 1.5);
    c.save();
    c.translate(x, base + 140 + 50 * (1 - k));
    c.scale(late, late);
    c.fillStyle = CELESTE;
    c.beginPath();
    c.roundRect(-w / 2, -76, w, 152, 76);
    c.fill();
    c.save();
    c.translate(-w / 2 + 58, -47);
    c.scale(94 / 24, 94 / 24);
    c.fillStyle = NEGRO;
    c.fill(ICONO_WHATSAPP);
    c.restore();
    c.textAlign = 'left';
    this.fuente(600, 34, 'Inter');
    c.fillStyle = NEGRO;
    c.fillText('Cotiza por WhatsApp', -w / 2 + 184, -36);
    this.fuente(800, 64, 'Montserrat');
    c.fillText(WHATSAPP_VISIBLE, -w / 2 + 182, 22);
    c.restore();
    // Instagram
    k = entra(0.6);
    c.globalAlpha = k;
    this.fuente(700, 50, 'Montserrat', 0.01);
    const texto = `@${INSTAGRAM}`;
    const largo = c.measureText(texto).width;
    const y = base + 292 + 40 * (1 - k);
    const ix = x - (largo + 74) / 2;
    c.strokeStyle = CELESTE;
    c.fillStyle = CELESTE;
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
    c.fillStyle = BLANCO;
    c.textAlign = 'left';
    c.fillText(texto, ix + 76, y + 2);
    // Dónde
    k = entra(0.9);
    c.globalAlpha = k * 0.92;
    c.textAlign = 'center';
    this.fuente(500, 34, 'Inter');
    c.fillText('Clósets y cocinas a medida', x, base + 378);
    c.fillText('en Santiago y alrededores', x, base + 424);
    c.restore();
  }

  /** La portada para la grilla de Instagram: una imagen fija con su propio título. */
  portada() {
    this.c.setTransform(this.escala, 0, 0, this.escala, 0, 0);
    this.velo(25, 20, 30, '236,231,223');
    this.titulo(25, 20, 30, [{ texto: 'DISEÑA TU' }, { texto: 'CLÓSET EN 3D', resalta: true }], 'Hecho a la medida de tu espacio');
    this.referencial(0);
  }

  dibujar(u: number, p: Proyeccion) {
    const { c } = this;
    c.setTransform(this.escala, 0, 0, this.escala, 0, 0);
    c.textAlign = 'left';

    // Muro vacío: la huincha y el boceto.
    if (u < 8) {
      const k = suave(tramo(u, 0.25, 1.9));
      this.boceto(u, p);
      this.cota(p, v(-1.2, 2.56, 0.6), v(1.2, 2.56, 0.6), k, `${Math.round(240 * k)} cm`, suave(tramo(u, 4.6, 5.4)));
    }
    // A la medida: el número sigue al mueble.
    if (u > 9.6 && u < 16.4) {
      const m = medidas(u);
      const [w, h] = [m.ancho / 200, m.alto / 100];
      const k = suave(tramo(u, 9.7, 10.4));
      const sale = suave(tramo(u, 15.7, 16.2));
      this.cota(p, v(-w, h + 0.15, 0.6), v(w, h + 0.15, 0.6), k, `${Math.round(m.ancho)} cm`, sale);
      this.cota(p, v(-w - 0.12, 0, 0.6), v(-w - 0.12, h, 0.6), k, `${Math.round(m.alto)} cm`, sale);
    }

    this.titulo(u, -1.2, 3.7, [{ texto: '¿QUÉ HARÍAS' }, { texto: 'CON ESTE MURO?', resalta: true }]);
    this.titulo(u, 4.2, 9.4, [{ texto: 'LO DISEÑAMOS' }, { texto: 'PIEZA POR PIEZA', resalta: true }]);
    this.titulo(u, 10, 15.6, [{ texto: 'SE ADAPTA' }, { texto: 'A TU ESPACIO', resalta: true }], 'Tú das las medidas');
    this.titulo(u, 16.1, 22.8, [{ texto: '49 COLORES' }, { texto: 'PARA ELEGIR', resalta: true }], 'Y la manilla que más te guste');
    this.colores(u);
    this.velo(u, 23.6, 29.1, '236,231,223');
    this.titulo(u, 24, 29.1, [{ texto: 'POR DENTRO,' }, { texto: 'A TU MANERA', resalta: true }], 'Cajones, barras, repisas y luz LED');
    this.velo(u, 30.2, 35.1, '236,231,223');
    this.titulo(u, 30.5, 35.1, [{ texto: 'Y TAMBIÉN' }, { texto: 'TU COCINA', resalta: true }], 'Muebles, cubierta y manillas');
    this.titulo(u, 36.4, 41.1, [{ texto: 'DISÉÑALO TÚ' }, { texto: 'EN EL CELULAR', resalta: true }], 'En 3D, con tu rango de precio al instante', BLANCO);
    this.cierre(u);
    this.referencial(u);
  }
}
