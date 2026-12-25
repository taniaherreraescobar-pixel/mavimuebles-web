import { type Group, type Material, Mesh, PlaneGeometry } from 'three';
import { materialGuardapolvo, materialMuro, materialPiso } from '../materiales';
import { placa, S } from './geometrias';

/** Hasta dónde siguen los muros y el piso, en cm: más de lo que alcanza a ver la cámara. */
const LEJOS = 700;
const ALTO_MURO = 420;
const GUARDAPOLVO = { alto: 7, espesor: 1.4 };

/**
 * La pieza alrededor del mueble: piso de tablas, muro de atrás (y el de la izquierda si la cocina es en L) y guardapolvo.
 * Coordenadas del mueble en cm; X, Z las pasan a metros de la escena.
 */
export function armarSala(
  grupo: Group,
  { ancho, fondo }: { ancho: number; fondo: number },
  enL: boolean,
  X: (x: number) => number,
  Z: (z: number) => number,
) {
  const izquierda = enL ? 0 : -LEJOS;
  const derecha = ancho + LEJOS;
  const agregar = (geo: PlaneGeometry | ReturnType<typeof placa>, mat: Material, x: number, y: number, z: number) => {
    const m = new Mesh(geo, mat);
    m.position.set(X(x), y * S, Z(z));
    m.receiveShadow = true;
    grupo.add(m);
    return m;
  };
  /** Plano con la textura en metros, para que las tablas del piso midan lo que miden. */
  const plano = (w: number, h: number) => {
    const g = new PlaneGeometry(w * S, h * S);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * S, uv.getY(i) * h * S);
    return g;
  };

  const largoPiso = fondo + LEJOS;
  const piso = agregar(plano(largoPiso, derecha - izquierda), materialPiso(), (izquierda + derecha) / 2, 0, fondo - largoPiso / 2);
  // Las tablas corren a lo ancho de la pieza.
  piso.rotation.set(-Math.PI / 2, 0, Math.PI / 2);

  agregar(plano(derecha - izquierda, ALTO_MURO), materialMuro(), (izquierda + derecha) / 2, ALTO_MURO / 2, fondo);
  const { alto, espesor } = GUARDAPOLVO;
  agregar(placa(derecha - izquierda, alto, espesor), materialGuardapolvo(), (izquierda + derecha) / 2, alto / 2, fondo - espesor / 2);

  if (enL) {
    agregar(plano(largoPiso, ALTO_MURO), materialMuro(), 0, ALTO_MURO / 2, fondo - largoPiso / 2).rotation.y = Math.PI / 2;
    agregar(placa(espesor, alto, largoPiso), materialGuardapolvo(), espesor / 2, alto / 2, fondo - largoPiso / 2);
  }
}
