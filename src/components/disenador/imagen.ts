import type { Diseno } from '../../lib/disenador/diseno';
import { resumenCorto } from '../../lib/disenador/texto';

/** Agrega al render una franja con el nombre, el resumen y el rótulo de imagen referencial. */
function componer(render: HTMLCanvasElement, lineas: string[]): HTMLCanvasElement {
  const w = render.width;
  const margen = Math.round(w * 0.035);
  const renglon = Math.round(w * 0.026);
  const c = document.createElement('canvas');
  const letra = '"Montserrat Variable", Montserrat, "Helvetica Neue", Arial, sans-serif';
  const x = c.getContext('2d')!;
  // El nombre va solo en su renglón: junto a las medidas no cabe y la letra salía apretada.
  lineas = lineas.flatMap((l, i) => (i === 0 ? l.split(/: (.*)/s).filter(Boolean) : [l])).map((l) => l[0].toUpperCase() + l.slice(1));
  const pie = margen * 2 + renglon * 1.5 * lineas.length;
  c.width = w;
  c.height = render.height + pie;
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(render, 0, 0);
  x.textBaseline = 'top';
  lineas.forEach((l, i) => {
    x.font = `${i === 0 ? 700 : 500} ${renglon}px ${letra}`;
    x.fillStyle = i === 0 ? '#000000' : '#333840';
    x.fillText(l, margen, render.height + margen + i * renglon * 1.5, i === 1 ? w - 2 * margen : w * 0.5);
  });
  x.textAlign = 'right';
  x.font = `700 ${renglon}px ${letra}`;
  x.fillStyle = '#000000';
  x.fillText('MAVIMUEBLES', w - margen, render.height + margen);
  x.font = `500 ${Math.round(renglon * 0.8)}px ${letra}`;
  x.fillStyle = '#737373';
  // Al pie, donde los renglones son más cortos.
  x.fillText('Imagen referencial.', w - margen, render.height + margen + renglon * 1.5 * (lineas.length - 2));
  x.fillText('Artefactos y decoración no incluidos.', w - margen, render.height + margen + renglon * 1.5 * (lineas.length - 1));
  return c;
}

/** En el celular abre el menú de compartir (WhatsApp, Fotos…); en el computador, descarga el archivo. */
export async function guardarImagen(render: HTMLCanvasElement, d: Diseno, boton: HTMLButtonElement) {
  const rotulo = boton.querySelector('span') ?? boton;
  const texto = rotulo.textContent;
  boton.disabled = true;
  try {
    const lienzo = componer(render, resumenCorto(d));
    const blob = await new Promise<Blob | null>((r) => lienzo.toBlob(r, 'image/jpeg', 0.92));
    if (!blob) throw new Error('no se pudo crear la imagen');
    const archivo = new File([blob], `mavimuebles-${d.tipo}.jpg`, { type: 'image/jpeg' });
    const tactil = matchMedia('(pointer: coarse)').matches;
    if (tactil && navigator.canShare?.({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], title: 'Mi diseño en MaviMuebles' });
        return;
      } catch (error) {
        if ((error as DOMException).name === 'AbortError') return; // la persona cerró el menú
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = archivo.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  } catch (error) {
    console.error('[disenador] No se pudo guardar la imagen', error);
    rotulo.textContent = 'No se pudo guardar';
    setTimeout(() => (rotulo.textContent = texto), 3000);
  } finally {
    boton.disabled = false;
  }
}
