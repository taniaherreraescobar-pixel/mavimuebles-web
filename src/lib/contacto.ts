/** Datos de contacto publicables de MaviMuebles. */
export const WHATSAPP = '56933889061';
export const WHATSAPP_VISIBLE = '+56 9 3388 9061';
export const CORREO = 'mavimuebleschile@gmail.com';
export const INSTAGRAM = 'mavimuebless';
export const INSTAGRAM_URL = 'https://www.instagram.com/mavimuebless/';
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
