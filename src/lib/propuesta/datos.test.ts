import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { eleccionInicial, mensajePropuesta, type Propuesta, validarPropuesta } from './datos';

const archivos = import.meta.glob<Propuesta>('../../data/propuestas/*.json', { eager: true, import: 'default' });
const propuestas = Object.entries(archivos);
const raiz = process.cwd();

describe('propuestas guardadas', () => {
  it('hay al menos una (la de ejemplo)', () => {
    expect(propuestas.map(([ruta]) => ruta)).toContain('../../data/propuestas/ejemplo-cocina-160x200.json');
  });

  for (const [ruta, p] of propuestas) {
    describe(ruta, () => {
      it('el código coincide con el nombre del archivo', () => {
        expect(ruta.endsWith(`/${p.codigo}.json`)).toBe(true);
      });

      it('no tiene problemas de datos', () => {
        expect(validarPropuesta(p)).toEqual([]);
      });

      it('sus archivos existen en public/propuestas/<codigo>/', () => {
        const carpeta = join(raiz, 'public', 'propuestas', p.codigo);
        const faltan = [p.modelo, ...p.galeria.map((g) => g.archivo)].filter((f) => !existsSync(join(carpeta, f)));
        expect(faltan).toEqual([]);
      });

      it('no publica precios ni costos', () => {
        const texto = readFileSync(join(raiz, 'src', 'data', 'propuestas', `${p.codigo}.json`), 'utf8');
        expect(texto).not.toMatch(/\$|costo|margen|proveedor/i);
      });
    });
  }
});

const base = archivos['../../data/propuestas/ejemplo-cocina-160x200.json'];

describe('validarPropuesta', () => {
  it('avisa si una imagen IA no dice que es referencial', () => {
    const p = structuredClone(base);
    const ia = p.galeria.find((g) => g.ia)!;
    ia.etiqueta = 'Imagen IA';
    expect(validarPropuesta(p)).toContain(`La imagen ${ia.archivo} es IA y su etiqueta no dice "Imagen IA · referencial".`);
  });

  it('avisa si el despiece nombra un módulo que no existe', () => {
    const p = structuredClone(base);
    p.orden = [...p.orden, 'M99'];
    expect(validarPropuesta(p)).toContain('El despiece nombra el módulo M99, que no está en "modulos".');
  });

  it('avisa si la terminación inicial no está entre las opciones', () => {
    const p = structuredClone(base);
    p.terminaciones.frente.inicial = 'fucsia';
    expect(validarPropuesta(p)).toContain('La terminación inicial "fucsia" de frente no está entre sus opciones.');
  });
});

describe('mensajePropuesta', () => {
  it('lleva el código, el mueble y las terminaciones elegidas', () => {
    const texto = mensajePropuesta(base, { frente: 'grafito', cubierta: 'cuarzo', tiradores: 'acero' });
    expect(texto).toBe(
      [
        'Hola, revisé la propuesta de mi cocina 1,60 × 2,00 m y quiero confirmarla.',
        '',
        'Frentes: Gris grafito',
        'Cubierta: Cuarzo blanco',
        'Tiradores: Acero cepillado',
        '',
        'Código: ejemplo-cocina-160x200',
      ].join('\n'),
    );
  });

  it('eleccionInicial toma la inicial de cada terminación', () => {
    expect(eleccionInicial(base)).toEqual({ frente: 'blanco', cubierta: 'roble', tiradores: 'negro' });
  });
});
