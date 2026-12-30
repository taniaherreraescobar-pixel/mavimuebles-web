import { describe, expect, it } from 'vitest';
import { melamina, TONO_NEUTRO } from '../../lib/materiales';
import { acabadoCubierta, acabadoMelamina } from './materiales';

describe('acabado de la melamina en el 3D', () => {
  it('una madera lleva veta sobre su propio tono', () => {
    const a = acabadoMelamina('roble-santana');
    expect(a.tipo).toBe('madera');
    expect(a).toMatchObject({ base: melamina('roble-santana')!.hex });
  });

  it('una melamina sin muestra pública se ve en el tono neutro', () => {
    expect(acabadoMelamina('roble-moro')).toMatchObject({ tipo: 'liso', color: TONO_NEUTRO });
    expect(acabadoMelamina('no-existe')).toMatchObject({ tipo: 'liso', color: TONO_NEUTRO });
  });

  it('un diseño (lino, concreto…) lleva grano', () => {
    expect(acabadoMelamina('lino').tipo).toBe('grano');
  });

  it('un unicolor es liso y de su tono', () => {
    expect(acabadoMelamina('negro')).toMatchObject({ tipo: 'liso', color: melamina('negro')!.hex });
  });
});

describe('acabado de la cubierta en el 3D', () => {
  it('un cuarzo con vetas se dibuja con vetas', () => {
    expect(acabadoCubierta({ linea: 'cuarzo', diseno: 'calacatta-soft' })).toMatchObject({ tipo: 'vetas', base: '#f1efea' });
  });

  it('un diseño Fintop de madera lleva veta', () => {
    expect(acabadoCubierta({ linea: 'fintop-plus-38', diseno: 'hickory-frida' })).toMatchObject({
      tipo: 'madera',
      base: '#e2cbb0',
    });
  });

  it('una piedra sin vetas lleva grano', () => {
    expect(acabadoCubierta({ linea: 'fintop-plus-38', diseno: 'cemento' }).tipo).toBe('grano');
  });

  it('en un mármol oscuro las vetas son más claras que la base', () => {
    const a = acabadoCubierta({ linea: 'cuarzo', diseno: 'negro-marquina' });
    if (a.tipo !== 'vetas') throw new Error('debería tener vetas');
    expect(parseInt(a.veta.slice(1, 3), 16)).toBeGreaterThan(parseInt(a.base.slice(1, 3), 16));
  });

  it('un diseño desconocido cae en la cubierta por defecto', () => {
    expect(acabadoCubierta({ linea: 'cuarzo', diseno: 'no-existe' })).toEqual(
      acabadoCubierta({ linea: 'fintop-plus-38', diseno: 'creta-marfil' }),
    );
  });
});
