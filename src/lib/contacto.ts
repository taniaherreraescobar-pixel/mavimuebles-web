/** Datos de contacto publicables de MaviMuebles. */
export const WHATSAPP = '56933889061';
export const WHATSAPP_VISIBLE = '+56 9 3388 9061';
export const CORREO = 'mavimuebleschile@gmail.com';
export const INSTAGRAM = 'mavimuebless';
export const INSTAGRAM_URL = 'https://www.instagram.com/mavimuebless/';
export const REDES = [
  { red: 'Instagram', texto: `@${INSTAGRAM}`, url: INSTAGRAM_URL },
  // El número es el de la página de Facebook conectada a la cuenta de Metricool de MaviMuebles.
  { red: 'Facebook', texto: 'MaviMuebles', url: 'https://www.facebook.com/1714372542184793' },
  { red: 'TikTok', texto: '@mavimuebles', url: 'https://www.tiktok.com/@mavimuebles' },
];
export const PLAZO = '7 días desde la confirmación';
export const COBERTURA = 'Todo Santiago y alrededores, incluidos Chicureo y Melipilla';
export const AVISO_PRECIO =
  'Precio referencial. El valor final se confirma después de la medición en tu casa.';

/** Enlace a WhatsApp con el mensaje ya escrito. */
export function waLink(texto: string): string {
  const base = `https://wa.me/${WHATSAPP}`;
  const limpio = texto.trim();
  return limpio ? `${base}?text=${encodeURIComponent(limpio)}` : base;
}
