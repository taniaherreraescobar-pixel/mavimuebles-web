import { describe, expect, it } from 'vitest';
import { claveDe, MELAMINAS, melamina, TONO_NEUTRO, oscurecer } from './materiales';

const LISTA_TANIA = ['Blanco', 'Blanco Frosty', 'Negro', 'Gris Grafito', 'Gris Ceniza', 'Aluminio', 'Pacífico',
  'Verde Glaciar', 'Verde Boreal', 'Terracota Charyn', 'Uyuni', 'Manglar', 'Gres', 'Acacia Arena', 'Lino',
  'Carvalo', 'Olmo Alpino', 'Roble Santana', 'Roble Milano', 'Roble Antracita', 'Roble Moro', 'Castaño Blanco',
  'Nogal Amazónico', 'Nogal Biloba', 'Nogal Ceniza', 'Fresno Humo', 'Ciprés Dorado', 'Bosco', 'Savia', 'Sahara',
  'Colina', 'Valle', 'Cava', 'Sierra', 'Cumbre', 'Santorini', 'Teca Limo', 'Teca Italia', 'Cedro', 'Magma',
  'Fibra', 'Concreto', 'Enigma', 'Fogón', 'Maple', 'Coihue', 'Peral', 'Cerezo', 'Coihue Chocolate'];

describe('MELAMINAS', () => {
  it('son las 49 de la lista de Tania, en su orden', () => {
    expect(MELAMINAS.map((m) => m.nombre)).toEqual(LISTA_TANIA);
    expect(new Set(MELAMINAS.map((m) => m.clave)).size).toBe(49);
  });

  it('cada una tiene clave, familia y un tono con su fuente, o ningún tono', () => {
    for (const m of MELAMINAS) {
      expect(m.clave).toBe(claveDe(m.nombre));
      expect(['unicolor', 'madera', 'diseno']).toContain(m.familia);
      if (m.hex === null) {
        expect(m.fuente).toBeNull();
      } else {
        expect(m.hex).toMatch(/^#[0-9a-f]{6}$/);
        expect(m.fuente).toMatch(/^https:\/\/www\.masisa\.com\//);
      }
    }
  });

  it('se buscan por clave', () => {
    expect(melamina('blanco')?.familia).toBe('unicolor');
    expect(melamina('no-existe')).toBeUndefined();
  });

  it('el tono neutro es un hex válido', () => {
    expect(TONO_NEUTRO).toBe('#cfcac2');
  });
});

describe('claveDe', () => {
  it('quita tildes y cambia espacios por guiones', () => {
    expect(claveDe('Coihue Chocolate')).toBe('coihue-chocolate');
    expect(claveDe('Ciprés Dorado')).toBe('cipres-dorado');
    expect(claveDe('Fogón')).toBe('fogon');
    expect(claveDe('  Gris   Grafito ')).toBe('gris-grafito');
  });
});

describe('oscurecer', () => {
  it('multiplica cada canal por 1 − cuánto', () => {
    expect(oscurecer('#ffffff', 0.5)).toBe('#808080');
    expect(oscurecer('#000000', 0.3)).toBe('#000000');
  });
});
