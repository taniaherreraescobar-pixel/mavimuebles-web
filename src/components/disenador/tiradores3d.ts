import { BoxGeometry, type BufferGeometry, CylinderGeometry, Group, Mesh } from 'three';
import type { Pieza } from '../../lib/disenador/piezas';
import { type FormaTirador, MODELOS_TIRADOR, type Tirador } from '../../lib/materiales';
import { materialRanura, materialTirador } from './materiales';
import type { HuecoPlaca } from './visor/geometrias';

/** Las piezas vienen en cm; la escena trabaja en metros (igual que en escena.ts). */
const S = 0.01;
/** Alto de la gola: lo que se acorta el frente para que quepa la mano. */
const ALTO_GOLA = 4;
/** En una puerta alta la gola va a lo largo, compartida con la puerta vecina: media gola por puerta. */
const MEDIA_GOLA = 2;
/** Sin tirador, la mano entra por una rendija. */
const RENDIJA = 2;
/** Boca del tirador embutido. */
const EMBUTIDO = { largo: 14, alto: 4 };

/**
 * Una puerta o un cajón visto de frente, sin importar hacia dónde mire: x corre a lo ancho de la cara desde su canto
 * izquierdo, y sube desde el piso y z = 0 es la cara. En cm.
 */
export type Frente = Pick<Pieza, 'y' | 'h' | 'abre' | 'interior'> & { x: number; w: number; d: number; colgado: boolean };

export function frenteDe(p: Pieza): Frente {
  const deLado = p.mira === 'derecha';
  return { x: 0, y: p.y, w: deLado ? p.d : p.w, h: p.h, d: deLado ? p.w : p.d, abre: p.abre, interior: p.interior, colgado: p.color === 'aereos' };
}

const formaDe = (t: Tirador): FormaTirador => MODELOS_TIRADOR.find((x) => x.clave === t.modelo)?.forma ?? 'barra';
/** Queda sobre la vista: la manilla va abajo. Lo colgado del muro, además, se puede tomar por debajo. */
const esAereo = (p: Frente) => p.y >= 140;
const esAlta = (p: Frente) => p.abre !== 'tira' && p.h > 100;
/** El canto que abre: al inicio de la cara (u = 0) o al final (u = ancho). */
const abreAlInicio = (p: Frente) => p.abre === 'der' || p.abre === 'corre-izq';

/** Dónde va el centro de una barra, una perilla o un embutido, en cm sobre la cara (u a lo ancho, y desde el piso). */
export function centroTirador(p: Frente): { u: number; y: number; largo: number } {
  const ancho = p.w;
  const cajon = p.abre === 'tira';
  const largo = cajon ? Math.min(ancho * 0.4, 32) : Math.min(20, p.h * 0.3);
  if (cajon) return { u: ancho / 2, y: p.y + p.h - 4.4, largo };
  const arriba = p.y + p.h;
  let desde: number;
  if (esAereo(p)) desde = p.y + 6; // aéreo: tirador abajo
  else if (arriba <= 92) desde = arriba - 6 - largo; // mueble bajo: tirador arriba
  else desde = Math.min(Math.max(105 - largo / 2, p.y + 6), arriba - 6 - largo);
  return { u: abreAlInicio(p) ? 3.6 : ancho - 3.6, y: desde + largo / 2, largo };
}

/** El frente como se dibuja: la gola y el tirador oculto le quitan una franja para que entre la mano. */
export function frentePara(p: Frente, t: Tirador): Frente {
  const forma = formaDe(t);
  if ((forma !== 'gola' && forma !== 'oculto') || p.interior || !p.abre) return p;
  if (p.colgado) return { ...p, y: p.y - RENDIJA, h: p.h + RENDIJA }; // se toma por debajo
  if (esAereo(p)) return { ...p, y: p.y + RENDIJA, h: p.h - RENDIJA }; // puerta de arriba de una torre: por su canto de abajo
  if (esAlta(p)) {
    const quita = forma === 'gola' ? MEDIA_GOLA : RENDIJA;
    const corre = abreAlInicio(p) ? quita : 0;
    return { ...p, x: p.x + corre, w: p.w - quita };
  }
  return { ...p, h: p.h - (forma === 'gola' ? ALTO_GOLA : RENDIJA) };
}

/** Calado del tirador embutido, medido desde la esquina de abajo a la izquierda de la cara. */
export function calado(p: Frente, t: Tirador): HuecoPlaca | null {
  if (formaDe(t) !== 'embutido' || p.interior || !p.abre) return null;
  const { u, y } = centroTirador(p);
  const parado = p.abre !== 'tira';
  const [largo, alto] = [EMBUTIDO.largo - 0.4, EMBUTIDO.alto - 0.4];
  return { x: u, y: y - p.y, w: parado ? alto : largo, h: parado ? largo : alto, radio: 0.6 };
}

/**
 * El tirador en su terminación, sobre la cara del frente: u corre a lo ancho de la cara, y hacia
 * arriba y z hacia afuera (en cm, y el grupo en metros). El grupo sale con el origen a nivel del
 * piso, en el canto u = 0 de la cara; quien lo usa lo pone en su lugar. `p` es la pieza original,
 * sin acortar. Con `manilla` usa la manilla modelada (x a lo largo, z = 0 en la puerta); sin ella,
 * una forma simple mientras baja.
 */
export function armarTirador(p: Frente, t: Tirador, manilla?: BufferGeometry): Group | null {
  const forma = formaDe(t);
  if (forma === 'oculto' || p.interior) return null;
  if (forma === 'gola' && esAereo(p)) return null; // el aéreo se toma por debajo
  const g = manilla ? modelada(p, t, forma, manilla) : simple(p, t, forma);
  g.traverse((o) => (o.castShadow = o.receiveShadow = true));
  return g;
}

/** Centro de la manilla modelada, en cm sobre la cara. */
function lugarManilla(p: Frente, t: Tirador): { u: number; y: number } {
  const { u, y } = centroTirador(p);
  if (t.modelo !== 'concha-clasica' || p.abre === 'tira') return { u, y };
  // La concha es más ancha que alta: se corre hacia adentro para no salirse de la puerta, y va pegada al canto.
  const ancho = p.w;
  const desdeElCanto = Math.min(ancho / 2, 7.3);
  return {
    u: abreAlInicio(p) ? desdeElCanto : ancho - desdeElCanto,
    y: esAereo(p) ? p.y + 5 : esAlta(p) ? y : p.y + p.h - 5,
  };
}

/** Hacia dónde apunta la vista de cerca: la manilla, o el canto donde va el perfil, la gola o la rendija. */
export function lugarParaMirar(p: Frente, t: Tirador): { u: number; y: number } {
  const forma = formaDe(t);
  if (forma !== 'perfil' && forma !== 'gola' && forma !== 'oculto') return lugarManilla(p, t);
  const ancho = p.w;
  const canto = abreAlInicio(p) ? 0 : ancho;
  if (esAlta(p)) return { u: canto, y: 110 };
  return { u: canto, y: esAereo(p) ? p.y + 3 : p.y + p.h - 3 };
}

function modelada(p: Frente, t: Tirador, forma: FormaTirador, manilla: BufferGeometry): Group {
  const ancho = p.w;
  const g = new Group();
  const m = new Mesh(manilla, materialTirador(t.acabado));
  // La geometría es compartida entre todas las puertas: no se libera al cambiar el mueble.
  m.userData.compartida = true;
  g.add(m);

  if (forma === 'perfil' || forma === 'gola') {
    // La muestra se estira a lo largo del canto; su borde de arriba está en y = 0 y el cuerpo va hacia abajo.
    manilla.computeBoundingBox();
    const caja = manilla.boundingBox!;
    const muestra = caja.max.x - caja.min.x;
    const alta = esAlta(p);
    m.scale.x = ((alta ? p.h : ancho) * S) / muestra;
    // La gola no puede ser más honda que la puerta: detrás está el canto del mueble.
    if (forma === 'gola') m.scale.z = Math.min(1, (p.d * S - 0.001) / -caja.min.z);
    if (alta) {
      const alInicio = abreAlInicio(p);
      if (forma === 'gola') m.scale.y = MEDIA_GOLA / ALTO_GOLA;
      m.rotation.z = alInicio ? Math.PI / 2 : -Math.PI / 2;
      m.position.set((alInicio ? 0 : ancho) * S, (p.y + p.h / 2) * S, 0);
    } else if (esAereo(p)) {
      m.rotation.z = Math.PI;
      m.position.set((ancho / 2) * S, p.y * S, 0);
    } else m.position.set((ancho / 2) * S, (p.y + p.h) * S, 0);
    return g;
  }

  const { u, y } = lugarManilla(p, t);
  m.position.set(u * S, y * S, 0);
  if (p.abre !== 'tira' && t.modelo !== 'concha-clasica') m.rotation.z = Math.PI / 2;
  return g;
}

/** Forma simple de respaldo: se ve mientras baja la manilla modelada, o si no se puede bajar. */
function simple(p: Frente, t: Tirador, forma: FormaTirador): Group {
  const ancho = p.w;
  const cajon = p.abre === 'tira';
  const alInicio = abreAlInicio(p);
  const g = new Group();
  const metal = materialTirador(t.acabado);
  const poner = (geo: BufferGeometry, mat: typeof metal, u: number, y: number, z: number) => {
    const malla = new Mesh(geo, mat);
    malla.position.set(u * S, y * S, z * S);
    g.add(malla);
    return malla;
  };
  const bloque = (w: number, h: number, d: number) => new BoxGeometry(w * S, h * S, d * S);
  const tubo = (r: number, largo: number) => new CylinderGeometry(r * S, r * S, largo * S, 20);

  if (forma === 'perfil' || forma === 'gola') {
    // Franja a lo largo del canto: 1,5 cm que sobresale (perfil) o 4 cm hundidos (gola).
    const vertical = esAlta(p);
    const largo = vertical ? p.h : ancho;
    const grosor = forma === 'perfil' ? 1.5 : vertical ? MEDIA_GOLA : ALTO_GOLA;
    const [d, z] = forma === 'perfil' ? [1, 0.5] : [0.4, -1.4];
    const mat = forma === 'perfil' ? metal : materialRanura();
    if (vertical) poner(bloque(grosor, largo, d), mat, alInicio ? grosor / 2 : ancho - grosor / 2, p.y + p.h / 2, z);
    else poner(bloque(largo, grosor, d), mat, ancho / 2, esAereo(p) ? p.y + grosor / 2 : p.y + p.h - grosor / 2, z);
    return g;
  }

  const { u, y, largo } = centroTirador(p);
  const acostar = (m: Mesh) => (cajon ? (m.rotation.z = Math.PI / 2) : null);
  if (forma === 'perilla') {
    poner(tubo(1.5, 2), metal, u, y, 1).rotation.x = Math.PI / 2;
  } else if (forma === 'embutido') {
    const [w, h] = cajon ? [EMBUTIDO.largo, EMBUTIDO.alto] : [EMBUTIDO.alto, EMBUTIDO.largo];
    poner(bloque(w, h, 0.2), materialRanura(), u, y, -1.2);
  } else if (forma === 'arco') {
    acostar(poner(tubo(0.5, largo), metal, u, y, 2.2));
    for (const lado of [-1, 1]) {
      const du = cajon ? (lado * (largo - 1)) / 2 : 0;
      const dy = cajon ? 0 : (lado * (largo - 1)) / 2;
      poner(tubo(0.45, 2.2), metal, u + du, y + dy, 1.1).rotation.x = Math.PI / 2;
    }
  } else if (forma === 'barra-cuadrada') {
    poner(cajon ? bloque(largo, 1.3, 1.3) : bloque(1.3, largo, 1.3), metal, u, y, 0.85);
  } else {
    acostar(poner(tubo(0.6, largo), metal, u, y, 0.9));
  }
  return g;
}
