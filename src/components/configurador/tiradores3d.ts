import { BoxGeometry, type BufferGeometry, CylinderGeometry, Group, Mesh } from 'three';
import type { Pieza } from '../../lib/configurador/pieza';
import { MODELOS_TIRADOR, type Tirador } from '../../lib/materiales';
import { materialRanura, materialTirador } from './materiales';

/** Las piezas vienen en cm; la escena trabaja en metros (igual que en escena.ts). */
const S = 0.01;

/**
 * El tirador según la forma de su modelo, en el color de su terminación. Se arma sobre la cara del
 * frente: u corre a lo ancho de la cara, y hacia arriba y z hacia afuera (en cm, y el grupo en metros).
 * El grupo sale con el origen a nivel del piso, en el canto u = 0 de la cara; quien lo usa lo pone en su lugar.
 * Barras, arcos, perillas y embutidos: verticales en las puertas y horizontales en los cajones.
 * Perfiles y golas: en el canto de arriba (abajo en los aéreos); en las puertas altas del clóset,
 * a lo largo del canto que abre.
 */
export function armarTirador(p: Pieza, deFrente: boolean, t: Tirador): Group | null {
  const forma = MODELOS_TIRADOR.find((x) => x.clave === t.modelo)?.forma ?? 'barra';
  const cajon = p.abre === 'tira';
  if (forma === 'oculto' || (cajon && p.z < 2.5)) return null; // cajón interior: se abre con la mano por debajo

  const ancho = deFrente ? p.w : p.d; // ancho de la cara
  // El canto que abre: al inicio de la cara (u = 0) o al final (u = ancho).
  const alInicio = deFrente ? p.abre === 'der' || (p.abre === 'corre' && p.x === 0) : p.abre !== 'izq';
  const aereo = p.y >= 140;
  const alta = !cajon && p.h > 100;

  const g = new Group();
  if (!deFrente) g.rotation.y = Math.PI / 2;
  const metal = materialTirador(t.acabado);
  const poner = (geo: BufferGeometry, mat: typeof metal, u: number, y: number, z: number) => {
    const malla = new Mesh(geo, mat);
    malla.position.set(u * S, y * S, z * S);
    malla.castShadow = true;
    g.add(malla);
    return malla;
  };
  const bloque = (w: number, h: number, d: number) => new BoxGeometry(w * S, h * S, d * S);
  const tubo = (r: number, largo: number) => new CylinderGeometry(r * S, r * S, largo * S, 20);

  if (forma === 'perfil' || forma === 'gola') {
    // Franja a lo largo del canto: 1,5 cm que sobresale (perfil) o 3 cm hundidos (gola).
    const grosor = forma === 'perfil' ? 1.5 : 3;
    const largo = alta ? p.h : ancho;
    const vertical = alta;
    const borde = (desde: number) => (vertical ? (alInicio ? desde : ancho - desde) : aereo ? p.y + desde : p.y + p.h - desde);
    const franja = (g1: number, d: number, mat: typeof metal, desde: number, z: number) => {
      const geo = vertical ? bloque(g1, largo, d) : bloque(largo, g1, d);
      if (vertical) poner(geo, mat, borde(desde), p.y + p.h / 2, z);
      else poner(geo, mat, ancho / 2, borde(desde), z);
    };
    if (forma === 'perfil') franja(grosor, 1, metal, grosor / 2, 0.5);
    else {
      franja(grosor, 0.1, materialRanura(), grosor / 2, 0.05);
      franja(0.5, 0.2, metal, grosor - 0.25, 0.1); // el labio de la gola, en su terminación
    }
    return g;
  }

  // Barras, arcos, perillas y embutidos van en el mismo lugar que el tirador de barra de siempre.
  const largo = cajon ? Math.min(ancho * 0.4, 32) : Math.min(20, p.h * 0.3);
  let u: number, y: number;
  if (cajon) {
    u = ancho / 2;
    y = p.y + p.h - 4.4;
  } else {
    const arriba = p.y + p.h;
    let desde: number;
    if (aereo) desde = p.y + 6; // aéreo: tirador abajo
    else if (arriba <= 92) desde = arriba - 6 - largo; // mueble bajo: tirador arriba
    else desde = Math.min(Math.max(105 - largo / 2, p.y + 6), arriba - 6 - largo);
    y = desde + largo / 2;
    u = alInicio ? 3.6 : ancho - 3.6;
  }
  const horizontal = cajon;
  const acostar = (m: Mesh) => (horizontal ? (m.rotation.z = Math.PI / 2) : null);

  if (forma === 'perilla') {
    poner(tubo(1.5, 2), metal, u, y, 1).rotation.x = Math.PI / 2;
  } else if (forma === 'embutido') {
    const [w, h] = horizontal ? [8, 2] : [2, 8];
    poner(bloque(w, h, 0.1), metal, u, y, 0.05);
    poner(bloque(w - 1.2, h - 1.2, 0.1), materialRanura(), u, y, 0.1);
  } else if (forma === 'arco') {
    acostar(poner(tubo(0.5, largo), metal, u, y, 2.2));
    for (const lado of [-1, 1]) {
      const du = horizontal ? (lado * (largo - 1)) / 2 : 0;
      const dy = horizontal ? 0 : (lado * (largo - 1)) / 2;
      poner(tubo(0.45, 2.2), metal, u + du, y + dy, 1.1).rotation.x = Math.PI / 2;
    }
  } else if (forma === 'barra-cuadrada') {
    poner(horizontal ? bloque(largo, 1.3, 1.3) : bloque(1.3, largo, 1.3), metal, u, y, 0.85);
  } else {
    acostar(poner(tubo(0.6, largo), metal, u, y, 0.9));
  }
  return g;
}
