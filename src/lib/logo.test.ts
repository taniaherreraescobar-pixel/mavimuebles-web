import { describe, expect, it } from 'vitest';
import { svgLogo } from './logo';

const relleno = (svg: string, id: string) =>
  svg.match(new RegExp(`data-parte="${id}"[^>]*fill="([^"]+)"`))?.[1];

describe('svgLogo', () => {
  it('versión para fondo oscuro: casa y texto blancos, marco y M celestes', () => {
    const svg = svgLogo({ variante: 'oscuro' });
    expect(relleno(svg, 'casa')).toBe('#FFFFFF');
    expect(relleno(svg, 'texto')).toBe('#FFFFFF');
    expect(relleno(svg, 'marco')).toBe('#17D4DF');
    expect(relleno(svg, 'm')).toBe('#17D4DF');
  });

  it('versión para fondo claro: casa y texto grafito', () => {
    const svg = svgLogo({ variante: 'claro' });
    expect(relleno(svg, 'casa')).toBe('#333840');
    expect(relleno(svg, 'texto')).toBe('#333840');
  });

  it('el ícono no lleva texto', () => {
    const svg = svgLogo({ variante: 'icono' });
    expect(svg).not.toContain('data-parte="texto"');
    expect(svg).toContain('data-parte="casa"');
  });

  it('tiene nombre accesible salvo que sea decorativo', () => {
    expect(svgLogo({ variante: 'claro' })).toContain('<title>MaviMuebles</title>');
    const deco = svgLogo({ variante: 'claro', decorativo: true });
    expect(deco).toContain('aria-hidden="true"');
    expect(deco).not.toContain('<title>');
  });

  it('la versión horizontal es más ancha que alta y la vertical más alta que ancha', () => {
    const caja = (svg: string) => svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)!.slice(1).map(Number);
    const [hw, hh] = caja(svgLogo({ variante: 'claro', forma: 'horizontal' }));
    const [vw, vh] = caja(svgLogo({ variante: 'claro', forma: 'vertical' }));
    expect(hw / hh).toBeGreaterThan(3);
    expect(vw / vh).toBeGreaterThan(1);
    expect(vw / vh).toBeLessThan(2);
  });
});
