/** Lo común a los videos que muestran renders ya hechos: cargarlos, encuadrarlos y pasar de uno a otro. */
import { ANCHO, c, carpeta, CELESTE } from './pagina';

export async function foto(ruta: string) {
  const r = await fetch(`${carpeta}/${ruta}`);
  if (!r.ok || !r.headers.get('content-type')?.startsWith('image')) throw new Error(`falta la imagen ${ruta}`);
  return createImageBitmap(await r.blob());
}

/** Llena el rectángulo con la parte de la foto que parte en `arriba` (0 a 1), con un acercamiento suave. */
export function encuadrar(im: ImageBitmap, y: number, h: number, arriba: number, zoom = 1, fx = 0.5) {
  const e = (ANCHO / im.width) * zoom;
  const w = im.width * e;
  const alto = im.height * e;
  const cy = (arriba * im.height * ANCHO) / im.width + h / 2; // centro de lo que se ve, sin acercar
  c.save();
  c.beginPath();
  c.rect(0, y, ANCHO, h);
  c.clip();
  c.drawImage(im, -(w - ANCHO) * fx, y + h / 2 - cy * zoom, w, alto);
  c.restore();
}

/** Muestra `nueva` sobre `vieja` hasta donde va la línea celeste. */
export function pasar(k: number, y: number, h: number, vieja: () => void, nueva: () => void) {
  if (k < 1) vieja();
  if (k <= 0) return;
  c.save();
  c.beginPath();
  c.rect(0, y, ANCHO * k, h);
  c.clip();
  nueva();
  c.restore();
  if (k < 1) {
    c.fillStyle = CELESTE;
    c.fillRect(ANCHO * k - 6, y, 12, h);
  }
}
