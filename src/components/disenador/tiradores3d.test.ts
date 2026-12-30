import { BoxGeometry, type BufferGeometry, type CylinderGeometry, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import type { Pieza } from '../../lib/disenador/piezas';
import { armarTirador, calado, type Frente, frenteDe, frentePara } from './tiradores3d';

const S = 0.01;
const t = (modelo: string) => ({ modelo, acabado: 'negro-mate' });
/** Puerta de un mueble bajo de cocina: de 10 a 80 cm de alto. */
const puertaBaja: Frente = { x: 0, y: 10, w: 50, h: 70, d: 1.8, abre: 'izq', colgado: false };
const puertaAerea: Frente = { ...puertaBaja, y: 150, colgado: true };
const puertaTorre: Frente = { ...puertaBaja, y: 150 };
const puertaCloset: Frente = { ...puertaBaja, y: 5, h: 230 };
const mallas = (g: ReturnType<typeof armarTirador>) => (g?.children ?? []) as Mesh[];
/** Hace de manilla modelada: 10 cm de largo sobre x, 2 de alto y 3 hacia afuera. */
const manilla: BufferGeometry = new BoxGeometry(10 * S, 2 * S, 3 * S);

describe('tirador de respaldo, mientras baja la manilla modelada', () => {
  it('el tirador oculto no dibuja nada', () => {
    expect(armarTirador(puertaBaja, t('tirador-oculto'))).toBeNull();
  });

  it('un cajón interior no lleva tirador, sea cual sea el modelo', () => {
    const interior: Frente = { ...puertaBaja, y: 20, h: 15, abre: 'tira', interior: true };
    expect(armarTirador(interior, t('barra-tubular'))).toBeNull();
    expect(armarTirador(interior, t('barra-tubular'), manilla)).toBeNull();
  });

  it('la perilla es un solo cilindro de 3 cm de diámetro', () => {
    const [perilla, ...resto] = mallas(armarTirador(puertaBaja, t('boton-redondo')));
    expect(resto).toHaveLength(0);
    expect((perilla.geometry as CylinderGeometry).parameters.radiusTop).toBeCloseTo(1.5 * S);
  });

  it('el arco es una barra con dos patas', () => {
    expect(mallas(armarTirador(puertaBaja, t('arco')))).toHaveLength(3);
  });

  it('en una puerta alta de clóset el perfil corre a lo largo del canto que abre', () => {
    const [perfil] = mallas(armarTirador(puertaCloset, t('perfil-j')));
    expect((perfil.geometry as BoxGeometry).parameters.height).toBeCloseTo(230 * S);
    expect(perfil.position.x).toBeCloseTo((50 - 0.75) * S); // bisagra a la izquierda: abre por la derecha
  });

  it('una puerta del muro lateral o de la isla se ve igual que una del frente', () => {
    const base = { id: 'x', tipo: 'puerta', color: 'frentes', y: 10, h: 70, abre: 'izq' } as const;
    const deFrente: Pieza = { ...base, x: 30, z: 40, w: 50, d: 1.8, mira: 'frente' };
    const deLado: Pieza = { ...base, x: 58, z: 90, w: 1.8, d: 50, mira: 'derecha' };
    expect(frenteDe(deFrente)).toEqual({ ...puertaBaja, interior: undefined });
    expect(frenteDe(deLado)).toEqual(frenteDe(deFrente));
    expect(frenteDe({ ...deFrente, mira: 'atras' })).toEqual(frenteDe(deFrente));
    expect(frenteDe({ ...deLado, mira: 'izquierda' })).toEqual(frenteDe(deLado));
  });
});

describe('manilla modelada en su lugar', () => {
  it('una barra va parada en la puerta y acostada en el cajón', () => {
    const [enPuerta] = mallas(armarTirador(puertaBaja, t('barra-tubular'), manilla));
    expect(enPuerta.rotation.z).toBeCloseTo(Math.PI / 2);
    const cajon: Frente = { ...puertaBaja, h: 20, abre: 'tira' };
    const [enCajon] = mallas(armarTirador(cajon, t('barra-tubular'), manilla));
    expect(enCajon.rotation.z).toBeCloseTo(0);
    expect(enCajon.position.x).toBeCloseTo(25 * S);
  });

  it('la concha siempre va acostada, con la boca hacia abajo', () => {
    const [m] = mallas(armarTirador(puertaBaja, t('concha-clasica'), manilla));
    expect(m.rotation.z).toBeCloseTo(0);
    expect(m.position.x + 4.8 * S).toBeLessThan(50 * S); // mide 9,6 cm y no se sale de la puerta
  });

  it('el perfil se estira al ancho de la puerta y se apoya en el canto de arriba', () => {
    const [m] = mallas(armarTirador(puertaBaja, t('perfil-j'), manilla));
    expect(m.scale.x).toBeCloseTo(5); // 50 cm de puerta sobre 10 cm de muestra
    expect(m.position.y).toBeCloseTo(80 * S);
  });

  it('en un aéreo el perfil se da vuelta y va en el canto de abajo', () => {
    const [m] = mallas(armarTirador(puertaAerea, t('perfil-j'), manilla));
    expect(m.position.y).toBeCloseTo(150 * S);
    expect(m.rotation.z).toBeCloseTo(Math.PI);
  });
});

describe('el frente se acorta para dejarle lugar a la gola o a la mano', () => {
  it('la gola le quita 4 cm arriba a un mueble bajo', () => {
    expect(frentePara(puertaBaja, t('gola-j'))).toMatchObject({ y: 10, h: 66 });
  });

  it('un aéreo con gola u oculto baja 2 cm para tomarlo por debajo', () => {
    expect(frentePara(puertaAerea, t('gola-j'))).toMatchObject({ y: 148, h: 72 });
    expect(frentePara(puertaAerea, t('tirador-oculto'))).toMatchObject({ y: 148, h: 72 });
  });

  it('la puerta de arriba de una torre se acorta por abajo, para no chocar con la de más abajo', () => {
    expect(frentePara(puertaTorre, t('gola-j'))).toMatchObject({ y: 152, h: 68 });
  });

  it('una puerta alta se acorta por el canto que abre', () => {
    expect(frentePara(puertaCloset, t('gola-c'))).toMatchObject({ x: 0, w: 48, h: 230 });
    expect(frentePara({ ...puertaCloset, abre: 'der' }, t('gola-c'))).toMatchObject({ x: 2, w: 48 });
  });

  it('con los demás modelos el frente queda igual', () => {
    expect(frentePara(puertaBaja, t('barra-tubular'))).toBe(puertaBaja);
  });
});

describe('calado del tirador embutido', () => {
  it('queda dentro de la puerta y donde va el tirador', () => {
    const c = calado(puertaBaja, t('tirador-embutido'))!;
    expect(c.x + c.w / 2).toBeLessThan(50);
    expect(c.y + c.h / 2).toBeLessThan(70);
    expect(c.h).toBeGreaterThan(c.w); // parado en la puerta
  });

  it('los demás modelos no calan la puerta', () => {
    expect(calado(puertaBaja, t('arco'))).toBeNull();
  });
});
