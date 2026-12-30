import { describe, expect, it } from 'vitest';
import { MUEBLES } from './catalogo';
import { cambiarAncho, nuevoDiseno, ponerVentana } from './diseno';
import { coloresDe, extrasDe, medidasDe, modeloDe, modulosDe, resumenCorto, terminacionesDe, tieneManillas } from './texto';

describe('el diseño en palabras', () => {
  it('nombra los módulos de izquierda a derecha, con lo que va arriba', () => {
    expect(modulosDe(nuevoDiseno('cocina-lineal'))).toEqual([
      {
        titulo: 'Módulos, de izquierda a derecha',
        lineas: [
          'Cajonera de 45 cm, 3 cajones, con aéreo con puertas',
          'Para lavaplatos de 80 cm, con aéreo con puertas',
          'Espacio para cocina de 60 cm, con espacio para campana',
          'Con puertas de 45 cm, con aéreo con puertas',
          'Espacio para refrigerador de 70 cm',
        ],
      },
    ]);
  });

  it('cuenta los cajones y las repisas de los módulos de clóset', () => {
    expect(modulosDe(nuevoDiseno('closet', 'closet-tv'))[0].lineas).toEqual([
      'Doble barra de 90 cm',
      'Espacio para TV de 120 cm, 3 filas de cajones',
      'Cajones y repisas de 90 cm, 3 cajones y 4 repisas',
    ]);
  });

  it('en L separa los dos muros y nombra la esquina', () => {
    const g = modulosDe(nuevoDiseno('cocina-l'));
    expect(g.map((x) => x.titulo)).toEqual(['Muro principal (300 cm), de izquierda a derecha', 'Muro lateral (200 cm), de izquierda a derecha']);
    expect(g[0].lineas[0]).toBe('Esquinero');
    expect(g[1].lineas.at(-1)).toBe('Esquinero');
  });

  it('nombra las esquinas, la ventana y lo que de verdad va arriba', () => {
    const u = nuevoDiseno('cocina-u');
    const g = modulosDe(u);
    expect(g.map((x) => x.titulo.split(' (')[0])).toEqual(['Muro del fondo', 'Muro izquierdo', 'Muro derecho']);
    expect([g[0].lineas[0], g[0].lineas.at(-1), g[1].lineas.at(-1), g[2].lineas[0]]).toEqual(Array(4).fill('Esquinero'));
    const d = ponerVentana(nuevoDiseno('cocina-lineal'), 'a', {});
    expect(extrasDe(d)).toEqual(['Ventana en el muro: 80 × 100 cm, a 45 cm del borde izquierdo y a 105 cm del piso']);
    expect(modulosDe(d)[0].lineas[1]).toBe('Para lavaplatos de 80 cm');
    expect(modeloDe(d)).toMatch(/^a partir del modelo/);
  });

  it('dice las medidas como las leería un cliente', () => {
    expect(medidasDe(nuevoDiseno('closet'))).toBe('200 × 240 × 60 cm (ancho × alto × fondo)');
    expect(medidasDe(nuevoDiseno('cocina-lineal'))).toBe('300 cm de largo, aéreos y torres hasta 220 cm');
    expect(medidasDe(nuevoDiseno('cocina-l'))).toBe('300 + 200 cm de largo, aéreos y torres hasta 220 cm');
    expect(medidasDe(nuevoDiseno('cocina-isla'))).toBe('muro de 300 cm e isla de 180 cm, aéreos y torres hasta 220 cm');
    expect(medidasDe(nuevoDiseno('cocina-u'))).toBe('360 + 270 + 270 cm de largo, aéreos y torres hasta 220 cm');
    expect(medidasDe(nuevoDiseno('cocina-paralela'))).toBe('260 + 260 cm de largo, pasillo de 110 cm, aéreos y torres hasta 220 cm');
    expect(medidasDe(nuevoDiseno('cocina-peninsula'))).toBe('muro de 300 cm y península de 210 cm, aéreos y torres hasta 220 cm');
    expect(medidasDe(nuevoDiseno('repisas'))).toBe('80 cm de ancho y 25 cm de fondo, una repisa cada 35 cm');
  });

  it('avisa si el modelo se modificó', () => {
    const d = nuevoDiseno('mueble-tv');
    expect(modeloDe(d)).toBe('modelo "Rack de 1,8 m"');
    expect(modeloDe(cambiarAncho(d, 'a', 0, 70))).toBe('a partir del modelo "Rack de 1,8 m"');
  });

  it('solo nombra las terminaciones que el mueble lleva', () => {
    const etiquetas = (d: Parameters<typeof terminacionesDe>[0]) => terminacionesDe(d).map((t) => t.parte);
    expect(terminacionesDe(nuevoDiseno('cocina-lineal'))).toEqual([
      { parte: 'Color', nombre: 'Verde Boreal' },
      { parte: 'Color de los aéreos', nombre: 'Roble Santana' },
      { parte: 'Cubierta', nombre: 'Calacatta Soft (cuarzo)' },
      { parte: 'Manillas', nombre: 'Barra tubular en Dorado cepillado' },
    ]);
    // Unas repisas no llevan manillas ni cubierta.
    expect(etiquetas(nuevoDiseno('repisas'))).toEqual(['Color']);
    expect(tieneManillas(nuevoDiseno('repisas'))).toBe(false);
    expect(coloresDe(nuevoDiseno('repisas')).map((c) => c.parte)).toEqual(['frentes']);
    expect(coloresDe(nuevoDiseno('closet')).map((c) => c.parte)).toEqual(['frentes', 'cuerpo']);
    expect(coloresDe(nuevoDiseno('walk-in', 'walk-in-l')).map((c) => c.parte)).toEqual(['frentes', 'cuerpo']);
  });

  it('todos los modelos tienen resumen, y nunca dice un precio', () => {
    for (const m of MUEBLES) for (const x of m.modelos) {
      const t = resumenCorto(nuevoDiseno(m.clave, x.clave));
      expect(t.length).toBeGreaterThanOrEqual(2);
      expect(t.join(' ')).not.toMatch(/\$|precio|undefined/);
    }
  });
});
