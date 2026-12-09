import type { BoxGeometry, CylinderGeometry, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import type { Pieza } from '../../lib/configurador/pieza';
import { armarTirador } from './tiradores3d';

const S = 0.01;
const t = (modelo: string) => ({ modelo, acabado: 'negro-mate' });
/** Puerta de un mueble bajo de cocina: de 10 a 80 cm de alto. */
const puertaBaja: Pieza = { id: 'b1', tipo: 'puerta', x: 0, y: 10, z: 0, w: 50, h: 70, d: 1.8, abre: 'izq' };
const puertaAerea: Pieza = { ...puertaBaja, id: 'a1', y: 150 };
const puertaCloset: Pieza = { ...puertaBaja, id: 'c1', y: 5, h: 230 };
const mallas = (g: ReturnType<typeof armarTirador>) => (g?.children ?? []) as Mesh[];

describe('tirador en el 3D según la forma del modelo', () => {
  it('el tirador oculto no dibuja nada', () => {
    expect(armarTirador(puertaBaja, true, t('tirador-oculto'))).toBeNull();
  });

  it('un cajón interior no lleva tirador, sea cual sea el modelo', () => {
    const interior: Pieza = { id: 'i1', tipo: 'cajon', x: 0, y: 20, z: 2, w: 50, h: 15, d: 45, abre: 'tira' };
    expect(armarTirador(interior, true, t('barra-tubular'))).toBeNull();
  });

  it('la perilla es un solo cilindro de 3 cm de diámetro', () => {
    const [perilla, ...resto] = mallas(armarTirador(puertaBaja, true, t('boton-redondo')));
    expect(resto).toHaveLength(0);
    expect((perilla.geometry as CylinderGeometry).parameters.radiusTop).toBeCloseTo(1.5 * S);
  });

  it('el arco es una barra con dos patas', () => {
    expect(mallas(armarTirador(puertaBaja, true, t('arco')))).toHaveLength(3);
  });

  it('la gola de un aéreo va en el canto de abajo, a todo el ancho', () => {
    const [ranura] = mallas(armarTirador(puertaAerea, true, t('gola-j')));
    expect(ranura.position.y).toBeCloseTo((150 + 1.5) * S);
    expect((ranura.geometry as BoxGeometry).parameters.width).toBeCloseTo(50 * S);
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
