/**
 * Dirección pública de la web, para canonical, og:url, sitemap y robots.txt.
 * 1. SITE_URL, cuando exista el dominio propio.
 * 2. En Vercel, la dirección de producción que asigna Vercel (variable de sistema).
 * 3. Si no, el nombre del proyecto en vercel.app.
 */
export function urlDelSitio(env: Record<string, string | undefined>): string {
  const propia = env.SITE_URL?.trim();
  if (propia) return propia;
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel}`;
  return 'https://mavimuebles-web.vercel.app';
}
