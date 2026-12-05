import { describe, expect, it } from 'vitest';
import ejemplo from '../../data/propuestas/ejemplo-cocina-160x200.json';
import type { Propuesta } from './datos';
import { alzado, planta } from './planos';

const p = ejemplo as unknown as Propuesta;
const textos = (svg: string) => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

describe('planta', () => {
  const conMuebles = planta(p, 'propuesta');
  const vacia = planta(p, 'vacio');

  it('es un SVG con nombre accesible', () => {
    expect(conMuebles.startsWith('<svg')).toBe(true);
    expect(conMuebles.endsWith('</svg>')).toBe(true);
    expect(conMuebles).toContain('role="img"');
    expect(conMuebles).toContain('aria-label="Planta acotada');
  });

  it('con muebles trae todas las cotas, las etiquetas de módulo y los textos', () => {
    const t = textos(conMuebles);
    for (const c of p.planta.cotas) expect(t).toContain(esc(c.texto));
    for (const [id] of p.planta.etiquetas) expect(t).toContain(id);
    for (const x of p.planta.textos) expect(t).toContain(esc(x.texto));
  });

  it('el recinto vacío deja solo las cotas del recinto y el refrigerador', () => {
    const t = textos(vacia);
    for (const c of p.planta.cotas.filter((c) => !c.propuesta)) expect(t).toContain(esc(c.texto));
    expect(t).not.toContain('103 mesón');
    expect(t).not.toContain('M1');
    expect(vacia).toContain('class="refrigerador"');
    expect(vacia).not.toContain('class="cubierta"');
    expect(conMuebles).toContain('class="cubierta"');
  });

  it('dibuja la ventana y el giro de la puerta que abre hacia afuera', () => {
    expect(vacia).toContain('class="ventana"');
    expect(vacia).toMatch(/<path class="giro" d="M[\d.]+ [\d.]+ A /);
  });
});

describe('alzados', () => {
  it('muro A con muebles: módulos, nicho del microondas y altura de cubierta', () => {
    const t = textos(alzado(p, 'A', 'propuesta'));
    expect(t).toEqual(expect.arrayContaining(['M1', 'M2', 'M3', 'A0', 'A1', 'A2', '56 nicho', '60 horno', '90', '215', '160']));
  });

  it('muro B: la ventana se acota de ancho y de alto, y el refrigerador se ve siempre', () => {
    const vacio = textos(alzado(p, 'B', 'vacio'));
    expect(vacio).toEqual(expect.arrayContaining(['Ventana', '65', '95', '90', '30', 'REF 55×60×180']));
    expect(vacio).not.toContain('M5');
    expect(textos(alzado(p, 'B', 'propuesta'))).toEqual(expect.arrayContaining(['M5', 'M6', 'A4', '103 mesón']));
  });

  it('muro C: los tramos a cada lado de la puerta y su alto', () => {
    const t = textos(alzado(p, 'C', 'vacio'));
    expect(t).toEqual(expect.arrayContaining(['Puerta patio', '48', '73', '79', '200']));
  });

  it('muro B se ve desde adentro: la ventana queda al lado derecho del muro', () => {
    // La ventana está a 20 del muro D; mirando el muro B, el muro D queda a la derecha.
    const svg = alzado(p, 'B', 'vacio');
    const caja = (clase: string) => {
      const m = svg.match(new RegExp(`<rect class="${clase}" x="([\\d.]+)" y="[\\d.]+" width="([\\d.]+)"`));
      expect(m).toBeTruthy();
      return Number(m![1]) + Number(m![2]) / 2;
    };
    expect(caja('ventana')).toBeGreaterThan(caja('muro'));
  });
});
