import { coloresExtra, nombreMelamina, textoCubierta } from '../../lib/consulta';
import { textoTirador } from '../../lib/materiales';
import type { Estado } from './estado';

const colores = (o: { color: string; colorAereos?: string; colorCuerpo?: string }) =>
  [nombreMelamina(o.color), ...coloresExtra(o).map((c) => `${c.parte} ${c.nombre}`)].join(', ');

/** Lo que dice al pie de la imagen: medidas, colores, cubierta y manilla. Sin precio. */
export function resumenDiseno(e: Estado): string[] {
  if (e.mueble === 'closet') {
    const o = e.closet;
    return [`Clóset de ${o.anchoCm} × ${o.altoCm} × ${o.fondoCm} cm`, colores(o), textoTirador(o.tirador)];
  }
  const o = e.cocina;
  return [
    o.forma === 'L' ? `Cocina en L de ${o.muroACm} + ${o.muroBCm} cm` : `Cocina lineal de ${o.muroACm} cm`,
    colores(o.aereos ? o : { ...o, colorAereos: undefined }),
    `Cubierta ${textoCubierta(o.cubierta)}`,
    textoTirador(o.tirador),
  ];
}

/** Agrega al render una franja con el nombre, el resumen y el rótulo de imagen referencial. */
function componer(render: HTMLCanvasElement, lineas: string[]): HTMLCanvasElement {
  const w = render.width;
  const margen = Math.round(w * 0.035);
  const renglon = Math.round(w * 0.026);
  const pie = margen * 2 + renglon * 1.5 * lineas.length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = render.height + pie;
  const x = c.getContext('2d')!;
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(render, 0, 0);
  const letra = '"Montserrat Variable", Montserrat, "Helvetica Neue", Arial, sans-serif';
  x.textBaseline = 'top';
  lineas.forEach((l, i) => {
    x.font = `${i === 0 ? 700 : 500} ${renglon}px ${letra}`;
    x.fillStyle = i === 0 ? '#000000' : '#333840';
    x.fillText(l, margen, render.height + margen + i * renglon * 1.5, w * 0.66);
  });
  x.textAlign = 'right';
  x.font = `700 ${renglon}px ${letra}`;
  x.fillStyle = '#000000';
  x.fillText('MAVIMUEBLES', w - margen, render.height + margen);
  x.font = `500 ${Math.round(renglon * 0.8)}px ${letra}`;
  x.fillStyle = '#737373';
  x.fillText('Imagen referencial', w - margen, render.height + margen + renglon * 1.5);
  return c;
}

/** En el celular abre el menú de compartir (WhatsApp, Fotos…); en el computador, descarga el archivo. */
export async function guardarImagen(render: HTMLCanvasElement, e: Estado, boton: HTMLButtonElement) {
  const texto = boton.textContent;
  boton.disabled = true;
  try {
    const lienzo = componer(render, resumenDiseno(e));
    const blob = await new Promise<Blob | null>((r) => lienzo.toBlob(r, 'image/jpeg', 0.92));
    if (!blob) throw new Error('no se pudo crear la imagen');
    const archivo = new File([blob], `mavimuebles-${e.mueble}.jpg`, { type: 'image/jpeg' });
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
    console.error('[configurador] No se pudo guardar la imagen', error);
    boton.textContent = 'No se pudo guardar';
    setTimeout(() => (boton.textContent = texto), 3000);
  } finally {
    boton.disabled = false;
  }
}
