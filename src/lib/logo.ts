import { CASA, MARCA, MARCO, TEXTO, TEXTO_M, TEXTO_RESTO } from './logo-trazos';

export type VarianteLogo = 'oscuro' | 'claro' | 'icono';
export type FormaLogo = 'vertical' | 'horizontal';

export interface OpcionesLogo {
  variante: VarianteLogo;
  /** Disposición del texto respecto de la casa. El ícono ignora esta opción. */
  forma?: FormaLogo;
  /** Si va dentro de un enlace con nombre propio, se oculta a los lectores de pantalla. */
  decorativo?: boolean;
  /** Color de la casa del ícono (por defecto grafito). */
  colorIcono?: string;
  class?: string;
}

const CELESTE = '#17D4DF';
const BLANCO = '#FFFFFF';
const GRAFITO = '#333840';

const n = (v: number) => Number(v.toFixed(2));

/** Proporciones medidas en el logo original (public/logo/logo-negro-blanco.jpg). */
const VERTICAL = { altoMayuscula: 47, separacion: 51 };
/** Logo horizontal para la cabecera: texto más grande respecto de la casa. */
const HORIZONTAL = { altoMayuscula: 96, separacion: 84 };

function marca(colorCasa: string, x = 0, y = 0): string {
  const mover = x || y ? ` transform="translate(${n(x)} ${n(y)})"` : '';
  return (
    `<g${mover}>` +
    `<path data-parte="marco" fill="${CELESTE}" d="${MARCO}"/>` +
    `<path data-parte="casa" fill="${colorCasa}" d="${CASA}"/>` +
    `</g>`
  );
}

function texto(colorTexto: string, x: number, y: number, altoMayuscula: number): string {
  const escala = altoMayuscula / TEXTO.alto;
  return (
    `<g transform="translate(${n(x)} ${n(y)}) scale(${n(escala * 1000) / 1000})">` +
    `<path data-parte="m" fill="${CELESTE}" d="${TEXTO_M}"/>` +
    `<path data-parte="texto" fill="${colorTexto}" d="${TEXTO_RESTO}"/>` +
    `</g>`
  );
}

export function svgLogo(o: OpcionesLogo): string {
  const color = o.variante === 'oscuro' ? BLANCO : GRAFITO;
  let ancho: number;
  let alto: number;
  let cuerpo: string;

  if (o.variante === 'icono') {
    ancho = MARCA.ancho;
    alto = MARCA.alto;
    cuerpo = marca(o.colorIcono ?? GRAFITO);
  } else if ((o.forma ?? 'vertical') === 'horizontal') {
    const h = HORIZONTAL;
    const anchoTexto = (TEXTO.ancho * h.altoMayuscula) / TEXTO.alto;
    ancho = MARCA.ancho + h.separacion + anchoTexto;
    alto = MARCA.alto;
    // El texto se centra en la altura de la casa (sin contar el marco).
    const centroCasa = (MARCA.alto + 120) / 2;
    cuerpo =
      marca(color) + texto(color, MARCA.ancho + h.separacion, centroCasa - h.altoMayuscula / 2, h.altoMayuscula);
  } else {
    const v = VERTICAL;
    const anchoTexto = (TEXTO.ancho * v.altoMayuscula) / TEXTO.alto;
    ancho = Math.max(anchoTexto, MARCA.ancho);
    alto = MARCA.alto + v.separacion + v.altoMayuscula;
    cuerpo =
      marca(color, (ancho - MARCA.ancho) / 2) +
      texto(color, (ancho - anchoTexto) / 2, MARCA.alto + v.separacion, v.altoMayuscula);
  }

  const accesible = o.decorativo
    ? ' aria-hidden="true" focusable="false"'
    : ' role="img" aria-label="MaviMuebles"';
  const titulo = o.decorativo ? '' : '<title>MaviMuebles</title>';
  const clase = o.class ? ` class="${o.class}"` : '';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(ancho)} ${n(alto)}"${clase}${accesible}>` +
    titulo +
    cuerpo +
    `</svg>`
  );
}
