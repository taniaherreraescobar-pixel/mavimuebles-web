import { describe, expect, it } from 'vitest';
import {
  claveDe,
  CUBIERTA_POR_DEFECTO,
  DISENOS_CUBIERTA,
  disenoValido,
  LINEAS_CUBIERTA,
  MELAMINAS,
  melamina,
  oscurecer,
  TONO_NEUTRO,
} from './materiales';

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

describe('cubiertas', () => {
  it('tiene las 4 líneas Fintop y el cuarzo, con sus diseños, en el orden del diseño', () => {
    expect(LINEAS_CUBIERTA.map((l) => [l.clave, l.nombre, l.disenos.length])).toEqual([
      ['fintop-plus-38', 'Fintop+ 38 mm postformado', 8],
      ['fintop-plus-30', 'Fintop+ 30 mm postformado', 18],
      ['fintop-sq-38', 'Fintop SQ 38 mm canto recto', 8],
      ['fintop-xtrim-13', 'Fintop Xtrim 13 mm', 12],
      ['cuarzo', 'Cuarzo', 26],
    ]);
  });

  it('los diseños de cada línea son exactamente los de la sección 9 del diseño, en ese orden', () => {
    const nombres = (clave: string) =>
      LINEAS_CUBIERTA.find((l) => l.clave === clave)!.disenos.map((d) => DISENOS_CUBIERTA.find((x) => x.clave === d)!.nombre);
    expect(nombres('fintop-plus-38')).toEqual(['Hickory Frida', 'Haya Colmar', 'Roble Amazona', 'Nogal Valentina', 'Mármol Blanco', 'Creta Marfil', 'Cemento', 'Mármol Hades']);
    expect(nombres('fintop-plus-30')).toEqual(['Blanco Super', 'Merino', 'Haya Colmar', 'Serenade Alba', 'Roble Aurora', 'Roble Hércules', 'Roble Hera', 'Noce Panarea', 'Wild Wood', 'Mármol Blanco', 'Creamy Travertino', 'Luna Nueva', 'Cemento', 'Creta Basalto', 'Mármol Hades', 'Granito Gala', 'Granito Labrador', 'Negro Trento']);
    expect(nombres('fintop-sq-38')).toEqual(['Merino', 'Hickory Varo', 'Navia Natural', 'Navia Brown', 'Mármol Kerala', 'Pietra Alba', 'Gravity Hueso', 'Gravity Niebla']);
    expect(nombres('fintop-xtrim-13')).toEqual(['Lecer', 'Serenade Alba', 'Roble Amazona', 'Noce Panarea', 'Mármol Blanco', 'Mármol Kerala', 'Creamy Travertino', 'Mármol Hades', 'Creta Marfil', 'Pietra Alba', 'Atacama Cemento', 'Atacama Terra']);
    expect(nombres('cuarzo')).toEqual(['Blanco Absoluto', 'Blanco Perla', 'Blanco Galaxy', 'Calacatta Soft', 'Vennatto', 'Vennattino', 'Carrara', 'Blanco Zeus', 'Blanco Maple', 'Gris Diamante', 'Dark Grey', 'Pure Gray', 'Cemento Spa', 'Concrete', 'Ash', 'Snow Powder', 'Black Galaxy', 'Negro Marquina', 'Negro Stellar', 'Black Mamba', 'Onyx', 'Green Apple Pulido', 'Carmin Pulido', 'Azul Diamante', 'White Mamba', 'Red Mamba']);
  });

  it('hay 32 diseños Fintop únicos y 26 cuarzos, todos con tono válido', () => {
    const enLineas = (material: string) => new Set(LINEAS_CUBIERTA.filter((l) => l.material === material).flatMap((l) => l.disenos));
    expect(enLineas('fintop').size).toBe(32);
    expect(enLineas('cuarzo').size).toBe(26);
    expect(DISENOS_CUBIERTA).toHaveLength(58);
    expect(new Set(DISENOS_CUBIERTA.map((d) => d.clave)).size).toBe(58);
    for (const d of DISENOS_CUBIERTA) {
      expect(d.hex, d.clave).toMatch(/^#[0-9a-f]{6}$/);
      expect(['madera', 'piedra', 'liso']).toContain(d.aspecto);
    }
  });

  it('los cuarzos son piedra con tono aproximado por el nombre', () => {
    const cuarzo = LINEAS_CUBIERTA.find((l) => l.clave === 'cuarzo')!;
    for (const c of cuarzo.disenos) {
      const d = DISENOS_CUBIERTA.find((x) => x.clave === c)!;
      expect(d.aspecto).toBe('piedra');
      expect(d.fuente).toBe('aproximado por el nombre');
    }
    expect(DISENOS_CUBIERTA.find((d) => d.clave === 'calacatta-soft')).toMatchObject({ hex: '#f1efea', vetas: true });
  });

  it('disenoValido deja el diseño si existe en la línea; si no, toma el primero de la línea', () => {
    expect(disenoValido('fintop-xtrim-13', 'hickory-frida')).toBe('lecer');
    expect(disenoValido('cuarzo', 'carrara')).toBe('carrara');
    expect(disenoValido('fintop-plus-30', 'cemento')).toBe('cemento');
  });

  it('la cubierta por defecto es un diseño de Fintop+ 38 mm', () => {
    expect(CUBIERTA_POR_DEFECTO.linea).toBe('fintop-plus-38');
    expect(LINEAS_CUBIERTA[0].disenos).toContain(CUBIERTA_POR_DEFECTO.diseno);
  });
});
