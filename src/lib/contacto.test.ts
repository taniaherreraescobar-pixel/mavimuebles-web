import { describe, expect, it } from 'vitest';
import { CORREO, WHATSAPP, waLink } from './contacto';

describe('waLink', () => {
  it('arma el enlace de WhatsApp con el texto codificado', () => {
    expect(waLink('Hola, quiero cotizar')).toBe(
      'https://wa.me/56933889061?text=Hola%2C%20quiero%20cotizar',
    );
  });

  it('sin texto deja el enlace limpio', () => {
    expect(waLink('')).toBe('https://wa.me/56933889061');
  });
});

describe('datos de contacto', () => {
  it('usa el número y el correo publicables', () => {
    expect(WHATSAPP).toBe('56933889061');
    expect(CORREO).toBe('mavimuebleschile@gmail.com');
  });
});
