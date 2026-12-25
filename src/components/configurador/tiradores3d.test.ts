import { BoxGeometry, type BufferGeometry, type CylinderGeometry, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import type { Pieza } from '../../lib/configurador/pieza';
import { armarTirador, calado, frentePara } from './tiradores3d';

const S = 0.01;
const t = (modelo: string) => ({ modelo, acabado: 'negro-mate' });
/** Puerta de un mueble bajo de cocina: de 10 a 80 cm de alto. */
const puertaBaja: Pieza = { id: 'b1', tipo: 'puerta', x: 0, y: 10, z: 0, w: 50, h: 70, d: 1.8, abre: 'izq' };
const puertaAerea: Pieza = { ...puertaBaja, id: 'a1', y: 150 };
const puertaCloset: Pieza = { ...puertaBaja, id: 'c1', y: 5, h: 230 };
const mallas = (g: ReturnType<typeof armarTirador>) => (g?.children ?? []) as Mesh[];
/** Hace de manilla modelada: 10 cm de largo sobre x, 2 de alto y 3 hacia afuera. */
const manilla: BufferGeometry = new BoxGeometry(10 * S, 2 * S, 3 * S);

describe('tirador de respaldo, mientras baja la manilla modelada', () => {
  it('el tirador oculto no dibuja nada', () => {
    expect(armarTirador(puertaBaja, true, t('tirador-oculto'))).toBeNull();
  });

  it('un cajón interior no lleva tirador, sea cual sea el modelo', () => {
    const interior: Pieza = { id: 'i1', tipo: 'cajon', x: 0, y: 20, z: 2, w: 50, h: 15, d: 45, abre: 'tira' };
    expect(armarTirador(interior, true, t('barra-tubular'))).toBeNull();
    expect(armarTirador(interior, true, t('barra-tubular'), manilla)).toBeNull();
  });

  it('la perilla es un solo cilindro de 3 cm de diámetro', () => {
    const [perilla, ...resto] = mallas(armarTirador(puertaBaja, true, t('boton-redondo')));
    expect(resto).toHaveLength(0);
    expect((perilla.geometry as CylinderGeometry).parameters.radiusTop).toBeCloseTo(1.5 * S);
  });

  it('el arco es una barra con dos patas', () => {
    expect(mallas(armarTirador(puertaBaja, true, t('arco')))).toHaveLength(3);
  });

  it('en una puerta alta de clóset el perfil corre a lo largo del canto que abre', () => {
    const [perfil] = mallas(armarTirador(puertaCloset, true, t('perfil-j')));
    expect((perfil.geometry as BoxGeometry).parameters.height).toBeCloseTo(230 * S);
    expect(perfil.position.x).toBeCloseTo((50 - 0.75) * S); // bisagra a la izquierda: abre por la derecha
  });

  it('en una puerta que mira al lado (muro lateral de la cocina en L) el tirador gira con la cara', () => {
    expect(armarTirador({ ...puertaBaja, w: 1.8, d: 50 }, false, t('barra-tubular'))!.rotation.y).toBeCloseTo(Math.PI / 2);
  });
});

describe('manilla modelada en su lugar', () => {
  it('una barra va parada en la puerta y acostada en el cajón', () => {
    const [enPuerta] = mallas(armarTirador(puertaBaja, true, t('barra-tubular'), manilla));
    expect(enPuerta.rotation.z).toBeCloseTo(Math.PI / 2);
    const cajon: Pieza = { ...puertaBaja, h: 20, abre: 'tira', z: 3 };
    const [enCajon] = mallas(armarTirador(cajon, true, t('barra-tubular'), manilla));
    expect(enCajon.rotation.z).toBeCloseTo(0);
    expect(enCajon.position.x).toBeCloseTo(25 * S);
  });

  it('la concha siempre va acostada, con la boca hacia abajo', () => {
    const [m] = mallas(armarTirador(puertaBaja, true, t('concha-clasica'), manilla));
    expect(m.rotation.z).toBeCloseTo(0);
    expect(m.position.x + 4.8 * S).toBeLessThan(50 * S); // mide 9,6 cm y no se sale de la puerta
  });

  it('el perfil se estira al ancho de la puerta y se apoya en el canto de arriba', () => {
    const [m] = mallas(armarTirador(puertaBaja, true, t('perfil-j'), manilla));
    expect(m.scale.x).toBeCloseTo(5); // 50 cm de puerta sobre 10 cm de muestra
    expect(m.position.y).toBeCloseTo(80 * S);
  });

  it('en un aéreo el perfil se da vuelta y va en el canto de abajo', () => {
    const [m] = mallas(armarTirador(puertaAerea, true, t('perfil-j'), manilla));
    expect(m.position.y).toBeCloseTo(150 * S);
    expect(m.rotation.z).toBeCloseTo(Math.PI);
  });
});

describe('el frente se acorta para dejarle lugar a la gola o a la mano', () => {
  it('la gola le quita 4 cm arriba a un mueble bajo', () => {
    expect(frentePara(puertaBaja, true, t('gola-j'))).toMatchObject({ y: 10, h: 66 });
  });

  it('un aéreo con gola u oculto baja 2 cm para tomarlo por debajo', () => {
    expect(frentePara(puertaAerea, true, t('gola-j'))).toMatchObject({ y: 148, h: 72 });
    expect(frentePara(puertaAerea, true, t('tirador-oculto'))).toMatchObject({ y: 148, h: 72 });
  });

  it('una puerta alta se acorta por el canto que abre', () => {
    expect(frentePara(puertaCloset, true, t('gola-c'))).toMatchObject({ x: 0, w: 48, h: 230 });
    expect(frentePara({ ...puertaCloset, abre: 'der' }, true, t('gola-c'))).toMatchObject({ x: 2, w: 48 });
  });

  it('con los demás modelos el frente queda igual', () => {
    expect(frentePara(puertaBaja, true, t('barra-tubular'))).toBe(puertaBaja);
  });
});

describe('calado del tirador embutido', () => {
  it('queda dentro de la puerta y donde va el tirador', () => {
    const c = calado(puertaBaja, true, t('tirador-embutido'))!;
    expect(c.x + c.w / 2).toBeLessThan(50);
    expect(c.y + c.h / 2).toBeLessThan(70);
    expect(c.h).toBeGreaterThan(c.w); // parado en la puerta
  });

  it('los demás modelos no calan la puerta', () => {
    expect(calado(puertaBaja, true, t('arco'))).toBeNull();
  });
});
