import { describe, expect, it } from 'vitest';
import { urlDelSitio } from './sitio';

describe('urlDelSitio', () => {
  it('usa SITE_URL cuando Tania define la dirección definitiva', () => {
    expect(urlDelSitio({ SITE_URL: 'https://mavimuebles.cl', VERCEL_PROJECT_PRODUCTION_URL: 'x.vercel.app' })).toBe(
      'https://mavimuebles.cl',
    );
  });

  it('en Vercel, sin SITE_URL, usa la dirección de producción que asigna Vercel', () => {
    expect(urlDelSitio({ VERCEL_PROJECT_PRODUCTION_URL: 'mavimuebles-web.vercel.app' })).toBe(
      'https://mavimuebles-web.vercel.app',
    );
  });

  it('fuera de Vercel usa el nombre del proyecto en vercel.app', () => {
    expect(urlDelSitio({})).toBe('https://mavimuebles-web.vercel.app');
  });

  it('ignora valores vacíos', () => {
    expect(urlDelSitio({ SITE_URL: '  ', VERCEL_PROJECT_PRODUCTION_URL: '' })).toBe('https://mavimuebles-web.vercel.app');
  });
});
