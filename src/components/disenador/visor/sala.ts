import {
  CanvasTexture,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  Path,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
} from 'three';
import type { Armado } from '../../../lib/disenador/piezas';
import { materialCristal, materialGuardapolvo, materialMarcoVentana, materialMuro, materialPiso } from '../materiales';
import { placa, S } from './geometrias';

/** Hasta dónde siguen los muros y el piso, en cm: más de lo que alcanza a ver la cámara. */
const LEJOS = 700;
const ALTO_MURO = 420;
const GUARDAPOLVO = { alto: 7, espesor: 1.4 };
/** Lo que se ve del grueso del muro en el vano de la ventana. */
const VANO = 13;

type Hueco = { u: number; y: number; w: number; h: number };

let afuera: CanvasTexture | null = null;
/** Lo que se ve por la ventana: cielo claro y árboles fuera de foco, sin distraer del mueble. */
function dibujoAfuera(): CanvasTexture {
  if (afuera) return afuera;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  const cielo = x.createLinearGradient(0, 0, 0, 256);
  cielo.addColorStop(0, '#dfeefa');
  cielo.addColorStop(0.6, '#f6f9fa');
  cielo.addColorStop(1, '#eef2e8');
  x.fillStyle = cielo;
  x.fillRect(0, 0, 256, 256);
  x.filter = 'blur(9px)';
  // Copas siempre iguales: mismos lugares, dos verdes claros.
  for (let i = 0; i < 26; i++) {
    const [a, b] = [(i * 0.618) % 1, (i * 0.414) % 1];
    x.fillStyle = i % 2 ? 'rgba(150,176,132,0.55)' : 'rgba(186,204,166,0.6)';
    x.beginPath();
    x.arc(a * 280 - 12, 222 + b * 34 - (i % 5) * 9, 20 + b * 22, 0, Math.PI * 2);
    x.fill();
  }
  afuera = new CanvasTexture(c);
  afuera.colorSpace = SRGBColorSpace;
  return afuera;
}

/** Ventana corredera blanca, con el vano, la vista y su alféizar. El origen es su esquina de abajo a la izquierda, a ras de muro. */
function armarVentana({ w, h }: { w: number; h: number }): Group {
  const g = new Group();
  const bloque = (mat: Material, x: number, y: number, z: number, ancho: number, alto: number, d: number, daSombra = true) => {
    const m = new Mesh(placa(ancho, alto, d), mat);
    m.position.set((x + ancho / 2) * S, (y + alto / 2) * S, (z + d / 2) * S);
    m.receiveShadow = true;
    m.castShadow = daSombra;
    g.add(m);
  };
  const [muro, marco] = [materialMuro(), materialMarcoVentana()];
  // El vano: el grueso del muro alrededor de la ventana.
  bloque(muro, -2, 0, -VANO, 2, h, VANO - 0.1);
  bloque(muro, w, 0, -VANO, 2, h, VANO - 0.1);
  // El dintel no da sombra: es tan delgada que se veía como un punteado sobre el marco.
  bloque(muro, -2, h, -VANO, w + 4, 2, VANO - 0.1, false);
  bloque(marco, -3, -2.5, -VANO, w + 6, 2.5, VANO + 3);
  // Marco y dos hojas correderas: la de adelante tapa el canto de la de atrás.
  const p = 3.5;
  for (const [x, y, ancho, alto] of [[0, 0, w, p], [0, h - p, w, p], [0, 0, p, h], [w - p, 0, p, h]]) bloque(marco, x, y, -VANO, ancho, alto, 6);
  const hoja = w / 2 + 2 - p;
  const perfil = 4;
  for (const [x, z] of [[p, -VANO + 1], [w - p - hoja, -VANO + 3.4]]) {
    const [y0, alto] = [p, h - 2 * p];
    for (const [a, b, ancho, largo] of [[0, 0, hoja, perfil], [0, alto - perfil, hoja, perfil], [0, 0, perfil, alto], [hoja - perfil, 0, perfil, alto]]) {
      bloque(marco, x + a, y0 + b, z, ancho, largo, 2.2);
    }
  }
  const plano = (mat: Material, ancho: number, alto: number, z: number) => {
    const m = new Mesh(new PlaneGeometry(ancho * S, alto * S), mat);
    m.position.set((w / 2) * S, (h / 2) * S, z * S);
    g.add(m);
    return m;
  };
  plano(materialCristal(), w - 2 * p, h - 2 * p, -VANO + 2.5);
  const vista = new MeshBasicMaterial({ map: dibujoAfuera() });
  vista.color.setScalar(1.12);
  plano(vista, w + 90, h + 90, -60);
  return g;
}

/**
 * La pieza alrededor del mueble: piso de tablas, muro de atrás, los laterales donde el mueble se apoya, guardapolvo
 * y ventanas. Coordenadas del mueble en cm; X, Z las pasan a metros de la escena.
 * Devuelve lo que le tapa la luz de afuera a la pieza (muros y cielo): solo da sombra cuando la luz viene de la ventana.
 */
export function armarSala(
  grupo: Group,
  { medidas: { ancho, fondo }, muros, ventanas }: Pick<Armado, 'medidas' | 'muros' | 'ventanas'>,
  X: (x: number) => number,
  Z: (z: number) => number,
): Mesh[] {
  const izquierda = muros.izq ? 0 : -LEJOS;
  const derecha = ancho + (muros.der ? 0 : LEJOS);
  const largoPiso = fondo + LEJOS;

  /** Plano con la textura en metros, para que las tablas del piso midan lo que miden. */
  const plano = (w: number, h: number) => {
    const g = new PlaneGeometry(w * S, h * S);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * S, uv.getY(i) * h * S);
    return g;
  };
  const piso = new Mesh(plano(largoPiso, derecha - izquierda), materialPiso());
  piso.position.set(X((izquierda + derecha) / 2), 0, Z(fondo - largoPiso / 2));
  // Las tablas corren a lo ancho de la pieza.
  piso.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  piso.receiveShadow = true;
  grupo.add(piso);

  /** Un muro visto de frente: x corre hacia la derecha, desde (x, z), y mira hacia adentro de la pieza. */
  const muro = (x: number, z: number, giro: number, largo: number, huecos: Hueco[]): Mesh => {
    const g = new Group();
    g.position.set(X(x), 0, Z(z));
    g.rotation.y = giro;
    const forma = new Shape();
    forma.moveTo(0, 0).lineTo(largo * S, 0).lineTo(largo * S, ALTO_MURO * S).lineTo(0, ALTO_MURO * S);
    for (const { u, y, w, h } of huecos) {
      const [x0, x1, y0, y1] = [u * S, (u + w) * S, y * S, (y + h) * S];
      forma.holes.push(new Path().moveTo(x0, y0).lineTo(x0, y1).lineTo(x1, y1).lineTo(x1, y0).closePath() as Path);
      const v = armarVentana({ w, h });
      v.position.set(x0, y0, 0);
      g.add(v);
    }
    const pano = new Mesh(new ShapeGeometry(forma), materialMuro());
    pano.receiveShadow = true;
    const { alto, espesor } = GUARDAPOLVO;
    const guardapolvo = new Mesh(placa(largo, alto, espesor), materialGuardapolvo());
    guardapolvo.position.set((largo / 2) * S, (alto / 2) * S, (espesor / 2) * S);
    guardapolvo.receiveShadow = true;
    g.add(pano, guardapolvo);
    grupo.add(g);
    return pano;
  };
  const de = (cual: 'a' | 'b' | 'c', u: (v: Armado['ventanas'][number]) => number): Hueco[] =>
    ventanas.filter((v) => v.muro === cual).map((v) => ({ u: u(v), y: v.y, w: cual === 'a' ? v.w : v.d, h: v.h }));

  const tapan = [muro(izquierda, fondo, 0, derecha - izquierda, de('a', (v) => v.x - izquierda))];
  if (muros.izq) tapan.push(muro(0, fondo - largoPiso, Math.PI / 2, largoPiso, de('b', (v) => v.z - (fondo - largoPiso))));
  if (muros.der) tapan.push(muro(ancho, fondo, -Math.PI / 2, largoPiso, de('c', (v) => fondo - v.z - v.d)));
  if (ventanas.length) {
    // El cielo no se ve: solo evita que la luz de afuera pase por arriba de los muros.
    const cielo = new Mesh(new PlaneGeometry((derecha - izquierda) * S, largoPiso * S), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    cielo.position.set(X((izquierda + derecha) / 2), ALTO_MURO * S, Z(fondo - largoPiso / 2));
    cielo.rotation.x = Math.PI / 2;
    grupo.add(cielo);
    tapan.push(cielo);
  }
  return tapan;
}
