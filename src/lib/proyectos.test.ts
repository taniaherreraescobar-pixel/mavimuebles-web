import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROYECTOS, altFoto, destacados, filtrosDisponibles, otrosPrimero, porTipo, type Proyecto } from './proyectos';

const proyecto = (p: Partial<Proyecto>): Proyecto => ({
  slug: 'x',
  titulo: 'Clóset blanco',
  tipo: 'closet',
  fotos: ['x/1.jpg'],
  destacado: false,
  ...p,
});

describe('altFoto', () => {
  it('con una sola foto usa el título', () => {
    expect(altFoto(proyecto({}), 0)).toBe('Clóset blanco');
  });
  it('con varias fotos dice cuál es', () => {
    expect(altFoto(proyecto({ fotos: ['x/1.jpg', 'x/2.jpg', 'x/3.jpg'] }), 1)).toBe('Clóset blanco, foto 2 de 3');
  });
});

describe('filtrosDisponibles', () => {
  it('muestra solo los tipos que tienen proyectos, en orden fijo', () => {
    const lista = [proyecto({ tipo: 'otro' }), proyecto({ tipo: 'closet' }), proyecto({ tipo: 'closet' })];
    expect(filtrosDisponibles(lista)).toEqual([
      { tipo: 'closet', texto: 'Clósets' },
      { tipo: 'otro', texto: 'Otros' },
    ]);
  });
  it('con un solo tipo no hay nada que filtrar', () => {
    expect(filtrosDisponibles([proyecto({}), proyecto({})])).toEqual([]);
  });
});

describe('otrosPrimero', () => {
  it('pone antes los trabajos que no están en el inicio, sin perder ninguno ni cambiar su orden', () => {
    const lista = [
      proyecto({ slug: 'a', destacado: true }),
      proyecto({ slug: 'b' }),
      proyecto({ slug: 'c', destacado: true }),
      proyecto({ slug: 'd' }),
    ];
    expect(otrosPrimero(lista).map((p) => p.slug)).toEqual(['b', 'd', 'a', 'c']);
  });
});

const ASSETS = join(process.cwd(), 'src/assets/proyectos');

describe('proyectos.json', () => {
  it('cada foto y cada "antes" existe y pesa 600 KB o menos', () => {
    for (const p of PROYECTOS) {
      for (const foto of [...p.fotos, ...(p.antes ? [p.antes] : [])]) {
        const ruta = join(ASSETS, foto);
        expect(existsSync(ruta), `${p.slug}: falta ${foto}`).toBe(true);
        expect(statSync(ruta).size, `${p.slug}: ${foto} pesa más de 600 KB`).toBeLessThanOrEqual(600 * 1024);
      }
    }
  });

  it('cada carpeta de fotos tiene su proyecto y cada foto de la carpeta se muestra', () => {
    const usadas = new Set(PROYECTOS.flatMap((p) => [...p.fotos, ...(p.antes ? [p.antes] : [])]));
    for (const carpeta of readdirSync(ASSETS)) {
      for (const archivo of readdirSync(join(ASSETS, carpeta))) {
        expect(usadas.has(`${carpeta}/${archivo}`), `${carpeta}/${archivo} no está en proyectos.json`).toBe(true);
      }
    }
  });

  it('las fotos de un proyecto están en la carpeta de su slug', () => {
    for (const p of PROYECTOS) {
      for (const foto of [...p.fotos, ...(p.antes ? [p.antes] : [])]) {
        expect(foto.startsWith(`${p.slug}/`), `${p.slug}: ${foto}`).toBe(true);
      }
    }
  });

  it('los slugs son únicos y cada proyecto tiene al menos una foto', () => {
    const slugs = PROYECTOS.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const p of PROYECTOS) expect(p.fotos.length, p.slug).toBeGreaterThan(0);
  });

  it('hay al menos 6 destacados, con cocinas y clósets', () => {
    const d = destacados();
    expect(d.length).toBeGreaterThanOrEqual(6);
    expect(d.some((p) => p.tipo === 'cocina')).toBe(true);
    expect(d.some((p) => p.tipo === 'closet')).toBe(true);
  });

  it('en el inicio mandan las cocinas: la primera es cocina y son al menos la mitad', () => {
    const d = destacados();
    expect(d[0].tipo).toBe('cocina');
    expect(d.filter((p) => p.tipo === 'cocina').length * 2).toBeGreaterThanOrEqual(d.length);
  });

  it('porTipo filtra por tipo', () => {
    expect(porTipo('cocina').every((p) => p.tipo === 'cocina')).toBe(true);
    expect(porTipo('closet').length).toBeGreaterThan(0);
  });
});
