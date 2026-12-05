import type { APIRoute, GetStaticPaths } from 'astro';
import { svgLogo, type FormaLogo, type VarianteLogo } from '../../lib/logo';

// Versiones descargables del logo: /logo/mavimuebles-oscuro-vertical.svg, etc.
const versiones: { archivo: string; variante: VarianteLogo; forma?: FormaLogo }[] = [
  { archivo: 'mavimuebles-oscuro-vertical', variante: 'oscuro', forma: 'vertical' },
  { archivo: 'mavimuebles-oscuro-horizontal', variante: 'oscuro', forma: 'horizontal' },
  { archivo: 'mavimuebles-claro-vertical', variante: 'claro', forma: 'vertical' },
  { archivo: 'mavimuebles-claro-horizontal', variante: 'claro', forma: 'horizontal' },
  { archivo: 'mavimuebles-icono', variante: 'icono' },
];

export const getStaticPaths = (() =>
  versiones.map((v) => ({ params: { archivo: v.archivo }, props: v }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) =>
  new Response(svgLogo({ variante: props.variante, forma: props.forma }), {
    headers: { 'Content-Type': 'image/svg+xml' },
  });
