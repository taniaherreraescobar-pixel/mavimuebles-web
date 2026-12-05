import type { APIRoute } from 'astro';

// robots.txt generado en la compilación para que la dirección del sitemap siga a SITE_URL.
// Las propuestas de clientes (/propuesta/) no se indexan: son enlaces privados.
export const GET: APIRoute = ({ site }) => {
  const sitemap = new URL('sitemap-index.xml', site).href;
  const texto = ['User-agent: *', 'Allow: /', 'Disallow: /propuesta/', '', `Sitemap: ${sitemap}`, ''].join('\n');
  return new Response(texto, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
