import { describe, expect, it } from 'vitest';
import { COMBINACIONES, enlaceDiseno } from '../combinaciones';
import { MUEBLES } from './catalogo';
import { cambiarCantidad, cambiarRepisas, cambiarTipo, largoDe, nuevoDiseno } from './diseno';
import { codificar, decodificar, desdeOpciones, desdeParametros } from './enlace';

describe('enlace "Mi diseño"', () => {
  it('ida y vuelta da el mismo diseño, en todos los modelos', () => {
    for (const m of MUEBLES) {
      for (const x of m.modelos) {
        const d = nuevoDiseno(m.clave, x.clave);
        d.materiales.cuerpo = 'gris-ceniza';
        const texto = codificar(d);
        expect(decodificar(texto), x.clave).toEqual(d);
        // Se puede pegar en un mensaje sin que el teléfono lo corte.
        expect(texto).toMatch(/^[A-Za-z0-9._~-]+$/);
        expect(texto).not.toMatch(/[.~_-]$/);
        expect(texto.length).toBeLessThan(400);
      }
    }
  });

  it('los cajones y las repisas de un mismo módulo viajan los dos', () => {
    const d = cambiarRepisas(cambiarCantidad(cambiarTipo(nuevoDiseno('closet'), 'a', 0, 'cajones-repisas'), 'a', 0, 2), 'a', 0, 5);
    expect(d.filas.a![0]).toMatchObject({ cantidad: 2, repisas: 5 });
    expect(decodificar(codificar(d))).toEqual(d);
  });

  it('una ventana inventada se bota o se lleva a sus límites', () => {
    const texto = codificar(nuevoDiseno('cocina-lineal'));
    expect(decodificar(`${texto}~v_a.x.90.100.100_z.1.1.1.1`)!.ventanas).toBeUndefined();
    const v = decodificar(`${texto}~v_a.9999.90.100.100`)!.ventanas!.a!;
    expect(v.desde + v.ancho).toBe(300);
    expect(decodificar(`${codificar(nuevoDiseno('closet'))}~v_a.0.90.100.100`)!.ventanas).toBeUndefined();
  });

  it('un enlace roto o inventado no abre nada', () => {
    for (const t of ['', '1', '2~closet', '1~closet~~~', 'hola', `1~${'a'.repeat(5000)}`, '1~closet~240.60~~blanco~a_<b>.60']) {
      expect(decodificar(t), t.slice(0, 30)).toBeNull();
    }
  });
});

describe('enlaces de la web y consultas de la versión anterior', () => {
  it('un color de la carta abre el mueble con ese color', () => {
    const d = desdeParametros(new URLSearchParams('mueble=closet&colorCloset=verde-boreal'))!;
    expect(d.tipo).toBe('closet');
    expect(d.materiales.frentes).toBe('verde-boreal');
    expect(desdeParametros(new URLSearchParams('mueble=cocina&lineaCubierta=cuarzo&disenoCubierta=carrara'))!.materiales.cubierta).toEqual({ linea: 'cuarzo', diseno: 'carrara' });
    expect(desdeParametros(new URLSearchParams('modeloTirador=arco'))!.materiales.tirador.modelo).toBe('arco');
  });

  it('sin nada que abrir devuelve null, y un valor inventado se ignora', () => {
    expect(desdeParametros(new URLSearchParams('utm_source=instagram'))).toBeNull();
    const d = desdeParametros(new URLSearchParams('mueble=cocina&colorCocina=rosado&muroACm=99999'))!;
    expect(d.materiales.frentes).toBe(nuevoDiseno('cocina-lineal').materiales.frentes);
    expect(largoDe(d, 'a')).toBe(450);
  });

  it('cada combinación de la portada conserva sus materiales y sus medidas', () => {
    for (const c of COMBINACIONES) {
      const d = desdeParametros(new URL(enlaceDiseno(c), 'https://x.cl').searchParams)!;
      const o = c.opciones;
      expect(d.tipo).toBe(c.mueble === 'closet' ? 'closet' : o.forma === 'L' ? 'cocina-l' : 'cocina-lineal');
      expect(d.materiales.frentes).toBe(o.color);
      expect(d.materiales.aereos).toBe(o.colorAereos);
      expect(d.materiales.cuerpo).toBe(o.colorCuerpo);
      expect(d.materiales.tirador).toEqual(o.tirador);
      if (o.cubierta) expect(d.materiales.cubierta).toEqual(o.cubierta);
      expect(largoDe(d, 'a')).toBe(o.anchoCm ?? o.muroACm);
      if (o.forma === 'L') expect(largoDe(d, 'b')).toBe(o.muroBCm);
    }
  });

  it('una consulta de la página anterior se entiende igual', () => {
    const d = desdeOpciones('cocina', {
      forma: 'lineal', muroACm: 300, muroBCm: 200, aereos: false, color: 'grafito', cubierta: 'postformada', tirador: 'barra-negra',
      espacios: { refrigerador: false, cocina: true },
    })!;
    expect(d.materiales.frentes).toBe('gris-grafito');
    expect(d.filas.a!.some((m) => m.tipo === 'refrigerador')).toBe(false);
    expect(d.filas.a!.some((m) => m.tipo === 'cocina')).toBe(true);
    expect(d.filas.a!.every((m) => !m.arriba)).toBe(true);
    expect(desdeOpciones('cocina', { color: 'rosado' })).toBeNull();
  });
});
