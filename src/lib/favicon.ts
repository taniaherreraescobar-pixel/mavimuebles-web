import { CASA, MARCA, MARCO } from './logo-trazos';

/** Ícono sobre un cuadrado negro, como la foto de perfil de Instagram. Se lee en pestañas claras y oscuras. */
export function svgFavicon(): string {
  const lado = 512;
  const alto = 360;
  const escala = alto / MARCA.alto;
  const x = (lado - MARCA.ancho * escala) / 2;
  const y = (lado - alto) / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lado} ${lado}">` +
    `<rect width="${lado}" height="${lado}" rx="96" fill="#000000"/>` +
    `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${escala.toFixed(4)})">` +
    `<path fill="#17D4DF" d="${MARCO}"/><path fill="#FFFFFF" d="${CASA}"/></g></svg>`
  );
}
