/**
 * Los videos explicativos. `?cual=` elige el video; se filman con herramientas/video/filmar.mjs (ver LEEME.md).
 * Cada video es un módulo que exporta su duración, sus sonidos y cómo se dibuja en cada pulso.
 */
import { CUADROS, PULSO, type Golpe } from '../video/guion';
import { ALTO, ANCHO, c, lienzo, portada } from './pagina';

export type Video = {
  pulsos: number;
  /** Pulsos del final, desde que cae la música. */
  cola: number;
  golpes: Golpe[];
  transpone: number;
  dibujo?: (number | null)[];
  preparar?: () => Promise<void>;
  dibujar: (u: number) => void | Promise<void>;
  /** Pulso que sirve de portada. */
  portada: number;
};

const VIDEOS: Record<string, () => Promise<{ video: Video }>> = {
  costo: () => import('./costo'),
  medidas: () => import('./medidas'),
  closet: () => import('./closet'),
  casa: () => import('./casa'),
  color: () => import('./color'),
  disena: () => import('./disena'),
  chica: () => import('./adivina').then((m) => ({ video: m.capitulos.chica })),
  mediana: () => import('./adivina').then((m) => ({ video: m.capitulos.mediana })),
  grande: () => import('./adivina').then((m) => ({ video: m.capitulos.grande })),
};

const cual = new URLSearchParams(location.search).get('cual') ?? 'costo';
await Promise.all(['800 100px Montserrat', '700 50px Montserrat', '500 30px Inter', '600 30px Inter', '700 30px Inter'].map((f) => document.fonts.load(f, 'AÑ¿')));
const { video } = await VIDEOS[cual]();
await video.preparar?.();

Object.assign(window, {
  ficha: { cuadros: Math.round(video.pulsos * PULSO * CUADROS), porSegundo: CUADROS, ancho: ANCHO, alto: ALTO, pulso: PULSO, duracion: video.pulsos * PULSO, cola: video.cola, golpes: video.golpes, transpone: video.transpone, dibujo: video.dibujo, portada: Math.round(video.portada * PULSO * CUADROS) },
  async seek(cuadro: number, calidad = 0.97, dePortada = false) {
    portada.activa = dePortada;
    await video.dibujar(cuadro / CUADROS / PULSO);
    if (dePortada) {
      const copia = await createImageBitmap(lienzo);
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, ANCHO, ALTO);
      c.drawImage(copia, 0, portada.baja, ANCHO, ALTO);
    }
    const blob = await new Promise<Blob>((ok) => lienzo.toBlob((b) => ok(b!), 'image/jpeg', calidad));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(s);
  },
});
